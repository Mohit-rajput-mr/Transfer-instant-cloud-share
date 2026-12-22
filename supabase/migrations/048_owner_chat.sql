-- 048 (owner 2026-12-22): "Chat with me": a visitor writes to the developer from the nav bar; HQ > Chat answers.
--  * support_chats: one conversation = one person (first + last name and email, all required) = one private link. The
--    link's token is derived from ORBIT_SECRET on the server (lib/chat-server.ts), so it is never stored here.
--  * support_messages: text sealed by the server before it is stored. support_files: R2 objects chat/<chat>/<file>.
--  * Email goes out when the other side is away; what stays unread is picked up by orbit_chat_sweep (/api/reap, 5 min).
create table if not exists public.support_chats (
  id text primary key,
  first text not null, last text not null, email text not null,
  net text,
  created_at timestamptz not null default now(),
  -- null until the first message really went through (HQ lists only chats that have one)
  last_at timestamptz,
  last_who text, preview text,
  unread_owner int not null default 0, unread_visitor int not null default 0,
  visitor_at timestamptz, owner_at timestamptz,          -- each side's newest message
  visitor_seen timestamptz, owner_seen timestamptz,      -- each side last had this chat open
  visitor_mailed timestamptz, owner_mailed timestamptz
);
create index if not exists support_chats_last on public.support_chats (last_at desc, id desc) where last_at is not null;
create index if not exists support_chats_net on public.support_chats (net, created_at);
create index if not exists support_chats_email on public.support_chats (lower(email), created_at);
create table if not exists public.support_messages (
  id bigint generated always as identity primary key,
  chat_id text not null references public.support_chats(id) on delete cascade,
  who text not null check (who in ('v', 'o')),
  body text,
  at timestamptz not null default now()
);
create index if not exists support_messages_chat on public.support_messages (chat_id, id desc);
create table if not exists public.support_files (
  id text primary key,
  chat_id text not null references public.support_chats(id) on delete cascade,
  message_id bigint references public.support_messages(id) on delete cascade,
  who text not null check (who in ('v', 'o')),
  name text not null, type text not null default '', size bigint not null check (size > 0),
  upload_id text,
  created_at timestamptz not null default now()
);
create index if not exists support_files_chat on public.support_files (chat_id);
create index if not exists support_files_msg on public.support_files (message_id);
create table if not exists public.support_state (
  one boolean primary key default true check (one),
  owner_seen timestamptz,
  notify text not null default 'transferorbi@gmail.com',
  mail_day date, mail_n int not null default 0, mail_error text, mail_error_at timestamptz
);
insert into public.support_state default values on conflict do nothing;
alter table public.support_chats enable row level security;
alter table public.support_messages enable row level security;
alter table public.support_files enable row level security;
alter table public.support_state enable row level security;
revoke all on public.support_chats, public.support_messages, public.support_files, public.support_state from public, anon, authenticated;

/** a new conversation. 'busy': too many from this network (5 an hour) or for this email (5 a day) */
create or replace function public.orbit_chat_open(p_secret text, p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  if (select count(*) from public.support_chats where net = p->>'net' and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.support_chats where lower(email) = lower(p->>'email') and created_at > now() - interval '1 day') >= 5
  then return 'busy'; end if;
  insert into public.support_chats (id, first, last, email, net, visitor_seen)
  values (p->>'id', left(p->>'first', 40), left(p->>'last', 40), left(p->>'email', 254), p->>'net', now());
  return 'ok';
end $$;

/** room for one more file? 500 MB in one chat, 30 GB in all chats together */
create or replace function public.orbit_chat_file_add(p_secret text, p_chat text, p_who text, p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare v_size bigint := (p->>'size')::bigint;
begin
  perform private.check(p_secret);
  perform 1 from public.support_chats where id = p_chat for update;
  if not found then return 'gone'; end if;
  if (select coalesce(sum(size), 0) from public.support_files where chat_id = p_chat) + v_size > 524288000 then return 'full'; end if;
  if (select coalesce(sum(size), 0) from public.support_files) + v_size > 32212254720 then return 'storage'; end if;
  insert into public.support_files (id, chat_id, who, name, type, size, upload_id)
  values (p->>'id', p_chat, p_who, left(p->>'name', 200), left(coalesce(p->>'type', ''), 100), v_size, nullif(p->>'upload', ''));
  return 'ok';
end $$;
create or replace function public.orbit_chat_file_get(p_secret text, p_chat text, p_id text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  return (select jsonb_build_object('id', id, 'who', who, 'name', name, 'type', type, 'size', size, 'upload', upload_id, 'sent', message_id is not null)
            from public.support_files where id = p_id and chat_id = p_chat);
end $$;
/** take back a file that was not sent yet (its own side only) */
create or replace function public.orbit_chat_file_drop(p_secret text, p_chat text, p_who text, p_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  delete from public.support_files where id = p_id and chat_id = p_chat and who = p_who and message_id is null;
  return found;
end $$;

/** a message. Returns {id, first: the chat's first message, mail: the other side should get an email now} */
create or replace function public.orbit_chat_post(p_secret text, p_chat text, p_who text, p_body text, p_preview text, p_files text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.support_chats; v_id bigint; v_n int; v_first boolean; v_mail boolean;
begin
  perform private.check(p_secret);
  select * into c from public.support_chats where id = p_chat for update;
  if not found then return jsonb_build_object('error', 'gone'); end if;
  if (select count(*) from public.support_messages where chat_id = p_chat and who = p_who and at > now() - interval '1 minute') >= 20
  then return jsonb_build_object('error', 'fast'); end if;
  insert into public.support_messages (chat_id, who, body) values (p_chat, p_who, p_body) returning id into v_id;
  update public.support_files set message_id = v_id, upload_id = null
   where id = any(p_files) and chat_id = p_chat and who = p_who and message_id is null;
  get diagnostics v_n = row_count;
  if v_n <> coalesce(array_length(p_files, 1), 0) then raise exception 'chat file missing' using errcode = '22023'; end if;
  v_first := c.last_at is null;
  if p_who = 'v' then
    -- the owner: at once, unless this chat is open in HQ right now or an unread one was mailed in the last 10 minutes
    v_mail := coalesce(c.owner_seen, '-infinity') < now() - interval '15 seconds'
      and (c.owner_mailed is null or coalesce(c.owner_seen > c.owner_mailed, false) or c.owner_mailed < now() - interval '10 minutes');
    update public.support_chats set last_at = now(), last_who = 'v', preview = p_preview, visitor_at = now(), visitor_seen = now(),
      unread_owner = unread_owner + 1, unread_visitor = 0,
      owner_mailed = case when v_mail then now() else owner_mailed end,
      visitor_mailed = case when v_first then now() else visitor_mailed end where id = p_chat;
  else
    v_mail := coalesce(c.visitor_seen, '-infinity') < now() - interval '15 seconds'
      and (c.visitor_mailed is null or coalesce(c.visitor_seen > c.visitor_mailed, false) or c.visitor_mailed < now() - interval '10 minutes');
    update public.support_chats set last_at = now(), last_who = 'o', preview = p_preview, owner_at = now(), owner_seen = now(),
      unread_visitor = unread_visitor + 1, unread_owner = 0,
      visitor_mailed = case when v_mail then now() else visitor_mailed end where id = p_chat;
    update public.support_state set owner_seen = now() where one;
  end if;
  return jsonb_build_object('id', v_id, 'first', v_first, 'mail', v_mail, 'fn', c.first, 'ln', c.last, 'email', c.email);
end $$;

/** the conversation as one side reads it: newest 50, or what came after p_after, or 50 before p_before.
 *  p_peek: only how much is unread (a closed panel), nothing is marked read. */
create or replace function public.orbit_chat_get(p_secret text, p_chat text, p_who text, p_after bigint, p_before bigint, p_peek boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.support_chats; r jsonb;
begin
  perform private.check(p_secret);
  select * into c from public.support_chats where id = p_chat;
  if not found then return null; end if;
  if p_peek then return jsonb_build_object('unread', case when p_who = 'v' then c.unread_visitor else c.unread_owner end); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'who', m.who, 'body', m.body, 'at', m.at, 'files',
      coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'type', f.type, 'size', f.size) order by f.created_at, f.id)
                  from public.support_files f where f.message_id = m.id), '[]'::jsonb)) order by m.id), '[]'::jsonb) into r
    from (select * from public.support_messages x
           where x.chat_id = p_chat and (p_after is null or x.id > p_after) and (p_before is null or x.id < p_before)
           order by case when p_after is not null then x.id end asc, x.id desc limit 50) m;
  if p_who = 'v' then
    update public.support_chats set visitor_seen = now(), unread_visitor = 0 where id = p_chat;
  else
    update public.support_chats set owner_seen = now(), unread_owner = 0 where id = p_chat;
    update public.support_state set owner_seen = now() where one;
  end if;
  return jsonb_build_object('first', c.first, 'last', c.last, 'email', c.email, 'created', c.created_at, 'msgs', r,
    -- when the other side last had this chat open: "Seen" under my newest message
    'seen', case when p_who = 'v' then c.owner_seen else c.visitor_seen end,
    'bytes', (select coalesce(sum(size), 0) from public.support_files where chat_id = p_chat),
    'online', case when p_who = 'v' then coalesce((select owner_seen > now() - interval '45 seconds' from public.support_state), false)
                   else coalesce(c.visitor_seen > now() - interval '30 seconds', false) end);
end $$;

create or replace function public.orbit_chat_online(p_secret text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  return coalesce((select owner_seen > now() - interval '45 seconds' from public.support_state), false);
end $$;

/** HQ's list, newest first, 40 a page (p_at + p_id: the last row shown). Asking for it is what makes the owner "online". */
create or replace function public.orbit_chat_list(p_secret text, p_q text, p_unread boolean, p_at timestamptz, p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_like text := '%' || replace(replace(replace(coalesce(p_q, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%'; r jsonb;
begin
  perform private.check(p_secret);
  update public.support_state set owner_seen = now() where one;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.last_at desc, x.id desc), '[]'::jsonb) into r from (
    select id, first, last, email, created_at, last_at, last_who, preview, unread_owner as unread,
           coalesce(visitor_seen > now() - interval '30 seconds', false) as online
      from public.support_chats c
     where last_at is not null and (not p_unread or unread_owner > 0)
       and (coalesce(p_q, '') = '' or first || ' ' || last || ' ' || email ilike v_like)
       and (p_at is null or (last_at, id) < (p_at, p_id))
     order by last_at desc, id desc limit 40) x;
  return jsonb_build_object('chats', r,
    'total', (select count(*) from public.support_chats where last_at is not null),
    'unread', (select count(*) from public.support_chats where last_at is not null and unread_owner > 0),
    'state', (select jsonb_build_object('notify', notify, 'sent', case when mail_day = current_date then mail_n else 0 end,
        'error', case when mail_error_at > now() - interval '1 day' then mail_error end) from public.support_state));
end $$;

/** delete a conversation; returns its file ids (their R2 objects go next) */
create or replace function public.orbit_chat_delete(p_secret text, p_chat text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.check(p_secret);
  select coalesce(jsonb_agg(id), '[]'::jsonb) into r from public.support_files where chat_id = p_chat;
  delete from public.support_chats where id = p_chat;
  return r;
end $$;

create or replace function public.orbit_chat_notify(p_secret text, p_to text default null) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  if p_to is not null then update public.support_state set notify = left(p_to, 1000) where one; end if;
  return (select notify from public.support_state);
end $$;

/** may one more chat email go out today? 200 a day: login codes share the same mail account (300 a day on its free plan) */
create or replace function public.orbit_chat_mail(p_secret text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  update public.support_state set mail_n = case when mail_day = current_date then mail_n + 1 else 1 end, mail_day = current_date
   where mail_day is distinct from current_date or mail_n < 200;
  return found;
end $$;
create or replace function public.orbit_chat_mail_error(p_secret text, p_error text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  update public.support_state set mail_error = left(p_error, 300), mail_error_at = case when p_error is null then null else now() end where one;
end $$;

/** every 5 minutes: unread messages nobody was told about yet, and uploads / chats that never became a message */
create or replace function public.orbit_chat_sweep(p_secret text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_files jsonb; v_owner jsonb; v_visitor jsonb;
begin
  perform private.check(p_secret);
  with d as (delete from public.support_files where message_id is null and created_at < now() - interval '1 day' returning id, chat_id, upload_id)
    select coalesce(jsonb_agg(jsonb_build_object('chat', chat_id, 'id', id, 'upload', upload_id)), '[]'::jsonb) into v_files from d;
  delete from public.support_chats c where last_at is null and created_at < now() - interval '1 day'
    and not exists (select 1 from public.support_files f where f.chat_id = c.id);
  with u as (update public.support_chats set owner_mailed = now()
     where unread_owner > 0 and visitor_at > coalesce(owner_mailed, '-infinity') and visitor_at < now() - interval '1 minute'
       and coalesce(owner_mailed, '-infinity') < now() - interval '10 minutes' returning id, first, last, email, unread_owner as n)
    select coalesce(jsonb_agg(to_jsonb(u)), '[]'::jsonb) into v_owner from u;
  with u as (update public.support_chats set visitor_mailed = now()
     where unread_visitor > 0 and owner_at > coalesce(visitor_mailed, '-infinity') and owner_at < now() - interval '1 minute'
       and coalesce(visitor_mailed, '-infinity') < now() - interval '10 minutes' returning id, first, last, email, unread_visitor as n)
    select coalesce(jsonb_agg(to_jsonb(u)), '[]'::jsonb) into v_visitor from u;
  return jsonb_build_object('files', v_files, 'owner', v_owner, 'visitor', v_visitor);
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'orbit\_chat\_%' loop
    execute format('revoke all on function %s from public, authenticated', f.sig);
    execute format('grant execute on function %s to anon', f.sig);
  end loop;
end $$;

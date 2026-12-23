-- The Gmail app password the chat's emails are sent with, typed by the owner in HQ > Chat. Sealed by the site (AES-256-GCM,
-- keyed from ORBIT_SECRET, lib/chat-seal.ts) before it gets here: the database never sees it readable.
alter table public.support_state add column if not exists mail_pass text;

create or replace function public.orbit_chat_pass(p_secret text, p_pass text default null) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  if p_pass is not null then
    update public.support_state set mail_pass = nullif(left(p_pass, 500), ''), mail_error = null, mail_error_at = null where one;
  end if;
  return (select mail_pass from public.support_state);
end $$;
revoke all on function public.orbit_chat_pass(text, text) from public, authenticated;
grant execute on function public.orbit_chat_pass(text, text) to anon;

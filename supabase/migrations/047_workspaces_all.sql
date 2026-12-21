-- 047 (owner 2026-12-21): HQ's Workspace globe was empty because only workspaces made while logged in were recorded.
-- Now every workspace is recorded (guest ones too, with kept = false). Only kept ones (an account's) keep their
-- contents forever; a guest workspace still closes after 4 hours. "Keep it" upgrades the row (account + kept).
alter table public.workspaces add column if not exists kept boolean not null default false;
update public.workspaces set kept = true where user_id is not null;

create or replace function public.orbit_workspace_add(p_secret text, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := nullif(p->>'user', '')::uuid;
begin
  perform private.check(p_secret);
  insert into public.workspaces (slug, user_id, email, country, city, lat, lon, kept)
  values (p->>'slug', v_user, nullif(left(p->>'email', 254), ''), nullif(left(p->>'country', 2), ''),
          nullif(left(p->>'city', 60), ''), nullif(p->>'lat', '')::real, nullif(p->>'lon', '')::real, v_user is not null)
  on conflict (slug) do update set
    user_id = coalesce(excluded.user_id, public.workspaces.user_id),
    email = coalesce(excluded.email, public.workspaces.email),
    kept = public.workspaces.kept or excluded.kept,
    country = coalesce(public.workspaces.country, excluded.country),
    city = coalesce(public.workspaces.city, excluded.city),
    lat = coalesce(public.workspaces.lat, excluded.lat),
    lon = coalesce(public.workspaces.lon, excluded.lon);
end $$;

create or replace function public.orbit_workspace_keep(p_secret text, p_slug text, p_kind text, p_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_until timestamptz := now() + interval '100 years';
begin
  perform private.check(p_secret);
  if not exists (select 1 from public.workspaces where slug = p_slug and kept) then return false; end if;
  if p_kind = 'o' then
    update public.transfers set expires_at = v_until where id = p_id and substring(name from '^⟪s=([^;⟫]+)') = p_slug and expires_at > now();
  elsif p_kind = 'b' then
    update public.bubbles set expires_at = v_until where id = p_id and space = p_slug and expires_at > now();
  elsif p_kind = 't' then
    update public.tasks set expires_at = v_until where id = p_id and space = p_slug and expires_at > now();
  else
    return false;
  end if;
  return found;
end $$;

create or replace function public.orbit_workspace_keep_all(p_secret text, p_slug text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_until timestamptz := now() + interval '100 years';
begin
  perform private.check(p_secret);
  if not exists (select 1 from public.workspaces where slug = p_slug and kept) then return; end if;
  update public.transfers set expires_at = v_until where expires_at > now() and substring(name from '^⟪s=([^;⟫]+)') = p_slug;
  update public.bubbles set expires_at = v_until where expires_at > now() and space = p_slug;
  update public.tasks set expires_at = v_until where expires_at > now() and space = p_slug;
end $$;

create or replace function public.orbit_admin_workspaces(p_secret text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  return coalesce((select jsonb_agg(x order by x.created_at desc) from (
    select w.slug, w.email, w.country, w.city, w.lat, w.lon, w.created_at, w.kept, (s.burnt_at is not null) as closed,
      (select count(*) from public.space_members m where m.slug = w.slug and not m.gone) as people,
      (select count(*) from public.transfers t where substring(t.name from '^⟪s=([^;⟫]+)') = w.slug and t.expires_at > now()) as files,
      (select coalesce(sum(t.size), 0) from public.transfers t where substring(t.name from '^⟪s=([^;⟫]+)') = w.slug and t.expires_at > now()) as bytes,
      (select coalesce(sum(t.downloads), 0) from public.transfers t where substring(t.name from '^⟪s=([^;⟫]+)') = w.slug) as downloads,
      (select count(*) from public.bubbles b where b.space = w.slug and b.expires_at > now()) as notes,
      (select count(*) from public.tasks k where k.space = w.slug and k.expires_at > now()) as tasks,
      greatest(w.created_at,
        (select max(t.created_at) from public.transfers t where substring(t.name from '^⟪s=([^;⟫]+)') = w.slug),
        (select max(b.created_at) from public.bubbles b where b.space = w.slug),
        (select max(k.created_at) from public.tasks k where k.space = w.slug),
        (select max(m.joined_at) from public.space_members m where m.slug = w.slug)) as last_active
    from public.workspaces w join public.spaces s on s.slug = w.slug) x), '[]'::jsonb);
end $$;

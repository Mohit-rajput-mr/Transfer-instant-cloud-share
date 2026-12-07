-- 045 (owner 2026-12-07):
--  * Workspaces: a space made as "Workspace only" by a signed-in account. It never closes, and what is posted in it
--    (files, notes, tasks) stays as long as it exists. Created only with an account (POST /api/spaces checks it).
--    public.workspaces holds who made it (account), where (IP city, ~1 km) and when, for HQ's Workspace globe.
--  * Notes on HQ's globe: every public note (not anonymous) adds a geo_events row of kind 'note' (its IP city).
--  * HQ sees per workspace only counts (people, files, bytes, notes, tasks, downloads, last activity), never content.

create table if not exists public.workspaces (
  slug text primary key references public.spaces(slug) on delete cascade,
  user_id uuid,
  email text,
  country text, city text, lat real, lon real,
  created_at timestamptz not null default now()
);
alter table public.workspaces enable row level security;

/** a workspace was just made (its space row exists) */
create or replace function public.orbit_workspace_add(p_secret text, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  insert into public.workspaces (slug, user_id, email, country, city, lat, lon)
  values (p->>'slug', nullif(p->>'user', '')::uuid, nullif(left(p->>'email', 254), ''), nullif(left(p->>'country', 2), ''),
          nullif(left(p->>'city', 60), ''), nullif(p->>'lat', '')::real, nullif(p->>'lon', '')::real)
  on conflict (slug) do nothing;
end $$;

/** something posted in a workspace stays while the workspace exists (no end date that matters) */
create or replace function public.orbit_workspace_keep(p_secret text, p_slug text, p_kind text, p_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_until timestamptz := now() + interval '100 years';
begin
  perform private.check(p_secret);
  if not exists (select 1 from public.workspaces where slug = p_slug) then return false; end if;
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

/** bytes stored in a workspace right now (its storage cap is checked against this) */
create or replace function public.orbit_workspace_used(p_secret text, p_slug text) returns bigint
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  return (select coalesce(sum(size), 0)::bigint from public.transfers
           where substring(name from '^⟪s=([^;⟫]+)') = p_slug and expires_at > now());
end $$;

/** a public note was posted: where (IP city), for HQ's globe */
create or replace function public.orbit_geo_note(p_secret text, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  if nullif(p->>'lat', '') is null then return; end if;
  insert into public.geo_events (kind, transfer_id, label, country, city, lat, lon)
  values ('note', left(p->>'id', 16), 'note', nullif(left(p->>'country', 2), ''), nullif(left(p->>'city', 60), ''),
          (p->>'lat')::real, (p->>'lon')::real);
end $$;

/** HQ's Workspace globe: every workspace with counts only */
create or replace function public.orbit_admin_workspaces(p_secret text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  return coalesce((select jsonb_agg(x order by x.created_at desc) from (
    select w.slug, w.email, w.country, w.city, w.lat, w.lon, w.created_at,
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
    from public.workspaces w) x), '[]'::jsonb);
end $$;

-- HQ pins: notes join the globe (kind 'note'), the rest exactly as in 032
create or replace function public.orbit_admin_pins(p_secret text, p_since timestamptz) returns jsonb
language plpgsql security definer set search_path = '' stable as $$
declare r jsonb; s timestamptz := least(p_since, now());
begin
  perform private.check(p_secret);
  select jsonb_build_object(
    'points', coalesce((select jsonb_agg(jsonb_build_object('k', kind, 'lat', la, 'lon', lo, 'n', n, 'city', ci, 'cc', co,
        'bytes', b, 'first', f, 'last', l)) from (
        select kind, round(lat::numeric, 2) la, round(lon::numeric, 2) lo, count(*) n, max(city) ci, max(country) co,
               coalesce(sum(bytes), 0) b, min(at) f, max(at) l
          from public.geo_events
         where kind in ('upload', 'download') and lat is not null and at >= coalesce(s, now() - interval '30 days')
         group by 1, 2, 3 order by n desc limit 3000) x), '[]'::jsonb),
    'notes', coalesce((select jsonb_agg(jsonb_build_object('lat', la, 'lon', lo, 'n', n, 'city', ci, 'cc', co, 'first', f, 'last', l)) from (
        select round(lat::numeric, 2) la, round(lon::numeric, 2) lo, count(*) n, max(city) ci, max(country) co, min(at) f, max(at) l
          from public.geo_events
         where kind = 'note' and lat is not null and at >= coalesce(s, now() - interval '30 days')
         group by 1, 2 order by n desc limit 3000) x), '[]'::jsonb),
    'visitors', coalesce((select jsonb_agg(jsonb_build_object('lat', la, 'lon', lo, 'n', n, 'city', ci, 'cc', co,
        'first', f, 'last', l)) from (
        select round(lat::numeric, 2) la, round(lon::numeric, 2) lo, count(*) n, max(city) ci, max(country) co,
               min(first_seen) f, max(last_seen) l
          from public.sessions
         where lat is not null and (s is null or last_seen >= s)
         group by 1, 2 order by n desc limit 3000) x), '[]'::jsonb),
    'routes', coalesce((select jsonb_agg(x order by x.down_at desc) from (
        select d.transfer_id id, d.bytes, d.at down_at, d.ms down_ms, d.label to_label, d.country to_cc, d.city to_city,
               d.lat to_lat, d.lon to_lon, d.from_lat, d.from_lon,
               u.at up_at, u.ms up_ms, u.label from_label, u.country from_cc, u.city from_city
          from public.geo_events d
          left join lateral (select at, ms, label, country, city from public.geo_events u
                              where u.kind = 'upload' and u.transfer_id = d.transfer_id order by u.at limit 1) u on true
         where d.kind = 'download' and d.from_lat is not null and d.lat is not null
           and d.at >= coalesce(s, now() - interval '24 hours')
         order by d.at desc limit 1500) x), '[]'::jsonb),
    'uploads', coalesce((select jsonb_agg(jsonb_build_object('id', e.transfer_id, 'at', e.at, 'ms', e.ms)) from public.geo_events e
         where e.kind = 'upload' and e.transfer_id in (select id from public.transfers where expires_at > now())), '[]'::jsonb)
  ) into r;
  return r;
end $$;

revoke all on function public.orbit_workspace_add(text, jsonb), public.orbit_workspace_keep(text, text, text, text),
  public.orbit_workspace_used(text, text), public.orbit_geo_note(text, jsonb), public.orbit_admin_workspaces(text) from public, authenticated;
grant execute on function public.orbit_workspace_add(text, jsonb), public.orbit_workspace_keep(text, text, text, text),
  public.orbit_workspace_used(text, text), public.orbit_geo_note(text, jsonb), public.orbit_admin_workspaces(text) to anon;

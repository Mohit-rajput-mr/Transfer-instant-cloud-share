-- 046 (owner 2026-12-08): anyone may open a workspace; without an account it closes after 4 hours. Logging in and
-- pressing "Keep it" makes it the account's: the sealed meta gets the account (orbit_space_set_meta, content untouched,
-- unlike orbit_space_reopen) and everything already in it is kept with it (orbit_workspace_keep_all).

/** replace a space's sealed meta, nothing else (its people, files, notes and tasks stay as they are) */
create or replace function public.orbit_space_set_meta(p_secret text, p_slug text, p_meta text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check(p_secret);
  update public.spaces set meta = p_meta where slug = p_slug and not anon and burnt_at is null;
  return found;
end $$;

/** a workspace became an account's: what is in it now stays while it exists */
create or replace function public.orbit_workspace_keep_all(p_secret text, p_slug text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_until timestamptz := now() + interval '100 years';
begin
  perform private.check(p_secret);
  if not exists (select 1 from public.workspaces where slug = p_slug) then return; end if;
  update public.transfers set expires_at = v_until where expires_at > now() and substring(name from '^⟪s=([^;⟫]+)') = p_slug;
  update public.bubbles set expires_at = v_until where expires_at > now() and space = p_slug;
  update public.tasks set expires_at = v_until where expires_at > now() and space = p_slug;
end $$;

revoke all on function public.orbit_space_set_meta(text, text, text), public.orbit_workspace_keep_all(text, text) from public, authenticated;
grant execute on function public.orbit_space_set_meta(text, text, text), public.orbit_workspace_keep_all(text, text) to anon;

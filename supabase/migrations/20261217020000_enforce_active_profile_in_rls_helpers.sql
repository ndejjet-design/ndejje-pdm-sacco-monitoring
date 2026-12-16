-- Authorization helpers read the canonical user profile rather than trusting mutable client state.
-- Disabled users are immediately denied by RLS, including while an old JWT remains unexpired.
create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select coalesce(p.role,'')
  from public.user_profiles p
  where p.id = (select auth.uid())
    and p.active = true
$$;

create or replace function public.current_sacco_id()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select p.sacco_id
  from public.user_profiles p
  where p.id = (select auth.uid())
    and p.active = true
$$;

revoke all on function public.current_app_role() from public, anon;
revoke all on function public.current_sacco_id() from public, anon;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.current_sacco_id() to authenticated;

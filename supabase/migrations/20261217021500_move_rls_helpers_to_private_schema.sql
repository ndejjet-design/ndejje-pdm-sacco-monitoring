-- Move RLS helpers out of the exposed public API schema.
-- The helpers still read canonical active profiles, so disabled users are denied immediately.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
create or replace function private.current_app_role()
returns text language sql stable security definer
set search_path = pg_catalog, public
as $$ select coalesce(p.role,'') from public.user_profiles p where p.id=(select auth.uid()) and p.active=true $$;
create or replace function private.current_sacco_id()
returns uuid language sql stable security definer
set search_path = pg_catalog, public
as $$ select p.sacco_id from public.user_profiles p where p.id=(select auth.uid()) and p.active=true $$;
revoke all on function private.current_app_role() from public, anon;
revoke all on function private.current_sacco_id() from public, anon;
grant execute on function private.current_app_role() to authenticated;
grant execute on function private.current_sacco_id() to authenticated;
do $$
declare r record; q text; wc text;
begin
 for r in select schemaname,tablename,policyname,qual,with_check from pg_policies
          where schemaname='public'
            and (coalesce(qual,'') like '%current_app_role%'
              or coalesce(qual,'') like '%current_sacco_id%'
              or coalesce(with_check,'') like '%current_app_role%'
              or coalesce(with_check,'') like '%current_sacco_id%')
 loop
   q:=replace(replace(r.qual,'current_app_role()','private.current_app_role()'),'current_sacco_id()','private.current_sacco_id()');
   wc:=replace(replace(r.with_check,'current_app_role()','private.current_app_role()'),'current_sacco_id()','private.current_sacco_id()');
   if q is not null and wc is not null then
     execute format('alter policy %I on %I.%I using (%s) with check (%s)',r.policyname,r.schemaname,r.tablename,q,wc);
   elsif q is not null then
     execute format('alter policy %I on %I.%I using (%s)',r.policyname,r.schemaname,r.tablename,q);
   elsif wc is not null then
     execute format('alter policy %I on %I.%I with check (%s)',r.policyname,r.schemaname,r.tablename,wc);
   end if;
 end loop;
end $$;
drop function public.current_app_role();
drop function public.current_sacco_id();
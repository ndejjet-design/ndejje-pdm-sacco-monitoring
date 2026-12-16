create or replace function public.bootstrap_first_town_supervisor(p_user_id uuid, p_full_name text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  perform pg_advisory_xact_lock(hashtext('ndejje-pdm-first-supervisor'));
  if exists (select 1 from public.user_profiles limit 1) then
    raise exception 'Initial supervisor has already been created';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'Authentication account does not exist';
  end if;
  update auth.users
     set raw_app_meta_data = coalesce(raw_app_meta_data,'{}'::jsonb)
       || jsonb_build_object('role','TOWN_COUNCIL_SUPERVISOR','sacco_id',null),
         updated_at = now()
   where id = p_user_id;
  insert into public.user_profiles(id,full_name,role,sacco_id,active)
  values(p_user_id,trim(p_full_name),'TOWN_COUNCIL_SUPERVISOR',null,true);
end;
$$;
revoke all on function public.bootstrap_first_town_supervisor(uuid,text) from public, anon, authenticated;
grant execute on function public.bootstrap_first_town_supervisor(uuid,text) to service_role;

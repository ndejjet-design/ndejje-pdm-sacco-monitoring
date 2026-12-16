drop policy if exists beneficiaries_update_scope on public.beneficiaries;
create policy beneficiaries_update_scope
on public.beneficiaries for update to authenticated
using (sacco_id = private.current_sacco_id() and private.current_app_role() = 'SACCO_SUPERVISOR')
with check (sacco_id = private.current_sacco_id() and private.current_app_role() = 'SACCO_SUPERVISOR');
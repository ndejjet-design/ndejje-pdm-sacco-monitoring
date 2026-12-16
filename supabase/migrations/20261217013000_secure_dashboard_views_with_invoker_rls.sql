-- Dashboard summary views must honor the caller's RLS policies.
-- This is a safe, non-destructive security hardening migration.
alter view public.sacco_dashboard_summary set (security_invoker = true);
alter view public.town_council_dashboard_summary set (security_invoker = true);

revoke all on public.sacco_dashboard_summary from anon;
revoke all on public.town_council_dashboard_summary from anon;
grant select on public.sacco_dashboard_summary to authenticated;
grant select on public.town_council_dashboard_summary to authenticated;

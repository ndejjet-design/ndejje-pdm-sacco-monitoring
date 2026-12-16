# Ndejje Town Council PDM SACCO Monitoring

Independent shared application for Buyego, Ssambwe, Kiyana and Kabuye PDM SACCOs.

## Technology
- Static browser application in `index.html`
- Supabase Auth email/password
- Supabase Postgres with Row Level Security
- Supabase Edge Functions: `bootstrap-supervisor` (one-time) and `user-admin`
- GitHub source control and GitHub Pages deployment workflow

## Financial definitions
The dashboard keeps these separate:
1. **Got PDM Funds** — number of beneficiaries whose PDM status is funded.
2. **PDM funds received** — allocation receipts recorded by the SACCO.
3. **Amount disbursed** — actual principal issued to beneficiaries, including principal adjustments.
4. **Amount paid back** — repayments recorded.
5. **Outstanding balance** — total due, including interest and adjustments, less repayments.

Both SACCO and Town Council dashboards show the measures. The Town Council dashboard includes a comparison for all four SACCOs.

## Roles
- `TOWN_COUNCIL_SUPERVISOR`: all-SACCO read-only oversight, consolidated reporting, and account administration.
- `SACCO_SUPERVISOR`: full operations in one assigned SACCO, including fund receipts, beneficiary disbursements, adjustments, settings and user-independent reports.
- `DATA_ENTRY`: permitted beneficiary and repayment entry within one assigned SACCO.
- `VIEWER`: read-only access within one assigned SACCO.

User creation is performed by the deployed `user-admin` Edge Function. The initial Town Council Supervisor is created through the one-time `bootstrap-supervisor` function. Passwords are managed by Supabase Auth and are never stored in the application database.

## Browser test URL

The static application is currently served by the Supabase Edge Function:

https://zkphaflcanlpershifsv.supabase.co/functions/v1/pdm-app

The source of truth remains `index.html` in this repository. The deployment is refreshed from the committed file when the Edge Function is redeployed.

## First use
1. Open the deployed GitHub Pages site.
2. On the first setup screen, create the Town Council Supervisor with an official email and a strong password (12+ characters).
3. Sign in and create SACCO users, assigning each to exactly one parish.
4. SACCO Supervisors record fund receipts and beneficiary disbursements. Data Entry users maintain beneficiary records and record repayments.
5. Use Reports to print/save PDF or export Excel/CSV.

## Reference-system parity
The new system is separate from the original reference applications. Do not modify the source applications or their live data. Preserve the original workflows, field meanings, NIN decoding defaults, age groups, financial calculations, navigation and dashboard arrangement as implementation continues. Reference defaults: age groups 18–35, 36–59, 60+; UGX 1,000,000 principal; 6% simple interest; 3 years; funded-member total amount UGX 1,004,000.

## Important
- Do not store service-role keys, passwords, beneficiary data or other secrets in GitHub.
- The publishable Supabase key in the browser is intended for client use; database RLS is the security boundary.
- SMS messages are currently saved to the communication log. Actual SMS delivery requires an approved provider integration.
- Review the reference-parity checklist before production sign-off.

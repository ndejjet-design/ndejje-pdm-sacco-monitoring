# Ndejje Town Council PDM SACCO Monitoring System

Independent monitoring application for Buyego, Ssambwe, Kiyana and Kabuye PDM SACCOs.

## Non-negotiable parity requirements
The new system must preserve the reference applications' dashboard layouts, field names, operational workflows, reports, import/export behavior, NIN-derived demographics, PDM rules, audit trail, SMS workflow and user-role model. This repository is a fresh implementation; existing reference systems and their data must not be modified.

## Architecture
- GitHub: source control and reviewed commits.
- Supabase Auth: email/password authentication.
- Supabase Postgres: shared records with parish/SACCO ownership.
- Row Level Security: SACCO users restricted to their assigned SACCO; Town Council is read-only oversight except user administration.
- Reports: printable and Excel/PDF export.

## Financial definitions
- PDM funds received: allocation/transfer received by a SACCO from the programme.
- Amount disbursed: actual beneficiary disbursements.
- Amount repaid: repayments actually recorded by the SACCO.
- Outstanding: disbursed principal/interest and approved adjustments less repayments, calculated using the reference system's rules.
These measures are separate at both SACCO and Town Council levels.

## Current status
Foundation repository initialized. Database migrations are maintained in `supabase/migrations`. Do not commit credentials, service-role keys, passwords, or real beneficiary personal data.

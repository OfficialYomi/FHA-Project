# ADR 0002: Multi-Role Isolated Dashboards, Enterprise Superadmin & Data Protection Architecture

## Context
The FHA Project Delivery & Executive Monitoring Platform requires a strict multi-tenant, role-isolated architecture across 7 executive and operational personas:
1. **MD (Managing Director)**: Nationwide governance, executive spend vs. budget, macro spatial analytics, and final treasury authorization.
2. **PM (Project Manager)**: Construction timelines, contractor milestone delivery, site scheduling, and technical reviews.
3. **QS (Quantity Surveyor)**: Bill of Quantities (BoQ) audit, milestone valuation certification, cost variance tracking, and scorecard evaluations.
4. **RE (Resident Engineer)**: On-site physical inspections, GPS-tagged proof-of-work, site defects logging, and stage clearances.
5. **FD (Finance Director)**: Fiscal allocations, treasury disbursements, contractor financial clearance, and payment batching.
6. **CONTRACTOR**: Milestone submissions, valuation claims, contractor KYC onboarding, and assigned project portfolio.
7. **SUPERADMIN**: Platform-wide governance (User Lifecycle, Bulk CSV Onboarding, KYC Approval Queue, Payment Gateways & Webhooks, Services Catalog, Live Runtime Branding Config, and AES-256-GCM Encrypted Third-Party API Credentials).

## Decision
1. **Strict Query-Level Data Isolation**:
   - Every API query enforces role-scoped filters at the SQL/Prisma level (e.g. contractors only receive rows where `contractor_id = $callerId`; REs only receive site inspections in their assigned jurisdiction).
   - Only `SUPERADMIN` and `MD` have unscoped cross-cutting visibility.
2. **Dynamic Shell Architecture**:
   - `GlobalHeader` and `GlobalSidebar` leverage unified CSS design tokens, dynamically mounting role-tailored navigation items while preserving a consistent, premium enterprise UI.
   - Elimination of all raw unicode emojis in favor of semantic **Lucide React** icon components.
3. **Encrypted Third-Party Credentials (`ApiCredential`)**:
   - Secrets are stored in the database using **AES-256-GCM** (with unique IV and authentication tags per entry).
   - The master key (`MASTER_ENCRYPTION_KEY`) resides strictly in `.env` / environment secrets managers and is never stored in the database.
4. **End-to-End Payment Engine (`Payment` model)**:
   - Complete ledger for transactions (`INITIATED`, `PENDING`, `SUCCESSFUL`, `FAILED`, `RETRYING`) with sandbox webhook processing for Paystack/Flutterwave and retry mechanism.
5. **Dynamic Runtime Branding (`BrandingConfig`)**:
   - Logos, favicons, header/footer typography, and per-dashboard color schemes stored in the database and applied dynamically via CSS custom properties.

## Status
Accepted.

## Consequences
- Requires database migration for new entities: `submissions`, `services`, `payments`, `api_credentials`, `branding_configs`, and extended `users` fields.
- Replaces generic dashboard with 7 tailored dashboard components and activity feeds.
- Retires all client `fallbackDb.ts` code in favor of database-backed APIs.

# Implementation Plan: Payment Gateways Governance & Management System

Enable real-time governance, live configuration, and 1-click enable/disable control of Payment Gateways (Paystack, Flutterwave, Remita, CBN RTGS) directly from the Superadmin Dashboard.

## Goal & Architecture Overview
1. **Persistence**: Dedicated PostgreSQL `payment_gateways` table tracking `is_enabled`, `environment` (`TEST`/`LIVE`), `is_default`, `supported_currencies`, and credentials references.
2. **Backend Enforcement**:
   - `GET /api/admin/gateways` & `PATCH /api/admin/gateways/:id/toggle` restricted to `SUPERADMIN`.
   - `POST /api/payments/initiate` actively checks `is_enabled = true` before creating transactions.
3. **Frontend UI**:
   - Interactive Gateway Cards with 1-click Toggle Switches, Test/Live Environment selectors, and Default Gateway indicators in `SuperadminDashboardView.tsx`.
   - Zero raw emojis (FaIcons / Lucide icons).

## Files Touched
- `scripts/migration_v3.sql` [NEW]
- `server.ts` [MODIFY]
- `src/components/dashboards/SuperadminDashboardView.tsx` [MODIFY]
- `scripts/test_gateways.ts` [NEW]

## Verification
- Automated test script validating Superadmin toggle, disabled gateway rejection on payment initiate, and non-admin 403 blocks.

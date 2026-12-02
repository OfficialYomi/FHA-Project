# Multi-Role Dashboard & Superadmin System Spec — Implementation Plan (with Font Awesome Icons)

## 1. Codebase & Database Audit (What We Have Already)

### 1.1 Existing Database State (`fha_db` on PostgreSQL 18)
- **15 Active Tables**: `users`, `contractors`, `estates`, `projects`, `house_types`, `project_units`, `project_milestones`, `photo_updates`, `valuations`, `valuation_approval_steps` (append-only), `valuation_photos`, `documents`, `contractor_scorecards`, `risk_alerts`, `audit_logs`.
- **Active Enums**: `user_role` (`MD`, `PM`, `RE`, `QS`, `FD`, `CT`, `CONTRACTOR`, `ADMIN`), `contractor_status`, `project_status`, `assignment_status`, `construction_stage`, `valuation_stage`, `approval_decision`, `risk_severity`, `risk_category`, `document_type`.
- **Pre-Seeded Records**: 8 users with salted Bcrypt hashes, 3 vetted contractors, 3 housing projects, 1 active valuation claim with append-only approval steps, 1 scorecard, 1 risk alert.

### 1.2 Existing Backend Routes (`server.ts`)
- REST API with parameterized queries and ACID transactions for contractors, projects, valuations, scorecards, risk alerts, user management, and login.

### 1.3 Font Awesome (FA) Icon Strategy & Emoji Replacement
- Build dedicated **Font Awesome Icon System** in [`src/components/icons/FaIcons.tsx`](file:///home/Onahi/Devdir/yonah/FHA-Project/src/components/icons/FaIcons.tsx) providing standard FA icons:
  - `FaExclamationTriangle`, `FaCheckCircle`, `FaTimesCircle`, `FaBuilding`, `FaCoins`, `FaFileAlt`, `FaLightbulb`, `FaStar`, `FaShieldAlt`, `FaCheck`, `FaHardHat`, `FaUserTie`, `FaMoneyBillWave`, `FaClipboardCheck`, `FaCogs`, `FaUsers`, `FaKey`, `FaCreditCard`, `FaFileInvoiceDollar`, `FaPalette`, `FaDownload`, `FaUpload`, `FaTrash`, `FaEdit`, `FaArrowRight`, `FaChartPie`, `FaMapMarkedAlt`, `FaLock`, `FaBell`, `FaSync`.
- **Target Replacement Across 9 Identified Files**:
  1. `src/utils/yomiLocalEngine.ts` ➔ Replace emojis (⚠️, 💡, 🏗️, 💰, 📑) with text tags or clean Markdown badges rendered via `FaIcons`.
  2. `src/db/index.ts` ➔ Replace console emojis (🚨, ⚠️) with clean enterprise log prefixes `[FATAL]`, `[WARN]`, `[ERROR]`.
  3. `src/components/NigeriaMap.tsx` ➔ Replace 👉 with `<FaArrowRight />`.
  4. `src/components/ProjectsView.tsx` ➔ Replace ⚠️ and ✅ with `<FaExclamationTriangle />` and `<FaCheckCircle />`.
  5. `src/components/RiskAlertsView.tsx` ➔ Replace ✓ with `<FaCheck />`.
  6. `src/components/DashboardView.tsx` ➔ Replace ● with styled status indicator dots and `<FaExclamationTriangle />`.
  7. `src/components/ValuationsView.tsx` ➔ Replace ⚠️ and ✅ with `<FaExclamationTriangle />` and `<FaCheckCircle />`.
  8. `src/components/FormattedChatResponse.tsx` ➔ Replace ⚠️ with `<FaExclamationTriangle />`.
  9. `src/components/EstatesView.tsx` ➔ Replace ★ with `<FaStar />`.

---

## 2. Multi-Role & Superadmin System Architecture

```mermaid
graph TD
    User([User Client]) --> Auth[JWT & Role Scoping Middleware]
    Auth --> Shell[Global Shell: Header + Role-Driven Sidebar with FA Icons]
    
    subgraph "7 Isolated Role Dashboards"
        Shell --> R_MD[MD Macro Executive Cockpit]
        Shell --> R_PM[PM Construction & Milestone Cockpit]
        Shell --> R_QS[QS BoQ, Certification & Cost Cockpit]
        Shell --> R_RE[RE Field Inspection & GPS Photo Cockpit]
        Shell --> R_FD[FD Fiscal Ledger & Disbursement Cockpit]
        Shell --> R_Contractor[Contractor Portal & Submissions]
        Shell --> R_Superadmin[Superadmin Governance Tower]
    end
    
    subgraph "Superadmin Control Center"
        R_Superadmin --> SA_Users[User Management + Bulk CSV + KYC]
        R_Superadmin --> SA_Payments[Payments Engine, Webhooks & Retry]
        R_Superadmin --> SA_Services[Services Catalog CRUD]
        R_Superadmin --> SA_Submissions[Submissions Validation Queue]
        R_Superadmin --> SA_Branding[Live Branding & Dynamic CSS Theming]
        R_Superadmin --> SA_Creds[AES-256-GCM Encrypted Credentials]
        R_Superadmin --> SA_Reports[PDF & CSV Export Engine]
    end

    subgraph "Extended PostgreSQL Persistence (fha_db)"
        DB[(PostgreSQL 18)]
        DB --> T_Core[Core 15 Tables]
        DB --> T_Submissions[submissions]
        DB --> T_Services[services]
        DB --> T_Payments[payments ledger]
        DB --> T_Creds[api_credentials]
        DB --> T_Branding[branding_configs]
        DB --> T_Audit[audit_logs]
    end
```

---

## 3. Phased Implementation Roadmap

### Phase 1: Database Schema Extension & Cryptography Engine
1. **Database Migration (`scripts/migration_v2.sql`)**:
   - Add `SUPERADMIN` to `user_role` enum.
   - Add `submissions` table (`id`, `author_id`, `author_name`, `author_role`, `project_id`, `title`, `category`, `description`, `attachments`, `status`, `reviewer_id`, `reviewer_name`, `reviewer_feedback`, `created_at`, `updated_at`).
   - Add `services` table (`id`, `name`, `code`, `category`, `description`, `fee`, `turnaround_days`, `status`, `created_at`, `updated_at`).
   - Add `payments` table (`id`, `reference`, `provider`, `amount`, `currency`, `status`, `purpose`, `payer_id`, `payer_name`, `contractor_id`, `valuation_id`, `metadata`, `webhook_payload`, `created_at`, `updated_at`).
   - Add `api_credentials` table (`id`, `service_name`, `key_type`, `masked_value`, `encrypted_value`, `iv`, `auth_tag`, `last_rotated_at`, `updated_by`, `created_at`, `updated_at`).
   - Add `branding_configs` table (`id`, `platform_name`, `logo_url`, `favicon_url`, `header_text`, `footer_text`, `primary_theme_color`, `accent_theme_color`, `dashboard_themes`, `updated_by`, `updated_at`).
   - Extend `users` table: `type_category`, `status`, `kyc_status`, `kyc_documents`, `notification_settings`, `phone`.
2. **Crypto Utility (`src/utils/crypto.ts`)**:
   - AES-256-GCM encryption & decryption with `MASTER_ENCRYPTION_KEY` from `.env`.
3. **Database Seeding (`scripts/seedRunner.ts`)**:
   - Seed `SUPERADMIN` account (`username: SUPERADMIN`, password `password@123`).
   - Seed default branding configuration, initial services catalog, and sample submissions.

---

### Phase 2: Backend API & Query-Level Role Scoping
1. **Strict Query-Level Isolation**:
   - **Contractor**: Only records matching `contractor_id = caller.contractorId`.
   - **RE**: Field verifications and photo updates assigned to the RE.
   - **PM / QS / FD**: Scoped to their respective jurisdiction and verification pipeline.
   - **Superadmin**: Full unscoped access across all entities.
2. **Dedicated Endpoints**:
   - **Personal Settings**: `GET /api/auth/me`, `POST /api/auth/settings/profile`, `POST /api/auth/settings/password`, `POST /api/auth/settings/notifications`.
   - **Submissions**: `GET /api/submissions` (Role-scoped), `POST /api/submissions`, `POST /api/submissions/:id/review`.
   - **Services**: `GET /api/services`, `POST /api/services`, `PUT /api/services/:id`, `DELETE /api/services/:id`.
   - **Payments & Webhooks**: `GET /api/payments`, `POST /api/payments/initiate`, `POST /api/payments/webhook/:provider`, `POST /api/payments/:id/retry`.
   - **Superadmin Management**: `POST /api/admin/users/bulk-import`, `PATCH /api/admin/users/:id/status`, `GET /api/admin/kyc/queue`, `POST /api/admin/kyc/:userId/review`.
   - **Branding & Credentials**: `GET /api/branding`, `POST /api/branding`, `GET /api/credentials`, `POST /api/credentials`, `DELETE /api/credentials/:id`.
   - **Role Dashboards**: `GET /api/dashboard/:role`, `GET /api/activity-feed/:role`.

---

### Phase 3: Global Shell & Font Awesome (FA) Design System
1. **Font Awesome Component Library (`src/components/icons/FaIcons.tsx`)**:
   - Clean SVG Font Awesome icon set.
2. **`GlobalHeader.tsx`**:
   - Reads branding dynamically from `/api/branding`.
   - Displays user profile badge with FA icons, notifications popover, theme switcher, and personal settings navigation.
3. **`GlobalSidebar.tsx`**:
   - Dynamic nav items per role using Font Awesome icons.
   - Real-time badge counter for pending items per role.
4. **Emoji Cleanup**:
   - Replace all emojis in the 9 identified files with corresponding Font Awesome icons.

---

### Phase 4: Per-Role Dashboards & User Settings
1. **7 Distinct Dashboard Views**:
   - `src/components/dashboards/MDDashboardView.tsx`
   - `src/components/dashboards/PMDashboardView.tsx`
   - `src/components/dashboards/QSDashboardView.tsx`
   - `src/components/dashboards/REDashboardView.tsx`
   - `src/components/dashboards/FDDashboardView.tsx`
   - `src/components/dashboards/ContractorDashboardView.tsx`
   - `src/components/dashboards/SuperadminDashboardView.tsx`
2. **`src/components/UserSettingsView.tsx`**:
   - Profile management, password change with security validation, and notification toggles.

---

### Phase 5: Superadmin Governance Suite
1. **User Management & Bulk CSV**: User CRUD + Bulk CSV parser with downloadable error report + KYC review queue.
2. **Payments Engine & Webhooks**: Live ledger + Sandbox Paystack/Flutterwave payments & webhooks simulation + retry.
3. **Services Catalog**: CRUD for public & internal housing services.
4. **Submissions Validation Queue**: PM/QS/RE/Contractor submissions review & feedback.
5. **Live Runtime Branding Configurator**: Live visual editor for logo URL, favicon URL, portal title, and per-role color tokens.
6. **Encrypted Third-Party Credentials Manager**: Masked keys table (`sk_live_••••••••`), credential rotation modal, AES-256-GCM encryption.
7. **Reports & Exports Engine**: Instant PDF / CSV export for Projects, Valuations, Payments, Contractors, and Audit Logs.

---

### Phase 6: Automated 7-Role Smoke Testing & QA
1. **Smoke Test Script (`scripts/smoke_test_all_roles.js`)**:
   - Authenticate as each of the 7 roles (`SUPERADMIN`, `MD`, `PM`, `QS`, `RE`, `FD`, `CONTRACTOR`).
   - Validate query isolation and test endpoints for 0 data leakage.
   - Test Superadmin bulk CSV import, payments simulation, services CRUD, live branding updates, and credential encryption/decryption.
   - Verify 0 non-functional buttons or hallucinated endpoints.

---

## Verification Plan

### Automated Tests
```bash
# Execute comprehensive 7-role QA smoke test
node scripts/smoke_test_all_roles.js
```

### Manual Verification
- Log in across all 7 user personas with `password@123`.
- Verify dynamic menu differences in `GlobalSidebar` with Font Awesome icons.
- Test Superadmin settings live update (e.g. changing portal name) and verify it applies live across the app.
- Confirm complete absence of raw emojis across all views.

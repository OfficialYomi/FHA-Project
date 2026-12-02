-- PostgreSQL Schema Migration V2: Multi-Role Dashboard & Superadmin Extensions

-- 1. Add SUPERADMIN to user_role enum
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'SUPERADMIN';

-- 2. New Enum Types
DO $$ BEGIN
  CREATE TYPE submission_status AS ENUM ('PENDING', 'IN_REVIEW', 'APPROVED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE service_status AS ENUM ('ACTIVE', 'INACTIVE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE payment_provider AS ENUM ('PAYSTACK', 'FLUTTERWAVE', 'DIRECT_BANK');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('INITIATED', 'PENDING', 'SUCCESSFUL', 'FAILED', 'RETRYING');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE kyc_status AS ENUM ('NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 3. Extend users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS type_category VARCHAR(128) DEFAULT 'EXECUTIVE';
ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(64) DEFAULT 'ACTIVE';
ALTER TABLE users ADD COLUMN IF NOT EXISTS kyc_status kyc_status DEFAULT 'APPROVED';
ALTER TABLE users ADD COLUMN IF NOT EXISTS kyc_documents JSONB DEFAULT '[]'::jsonb;
ALTER TABLE users ADD COLUMN IF NOT EXISTS notification_settings JSONB DEFAULT '{"emailAlerts": true, "smsAlerts": false, "valuationAlerts": true, "riskAlerts": true}'::jsonb;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(64);

-- 4. Submissions Table (PM, QS, RE, Contractor Reports & Milestone Claims)
CREATE TABLE IF NOT EXISTS submissions (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  author_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  author_name VARCHAR(255) NOT NULL,
  author_role VARCHAR(64) NOT NULL,
  project_id VARCHAR(64) REFERENCES projects(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(128) NOT NULL,
  description TEXT NOT NULL,
  attachments JSONB DEFAULT '[]'::jsonb,
  status submission_status DEFAULT 'PENDING' NOT NULL,
  reviewer_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  reviewer_name VARCHAR(255),
  reviewer_feedback TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 5. Services Catalog Table (Public & Enterprise Housing Services)
CREATE TABLE IF NOT EXISTS services (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name VARCHAR(255) UNIQUE NOT NULL,
  code VARCHAR(64) UNIQUE NOT NULL,
  category VARCHAR(128) NOT NULL,
  description TEXT NOT NULL,
  fee NUMERIC(18, 2) DEFAULT 0 NOT NULL,
  turnaround_days INTEGER DEFAULT 5 NOT NULL,
  status service_status DEFAULT 'ACTIVE' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 6. Payments Ledger Table (End-to-End Gateway & Sandbox Provider Engine)
CREATE TABLE IF NOT EXISTS payments (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  reference VARCHAR(128) UNIQUE NOT NULL,
  provider payment_provider DEFAULT 'PAYSTACK' NOT NULL,
  amount NUMERIC(18, 2) NOT NULL,
  currency VARCHAR(16) DEFAULT 'NGN' NOT NULL,
  status payment_status DEFAULT 'INITIATED' NOT NULL,
  purpose VARCHAR(255) NOT NULL,
  payer_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  payer_name VARCHAR(255) NOT NULL,
  contractor_id VARCHAR(64) REFERENCES contractors(id) ON DELETE SET NULL,
  valuation_id VARCHAR(64) REFERENCES valuations(id) ON DELETE SET NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  webhook_payload JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 7. AES-256-GCM Encrypted API Credentials Table
CREATE TABLE IF NOT EXISTS api_credentials (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  service_name VARCHAR(128) UNIQUE NOT NULL,
  key_type VARCHAR(64) NOT NULL,
  masked_value VARCHAR(128) NOT NULL,
  encrypted_value TEXT NOT NULL,
  iv VARCHAR(64) NOT NULL,
  auth_tag VARCHAR(64) NOT NULL,
  last_rotated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 8. Runtime Branding Configuration Table (Live Editable & Persisted)
CREATE TABLE IF NOT EXISTS branding_configs (
  id VARCHAR(64) PRIMARY KEY DEFAULT 'default-branding',
  platform_name VARCHAR(255) DEFAULT 'FHA Project Delivery & Executive Monitoring Platform' NOT NULL,
  logo_url TEXT DEFAULT '/favicon.svg' NOT NULL,
  favicon_url TEXT DEFAULT '/favicon.svg' NOT NULL,
  header_text VARCHAR(255) DEFAULT 'Federal Housing Authority (FHA) • Executive Project Command' NOT NULL,
  footer_text VARCHAR(255) DEFAULT '© 2026 Federal Housing Authority of Nigeria. Enterprise Monitoring Platform.' NOT NULL,
  primary_theme_color VARCHAR(32) DEFAULT '#047857' NOT NULL,
  accent_theme_color VARCHAR(32) DEFAULT '#059669' NOT NULL,
  dashboard_themes JSONB DEFAULT '{}'::jsonb,
  updated_by VARCHAR(255) DEFAULT 'SUPERADMIN',
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 9. Indexes for Query Scoping & Performance
CREATE INDEX IF NOT EXISTS idx_submissions_author ON submissions(author_id, status);
CREATE INDEX IF NOT EXISTS idx_submissions_project ON submissions(project_id);
CREATE INDEX IF NOT EXISTS idx_services_status ON services(status);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_contractor ON payments(contractor_id);
CREATE INDEX IF NOT EXISTS idx_payments_reference ON payments(reference);
CREATE INDEX IF NOT EXISTS idx_users_kyc ON users(kyc_status);

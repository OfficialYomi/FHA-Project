-- PostgreSQL Enterprise Schema Migration for FHA Project Delivery & Executive Monitoring Platform
-- Version: 2026.03.PostgreSQL (Initial Hardened Schema)

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Custom Enum Types
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('MD', 'PM', 'RE', 'QS', 'FD', 'CT', 'CONTRACTOR', 'ADMIN');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE contractor_status AS ENUM ('PENDING', 'APPROVED', 'SUSPENDED', 'BLACKLISTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE project_status AS ENUM ('ON_SCHEDULE', 'NEEDS_ATTENTION', 'DELAYED', 'COMPLETED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE assignment_status AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE construction_stage AS ENUM (
    'SITE_CLEARING', 'SETTING_OUT', 'EXCAVATION', 'FOUNDATION', 'GROUND_BEAM',
    'BLOCK_WORK', 'LINTEL', 'ROOFING', 'ELECTRICAL', 'PLUMBING', 'FINISHES',
    'EXTERNAL_WORKS', 'HANDOVER', 'COMPLETED'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE valuation_stage AS ENUM (
    'REQUEST_VALUATION', 'RESIDENT_ENGINEER_VERIFY', 'PROJECT_MANAGER_APPROVE',
    'QUANTITY_SURVEYOR_CERTIFY', 'FINANCE_REVIEW', 'EXECUTIVE_APPROVE', 'PAYMENT_RELEASED'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE approval_decision AS ENUM ('APPROVED', 'REJECTED', 'QUERY_RAISED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE risk_severity AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE risk_category AS ENUM ('TIMELINE', 'QUALITY', 'BUDGET', 'COMPLIANCE', 'ACTIVITY');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE document_type AS ENUM (
    'AWARD_LETTER', 'ARCHITECTURAL_DRAWING', 'STRUCTURAL_DRAWING',
    'TAX_CLEARANCE', 'PERFORMANCE_BOND', 'INSURANCE_POLICY', 'OTHER'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 3. Contractors Table
CREATE TABLE IF NOT EXISTS contractors (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  company_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  phone VARCHAR(64) NOT NULL,
  address TEXT NOT NULL,
  registration_no VARCHAR(128) UNIQUE NOT NULL,
  tax_id VARCHAR(128) UNIQUE NOT NULL,
  status contractor_status DEFAULT 'PENDING' NOT NULL,
  onboarded_date DATE DEFAULT CURRENT_DATE NOT NULL,
  contract_amount NUMERIC(18, 2) DEFAULT 0 NOT NULL,
  duration_months INTEGER DEFAULT 12 NOT NULL,
  bank_name VARCHAR(128) NOT NULL,
  account_number VARCHAR(64) NOT NULL,
  insurance_expiry DATE,
  performance_bond_expiry DATE,
  assigned_projects_count INTEGER DEFAULT 0 NOT NULL,
  rating NUMERIC(3, 2),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 4. Users Table (Enterprise RBAC + MFA + Lockout Ready)
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  username VARCHAR(64) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  role user_role NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  mfa_enabled BOOLEAN DEFAULT FALSE NOT NULL,
  mfa_secret VARCHAR(255),
  last_login TIMESTAMPTZ,
  account_locked BOOLEAN DEFAULT FALSE NOT NULL,
  contractor_id VARCHAR(64) REFERENCES contractors(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 5. Estates Table
CREATE TABLE IF NOT EXISTS estates (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name VARCHAR(255) UNIQUE NOT NULL,
  state VARCHAR(128) NOT NULL,
  city VARCHAR(128),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 6. Projects Table
CREATE TABLE IF NOT EXISTS projects (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  estate_id VARCHAR(64) REFERENCES estates(id) ON DELETE SET NULL,
  estate_name VARCHAR(255) NOT NULL,
  state VARCHAR(128) NOT NULL,
  house_type VARCHAR(255) NOT NULL,
  contractor_id VARCHAR(64) REFERENCES contractors(id) ON DELETE SET NULL,
  contractor_name VARCHAR(255),
  project_manager VARCHAR(255) NOT NULL,
  stages JSONB DEFAULT '{}'::jsonb,
  progress NUMERIC(5, 2) DEFAULT 0 NOT NULL,
  status project_status DEFAULT 'ON_SCHEDULE' NOT NULL,
  assignment_status assignment_status DEFAULT 'ACCEPTED' NOT NULL,
  start_date DATE NOT NULL,
  target_completion_date DATE NOT NULL,
  actual_completion_date DATE,
  budget NUMERIC(18, 2) DEFAULT 0 NOT NULL,
  spent NUMERIC(18, 2) DEFAULT 0 NOT NULL,
  timeline_exceeded_days INTEGER DEFAULT 0 NOT NULL,
  house_count INTEGER DEFAULT 1 NOT NULL,
  typologies JSONB DEFAULT '[]'::jsonb,
  last_updated TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 7. House Types & Units
CREATE TABLE IF NOT EXISTS house_types (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  project_id VARCHAR(64) REFERENCES projects(id) ON DELETE CASCADE NOT NULL,
  name VARCHAR(255) NOT NULL,
  units_count INTEGER DEFAULT 1 NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS project_units (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  house_type_id VARCHAR(64) REFERENCES house_types(id) ON DELETE CASCADE NOT NULL,
  unit_number VARCHAR(64) NOT NULL,
  status VARCHAR(64) DEFAULT 'PLANNED' NOT NULL,
  current_stage VARCHAR(128),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 8. Project Milestones
CREATE TABLE IF NOT EXISTS project_milestones (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  project_id VARCHAR(64) REFERENCES projects(id) ON DELETE CASCADE NOT NULL,
  stage construction_stage NOT NULL,
  is_completed BOOLEAN DEFAULT FALSE NOT NULL,
  progress NUMERIC(5, 2) DEFAULT 0 NOT NULL,
  completed_at TIMESTAMPTZ,
  verified_by VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  CONSTRAINT uq_project_stage UNIQUE(project_id, stage)
);

-- 9. Photo Updates (GPS Tagged & AI Detection)
CREATE TABLE IF NOT EXISTS photo_updates (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  project_id VARCHAR(64) REFERENCES projects(id) ON DELETE CASCADE NOT NULL,
  stage VARCHAR(128) NOT NULL,
  before_photo TEXT,
  after_photo TEXT NOT NULL,
  video_url TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  gps_accuracy DOUBLE PRECISION,
  location_name VARCHAR(255),
  uploaded_by VARCHAR(255) NOT NULL,
  is_ai_generated BOOLEAN DEFAULT FALSE NOT NULL,
  ai_confidence NUMERIC(5, 2),
  analysis_details TEXT,
  timestamp TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 10. Valuations Table
CREATE TABLE IF NOT EXISTS valuations (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  project_id VARCHAR(64) REFERENCES projects(id) ON DELETE RESTRICT NOT NULL,
  estate_name VARCHAR(255) NOT NULL,
  house_type VARCHAR(255) NOT NULL,
  contractor_name VARCHAR(255) NOT NULL,
  amount_requested NUMERIC(18, 2) NOT NULL,
  amount_certified NUMERIC(18, 2),
  current_stage valuation_stage DEFAULT 'REQUEST_VALUATION' NOT NULL,
  status VARCHAR(64) DEFAULT 'PENDING' NOT NULL,
  invoice_number VARCHAR(128) UNIQUE NOT NULL,
  certificate_number VARCHAR(128),
  date_created TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 11. Valuation Approval Steps (Append-Only Immutable Ledger)
CREATE TABLE IF NOT EXISTS valuation_approval_steps (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  valuation_id VARCHAR(64) REFERENCES valuations(id) ON DELETE CASCADE NOT NULL,
  stage valuation_stage NOT NULL,
  actor_username VARCHAR(64) NOT NULL,
  actor_role VARCHAR(64) NOT NULL,
  decision approval_decision DEFAULT 'APPROVED' NOT NULL,
  amount_certified NUMERIC(18, 2),
  comments TEXT,
  timestamp TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 12. Valuation Photos
CREATE TABLE IF NOT EXISTS valuation_photos (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  valuation_id VARCHAR(64) REFERENCES valuations(id) ON DELETE CASCADE NOT NULL,
  url TEXT NOT NULL,
  caption TEXT,
  is_ai_generated BOOLEAN DEFAULT FALSE NOT NULL,
  ai_confidence NUMERIC(5, 2),
  analysis_details TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 13. Documents Table
CREATE TABLE IF NOT EXISTS documents (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  contractor_id VARCHAR(64) REFERENCES contractors(id) ON DELETE CASCADE,
  project_id VARCHAR(64) REFERENCES projects(id) ON DELETE SET NULL,
  type document_type DEFAULT 'OTHER' NOT NULL,
  title VARCHAR(255) NOT NULL,
  file_url TEXT NOT NULL,
  file_size INTEGER,
  mime_type VARCHAR(128),
  uploaded_by VARCHAR(255) NOT NULL,
  uploaded_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 14. Contractor Scorecards
CREATE TABLE IF NOT EXISTS contractor_scorecards (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  contractor_id VARCHAR(64) REFERENCES contractors(id) ON DELETE CASCADE NOT NULL,
  contractor_name VARCHAR(255) NOT NULL,
  project_name VARCHAR(255) NOT NULL,
  quality INTEGER DEFAULT 3 NOT NULL CHECK (quality BETWEEN 1 AND 5),
  timeliness INTEGER DEFAULT 3 NOT NULL CHECK (timeliness BETWEEN 1 AND 5),
  safety_compliance INTEGER DEFAULT 3 NOT NULL CHECK (safety_compliance BETWEEN 1 AND 5),
  documentation_quality INTEGER DEFAULT 3 NOT NULL CHECK (documentation_quality BETWEEN 1 AND 5),
  responsiveness INTEGER DEFAULT 3 NOT NULL CHECK (responsiveness BETWEEN 1 AND 5),
  defects_management INTEGER DEFAULT 3 NOT NULL CHECK (defects_management BETWEEN 1 AND 5),
  variation_management INTEGER DEFAULT 3 NOT NULL CHECK (variation_management BETWEEN 1 AND 5),
  overall_rating NUMERIC(3, 2) DEFAULT 3.0 NOT NULL,
  feedback TEXT,
  reviewed_by_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  reviewer_name VARCHAR(255) NOT NULL,
  date_created TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 15. Risk Alerts
CREATE TABLE IF NOT EXISTS risk_alerts (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  project_id VARCHAR(64) REFERENCES projects(id) ON DELETE SET NULL,
  project_name VARCHAR(255) NOT NULL,
  contractor_name VARCHAR(255),
  state VARCHAR(128),
  title VARCHAR(255) NOT NULL,
  details TEXT NOT NULL,
  severity risk_severity DEFAULT 'MEDIUM' NOT NULL,
  category risk_category DEFAULT 'TIMELINE' NOT NULL,
  resolved BOOLEAN DEFAULT FALSE NOT NULL,
  logs JSONB DEFAULT '[]'::jsonb,
  action_taken JSONB,
  date_created TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  resolved_at TIMESTAMPTZ
);

-- 16. Audit Log (Enterprise Immutable Audit Trail)
CREATE TABLE IF NOT EXISTS audit_logs (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  actor_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  actor_username VARCHAR(64) NOT NULL,
  actor_role VARCHAR(64) NOT NULL,
  action VARCHAR(128) NOT NULL,
  entity_name VARCHAR(128) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  before_state JSONB,
  after_state JSONB,
  ip_address VARCHAR(64),
  user_agent TEXT,
  timestamp TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 17. Indexes for Query Performance & Referentials
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_contractors_status ON contractors(status);
CREATE INDEX IF NOT EXISTS idx_estates_state ON estates(state);
CREATE INDEX IF NOT EXISTS idx_projects_state_status ON projects(state, status);
CREATE INDEX IF NOT EXISTS idx_projects_contractor ON projects(contractor_id);
CREATE INDEX IF NOT EXISTS idx_milestones_project ON project_milestones(project_id);
CREATE INDEX IF NOT EXISTS idx_valuations_project_stage ON valuations(project_id, current_stage);
CREATE INDEX IF NOT EXISTS idx_approval_steps_val ON valuation_approval_steps(valuation_id);
CREATE INDEX IF NOT EXISTS idx_risk_alerts_project_resolved ON risk_alerts(project_id, resolved);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_name, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_username);

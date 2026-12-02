-- Migration V5: Custom Roles, SMTP Configs, Messaging, Ticketing, AI Bot Customization

-- 1. Custom Roles Table for Dynamic RBAC
CREATE TABLE IF NOT EXISTS custom_roles (
  id VARCHAR(100) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  data_scope VARCHAR(50) DEFAULT 'ALL',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Seed core roles into custom_roles if not exists
INSERT INTO custom_roles (id, name, description, permissions, data_scope)
VALUES
  ('SUPERADMIN', 'Superadministrator', 'Full sovereign system governance, security, and administrative oversight', '["*"]'::jsonb, 'ALL'),
  ('MD', 'Managing Director & CEO', 'Executive portfolio approvals, nationwide oversight, and executive reports', '["projects:read", "valuations:approve", "reports:read", "chat:access", "alerts:read", "messages:access"]'::jsonb, 'ALL'),
  ('PM', 'Project Manager', 'Operational milestone approvals, schedule tracking, contractor reviews, and ticket handling', '["projects:read", "projects:write", "valuations:approve", "submissions:review", "tickets:resolve", "chat:access", "messages:access"]'::jsonb, 'ALL'),
  ('QS', 'Quantity Surveyor', 'Financial BOQ claims, valuation certifications, and expenditure metrics', '["projects:read", "valuations:certify", "valuations:read", "chat:access", "messages:access"]'::jsonb, 'ALL'),
  ('RE', 'Resident Engineer', 'Site inspections, defect logging, and physical milestone verification', '["projects:read", "valuations:verify", "alerts:write", "submissions:read", "chat:access", "messages:access"]'::jsonb, 'ALL'),
  ('FD', 'Finance Director', 'Payment disbursement ledger, RTGS approvals, and financial governance', '["valuations:pay", "payments:manage", "chat:access", "messages:access"]'::jsonb, 'ALL'),
  ('CONTRACTOR', 'Contractor Partner', 'Awarded schemes execution, site submission filing, and support tickets', '["projects:read", "submissions:write", "valuations:submit", "tickets:write", "messages:access"]'::jsonb, 'ASSIGNED_ONLY')
ON CONFLICT (id) DO NOTHING;

-- 2. SMTP Configurations Table with AES-256-GCM encryption
CREATE TABLE IF NOT EXISTS smtp_configs (
  id VARCHAR(50) PRIMARY KEY DEFAULT 'primary',
  host VARCHAR(255) NOT NULL DEFAULT 'smtp.gmail.com',
  port INTEGER NOT NULL DEFAULT 587,
  secure BOOLEAN NOT NULL DEFAULT false,
  sender_email VARCHAR(255) NOT NULL DEFAULT 'notifications@fha.gov.ng',
  sender_name VARCHAR(255) NOT NULL DEFAULT 'Federal Housing Authority',
  username VARCHAR(255) NOT NULL DEFAULT 'notifications@fha.gov.ng',
  encrypted_password TEXT NOT NULL DEFAULT '',
  iv VARCHAR(64) NOT NULL DEFAULT '',
  auth_tag VARCHAR(64) NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Seed default primary SMTP row if none exists
INSERT INTO smtp_configs (id, host, port, secure, sender_email, sender_name, username, encrypted_password, iv, auth_tag, is_active)
VALUES ('primary', 'smtp.gmail.com', 587, false, 'notifications@fha.gov.ng', 'Federal Housing Authority', 'notifications@fha.gov.ng', '', '', '', true)
ON CONFLICT (id) DO NOTHING;

-- 3. AI Bot Customization in branding_configs
ALTER TABLE branding_configs ADD COLUMN IF NOT EXISTS ai_bot_name VARCHAR(100) DEFAULT 'YOMI';
ALTER TABLE branding_configs ADD COLUMN IF NOT EXISTS ai_bot_icon_url TEXT;

-- 4. Private Messaging Table
CREATE TABLE IF NOT EXISTS private_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  project_id VARCHAR(100),
  read_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_messages_pair ON private_messages(sender_id, recipient_id);

-- 5. Contractor Ticketing Table
CREATE TABLE IF NOT EXISTS contractor_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number VARCHAR(50) UNIQUE NOT NULL,
  contractor_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id VARCHAR(100),
  category VARCHAR(50) NOT NULL,
  priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
  subject VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  routed_to_role VARCHAR(50) NOT NULL DEFAULT 'PM',
  status VARCHAR(50) NOT NULL DEFAULT 'OPEN',
  resolution_notes TEXT,
  resolved_by VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tickets_contractor ON contractor_tickets(contractor_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON contractor_tickets(status);

import pg from 'pg';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { encryptSecret } from '../src/utils/crypto.js';

dotenv.config();

const connectionString = process.env.DATABASE_URL || 'postgresql://fha_app_user:fha_app_password_2026@localhost:5432/fha_db';
const pool = new pg.Pool({ connectionString });

async function seed() {
  console.log("🌱 Executing PostgreSQL Enterprise Seed Runner V2 (with Superadmin & Extended Modules)...");
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Password Hashing (Bcrypt cost factor 12)
    const saltRounds = 12;
    const defaultPasswordHash = await bcrypt.hash("password@123", saltRounds);

    // 2. Contractors
    console.log("Seeding contractors...");
    await client.query(`
      INSERT INTO contractors (
        id, company_name, email, phone, address, registration_no, tax_id,
        status, contract_amount, duration_months, bank_name, account_number,
        insurance_expiry, performance_bond_expiry, assigned_projects_count, rating
      ) VALUES 
      (
        'c-1', 'ABC Construction Ltd', 'contact@abcconstruction.ng', '+234 803 111 2222',
        '12 Yakubu Gowon Way, Kaduna', 'RC-847291', 'TIN-9938271',
        'APPROVED', 750000000.00, 12, 'Access Bank', '0012345678',
        '2027-01-14', '2026-12-31', 1, 4.8
      ),
      (
        'c-2', 'Dantata & Sawoe', 'projects@dantata-sawoe.com', '+234 805 333 4444',
        '7 Alfred Rewane Road, Ikoyi, Lagos', 'RC-003849', 'TIN-4482910',
        'APPROVED', 1800000000.00, 18, 'Zenith Bank', '1012345678',
        '2027-04-30', '2027-06-30', 1, 4.9
      ),
      (
        'c-3', 'Cappa & D''Alberto PLC', 'info@cappadalberto.com', '+234 812 555 6666',
        '72 Campbell Street, Lagos Island', 'RC-000142', 'TIN-1122334',
        'APPROVED', 1250000000.00, 14, 'First Bank', '2012345678',
        '2026-11-30', '2026-10-15', 1, 4.6
      )
      ON CONFLICT (registration_no) DO UPDATE SET
        company_name = EXCLUDED.company_name,
        email = EXCLUDED.email;
    `);

    // 3. System Users with 7 Distinct Roles (Including Superadmin)
    console.log("Seeding 7 distinct enterprise roles...");
    const users = [
      { username: "SUPERADMIN", name: "FHA Principal Superadministrator", email: "superadmin@fha.gov.ng", role: "SUPERADMIN", contractorId: null, category: "SYSTEM_GOVERNANCE", phone: "+234 800 000 0001" },
      { username: "MD", name: "Hon. Oyetunde Oladimeji Ojo (MD)", email: "O.Ojo@fha.gov.ng", role: "MD", contractorId: null, category: "EXECUTIVE_BOARD", phone: "+234 802 111 0001" },
      { username: "PM", name: "Ahmed Abdul (PM)", email: "a.abdul@fha.gov.ng", role: "PM", contractorId: null, category: "PROJECT_DELIVERY", phone: "+234 803 222 0002" },
      { username: "QS", name: "Surv. Chukwuemeka Okafor (QS)", email: "c.okafor@fha.gov.ng", role: "QS", contractorId: null, category: "COST_MEASUREMENT", phone: "+234 804 333 0003" },
      { username: "RE", name: "Adebisi Olamide (RE)", email: "a.olamide@fha.gov.ng", role: "RE", contractorId: null, category: "FIELD_ENGINEERING", phone: "+234 805 444 0004" },
      { username: "FD", name: "Mr. Aliyu Ibrahim (Finance Dir)", email: "aliyu.ibrahim@fha.gov.ng", role: "FD", contractorId: null, category: "TREASURY_FINANCE", phone: "+234 806 555 0005" },
      { username: "CT", name: "Mrs. Ngozi Ezenwa (Treasury Head)", email: "ngozi.ezenwa@fha.gov.ng", role: "CT", contractorId: null, category: "TREASURY_FINANCE", phone: "+234 807 666 0006" },
      { username: "CONTRACTOR", name: "ABC Contractor Representative", email: "contact@abcconstruction.ng", role: "CONTRACTOR", contractorId: "c-1", category: "VENDOR_REPRESENTATIVE", phone: "+234 803 111 2222" },
      { username: "ADMIN", name: "FHA Operations Admin", email: "admin@fha.gov.ng", role: "ADMIN", contractorId: null, category: "OPERATIONS", phone: "+234 809 888 0008" }
    ];

    for (const u of users) {
      await client.query(`
        INSERT INTO users (
          username, name, email, role, password_hash, contractor_id,
          type_category, status, kyc_status, phone, updated_at
        ) VALUES ($1, $2, $3, $4::user_role, $5, $6, $7, 'ACTIVE', 'APPROVED', $8, NOW())
        ON CONFLICT (username) DO UPDATE SET
          name = EXCLUDED.name,
          email = EXCLUDED.email,
          role = EXCLUDED.role,
          password_hash = EXCLUDED.password_hash,
          contractor_id = EXCLUDED.contractor_id,
          type_category = EXCLUDED.type_category,
          phone = EXCLUDED.phone;
      `, [u.username, u.name, u.email, u.role, defaultPasswordHash, u.contractorId, u.category, u.phone]);
    }

    // 4. Runtime Branding Config
    console.log("Seeding branding config...");
    await client.query(`
      INSERT INTO branding_configs (
        id, platform_name, logo_url, favicon_url, header_text, footer_text,
        primary_theme_color, accent_theme_color, dashboard_themes, updated_by
      ) VALUES (
        'default-branding',
        'FHA Project Delivery & Executive Monitoring Platform',
        '/favicon.svg',
        '/favicon.svg',
        'Federal Housing Authority (FHA) • Nationwide Project Command',
        '© 2026 Federal Housing Authority of Nigeria. Enterprise Monitoring Platform.',
        '#047857',
        '#059669',
        '{"MD": "#047857", "PM": "#0284c7", "QS": "#b45309", "RE": "#7c3aed", "FD": "#0f766e", "CONTRACTOR": "#4338ca", "SUPERADMIN": "#be123c"}'::jsonb,
        'SUPERADMIN'
      )
      ON CONFLICT (id) DO UPDATE SET
        platform_name = EXCLUDED.platform_name,
        header_text = EXCLUDED.header_text,
        dashboard_themes = EXCLUDED.dashboard_themes;
    `);

    // 5. Housing Services Catalog
    console.log("Seeding housing services...");
    const services = [
      { name: "Building Plan & Structural Vetting", code: "SRV-BPV-01", category: "ENGINEERING", description: "Comprehensive structural engineering review and architectural drawing approval for mass housing developments.", fee: 250000.00, days: 7 },
      { name: "Milestone Valuation Inspection", code: "SRV-MVI-02", category: "INSPECTION", description: "On-site physical proof-of-work inspection and quantity surveyor stage measurement certification.", fee: 150000.00, days: 3 },
      { name: "Title Deed Regularization & Cadastral Mapping", code: "SRV-TDR-03", category: "LEGAL_ESTATE", description: "Cadastral survey verification, deed of assignment execution, and national land registry synchronization.", fee: 500000.00, days: 14 },
      { name: "Contractor Prequalification & CAC Audit", code: "SRV-CPC-04", category: "COMPLIANCE", description: "Due diligence vetting of corporate registration, TIN compliance, and insurance performance guarantees.", fee: 100000.00, days: 5 }
    ];

    for (const s of services) {
      await client.query(`
        INSERT INTO services (name, code, category, description, fee, turnaround_days, status)
        VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE')
        ON CONFLICT (code) DO UPDATE SET
          name = EXCLUDED.name,
          fee = EXCLUDED.fee,
          turnaround_days = EXCLUDED.turnaround_days;
      `, [s.name, s.code, s.category, s.description, s.fee, s.days]);
    }

    // 6. Estates & Projects
    console.log("Seeding estates and projects...");
    await client.query(`
      INSERT INTO estates (id, name, state, city, latitude, longitude, description)
      VALUES 
      ('est-1', 'Millennium City Estate', 'Kaduna', 'Kaduna South', 10.5105, 7.4165, 'Modern mass housing community in Millennium City layout.'),
      ('est-2', 'Ibeju-Lekki Coastal Scheme', 'Lagos', 'Ibeju Lekki', 6.4698, 3.8644, 'Executive waterfront residential development.'),
      ('est-3', 'Lugbe Phase 2 Expansion', 'Abuja', 'Lugbe District', 8.9734, 7.3789, 'High-density suburban housing development in the FCT.')
      ON CONFLICT (name) DO UPDATE SET state = EXCLUDED.state;
    `);

    await client.query(`
      INSERT INTO projects (
        id, estate_id, estate_name, state, house_type, contractor_id, contractor_name,
        project_manager, stages, progress, status, assignment_status, start_date,
        target_completion_date, budget, spent, timeline_exceeded_days, house_count,
        typologies, last_updated
      ) VALUES 
      (
        'p-1', 'est-1', 'Millennium City Estate', 'Kaduna', '3-Bedroom Terrace',
        'c-1', 'ABC Construction Ltd', 'Ahmed Abdul (PM)',
        '{"Site clearing": true, "Setting out": true, "Excavation": true, "Foundation": true, "Ground beam": true, "Block work": true, "Lintel": true, "Roofing": true, "Electrical": false, "Plumbing": false, "Finishes": false, "External works": false, "Completed": false}'::jsonb,
        65.0, 'ON_SCHEDULE', 'ACCEPTED', '2026-01-10', '2026-10-30',
        450000000.00, 285000000.00, 0, 30,
        '[{"type": "3-Bedroom Terrace (Corner Piece)", "count": 10}, {"type": "3-Bedroom Terrace (Intermediate)", "count": 20}]'::jsonb,
        NOW()
      ),
      (
        'p-2', 'est-2', 'Ibeju-Lekki Coastal Scheme', 'Lagos', '4-Bedroom Semi-Detached Duplex',
        'c-2', 'Dantata & Sawoe', 'Ahmed Abdul (PM)',
        '{"Site clearing": true, "Setting out": true, "Excavation": true, "Foundation": true, "Ground beam": true, "Block work": true, "Lintel": false, "Roofing": false, "Electrical": false, "Plumbing": false, "Finishes": false, "External works": false, "Completed": false}'::jsonb,
        42.0, 'NEEDS_ATTENTION', 'ACCEPTED', '2025-11-01', '2026-12-15',
        850000000.00, 390000000.00, 14, 20,
        '[{"type": "4-Bedroom Semi-Detached Duplex", "count": 20}]'::jsonb,
        NOW()
      ),
      (
        'p-3', 'est-3', 'Lugbe Phase 2 Expansion', 'Abuja', '2-Bedroom Block of Flats',
        'c-3', 'Cappa & D''Alberto PLC', 'Ahmed Abdul (PM)',
        '{"Site clearing": true, "Setting out": true, "Excavation": true, "Foundation": true, "Ground beam": true, "Block work": true, "Lintel": true, "Roofing": true, "Electrical": true, "Plumbing": true, "Finishes": true, "External works": false, "Completed": false}'::jsonb,
        88.0, 'ON_SCHEDULE', 'ACCEPTED', '2025-08-15', '2026-06-30',
        620000000.00, 545000000.00, 0, 48,
        '[{"type": "2-Bedroom Flat (Standard)", "count": 48}]'::jsonb,
        NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        stages = EXCLUDED.stages,
        progress = EXCLUDED.progress,
        spent = EXCLUDED.spent;
    `);

    // 7. Submissions Queue
    console.log("Seeding submissions queue...");
    await client.query(`
      INSERT INTO submissions (
        id, author_name, author_role, project_id, title, category, description, status, reviewer_name, reviewer_feedback
      ) VALUES
      (
        'sub-1', 'Adebisi Olamide (RE)', 'RE', 'p-1',
        'Substructure Concrete Core Compressive Strength Test Results',
        'STRUCTURAL_TEST',
        'Laboratory test batch 4B compressive cylinder crushed at 28 days reached 28.4 N/mm2. Structural specification fully met.',
        'APPROVED', 'Ahmed Abdul (PM)', 'Test results certified. Approved to advance lintel and roofing truss placement.'
      ),
      (
        'sub-2', 'ABC Contractor Representative', 'CONTRACTOR', 'p-1',
        'Interim Valuation Claim #02 (Roofing & Blockwork)',
        'VALUATION_CLAIM',
        'Detailed claim breakdown for completed sector roofing, including certified subcontractor invoices and delivery dockets.',
        'IN_REVIEW', 'Surv. Chukwuemeka Okafor (QS)', 'Under quantity survey measurement audit.'
      ),
      (
        'sub-3', 'Surv. Chukwuemeka Okafor (QS)', 'QS', 'p-2',
        'Site Foundation Grid 4B Dewatering Variation Order Assessment',
        'VARIATION_ORDER',
        'Financial analysis of supplementary pump machinery hire and coastal sheet-pile reinforcement requested by contractor.',
        'PENDING', NULL, NULL
      )
      ON CONFLICT (id) DO NOTHING;
    `);

    // 8. Payment Ledger & Gateway Transactions
    console.log("Seeding payment ledger...");
    await client.query(`
      INSERT INTO payments (
        id, reference, provider, amount, currency, status, purpose, payer_name, contractor_id, metadata
      ) VALUES
      (
        'pay-1', 'PAY-FHA-2026-9001', 'PAYSTACK', 42500000.00, 'NGN', 'SUCCESSFUL',
        'Interim Valuation Milestone Payout - Millennium City Sector B',
        'Federal Housing Authority Treasury', 'c-1',
        '{"channel": "card_or_direct_bank", "bank": "Access Bank", "account": "0012345678"}'::jsonb
      ),
      (
        'pay-2', 'PAY-FHA-2026-9002', 'FLUTTERWAVE', 250000.00, 'NGN', 'SUCCESSFUL',
        'Building Plan & Structural Vetting Service Fee',
        'Dantata & Sawoe Procurement', 'c-2',
        '{"serviceCode": "SRV-BPV-01", "gatewayRef": "FLW-TX-8839210"}'::jsonb
      ),
      (
        'pay-3', 'PAY-FHA-2026-9003', 'PAYSTACK', 150000.00, 'NGN', 'RETRYING',
        'Cadastral Survey Synchronization Fee',
        'Prime Property Dev Corp', NULL,
        '{"error": "Network timeout on gateway switch", "retryCount": 1}'::jsonb
      )
      ON CONFLICT (reference) DO NOTHING;
    `);

    // 9. AES-256-GCM Encrypted API Credentials
    console.log("Seeding encrypted API credentials...");
    const paystackEncrypted = encryptSecret("sk_test_paystack_fha_live_sandbox_key_9938217");
    const flutterwaveEncrypted = encryptSecret("FLWSECK_TEST-fha_flutterwave_secret_sandbox_882910");
    const geminiEncrypted = encryptSecret("AIzaSyD-FHA_Gemini_Production_Key_Secure_2026");

    const creds = [
      { service: "Paystack Payment Gateway", type: "SECRET_KEY", payload: paystackEncrypted },
      { service: "Flutterwave Payment Engine", type: "SECRET_KEY", payload: flutterwaveEncrypted },
      { service: "Google Gemini 2.0 AI Vision", type: "API_KEY", payload: geminiEncrypted }
    ];

    for (const c of creds) {
      await client.query(`
        INSERT INTO api_credentials (
          service_name, key_type, masked_value, encrypted_value, iv, auth_tag, updated_by
        ) VALUES ($1, $2, $3, $4, $5, $6, 'SUPERADMIN')
        ON CONFLICT (service_name) DO UPDATE SET
          masked_value = EXCLUDED.masked_value,
          encrypted_value = EXCLUDED.encrypted_value,
          iv = EXCLUDED.iv,
          auth_tag = EXCLUDED.auth_tag,
          last_rotated_at = NOW();
      `, [c.service, c.type, c.payload.maskedValue, c.payload.encryptedValue, c.payload.iv, c.payload.authTag]);
    }

    // 10. Audit Log Initial Entry
    await client.query(`
      INSERT INTO audit_logs (
        id, actor_username, actor_role, action, entity_name, entity_id,
        after_state, ip_address, user_agent, timestamp
      ) VALUES
      (
        'audit-v2-1', 'SUPERADMIN', 'SUPERADMIN', 'SYSTEM_INITIALIZATION_V2',
        'System', 'v2-migration',
        '{"status": "initialized", "version": "2026.03.V2.Superadmin"}'::jsonb,
        '127.0.0.1', 'Seed Runner V2', NOW()
      )
      ON CONFLICT (id) DO NOTHING;
    `);

    await client.query('COMMIT');
    console.log("✅ PostgreSQL Database Seeding V2 Completed Successfully.");
  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Seeding failed, transaction rolled back:", error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();

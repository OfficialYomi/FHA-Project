import { Client } from 'pg';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'fha-enterprise-jwt-secret-key-change-in-production-2026-very-secure';
const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://fha_app_user:fha_app_password_2026@localhost:5432/fha_db';
const BASE_URL = 'http://localhost:3001';

async function runTestSuite() {
  console.log('================================================================');
  console.log('🚀 RUNNING COMPREHENSIVE FHA V5 END-TO-END VERIFICATION SUITE');
  console.log('================================================================\n');

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition: boolean, testName: string, extraInfo = '') {
    totalTests++;
    if (condition) {
      passedTests++;
      console.log(`  ✅ [PASS] ${testName}`);
    } else {
      console.error(`  ❌ [FAIL] ${testName} - ${extraInfo}`);
      throw new Error(`Test failed: ${testName} - ${extraInfo}`);
    }
  }

  // 1. Database Connection & Table Schema Checks
  console.log('\n--- 1. DATABASE SCHEMA & CIPHER VERIFICATION ---');
  const db = new Client({ connectionString: DATABASE_URL });
  await db.connect();

  const tablesRes = await db.query(`
    SELECT table_name FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name IN ('custom_roles', 'smtp_configs', 'branding_configs', 'private_messages', 'contractor_tickets', 'api_credentials')
  `);
  const foundTables = tablesRes.rows.map(r => r.table_name);
  assert(foundTables.includes('custom_roles'), 'custom_roles table exists');
  assert(foundTables.includes('smtp_configs'), 'smtp_configs table exists');
  assert(foundTables.includes('private_messages'), 'private_messages table exists');
  assert(foundTables.includes('contractor_tickets'), 'contractor_tickets table exists');
  assert(foundTables.includes('api_credentials'), 'api_credentials vault table exists');

  // Verify encryption columns in smtp_configs
  const smtpCols = await db.query(`
    SELECT column_name FROM information_schema.columns 
    WHERE table_name = 'smtp_configs' AND column_name IN ('encrypted_password', 'iv', 'auth_tag')
  `);
  assert(smtpCols.rows.length === 3, 'smtp_configs has AES-256-GCM columns (encrypted_password, iv, auth_tag)');

  // Verify encryption columns in api_credentials
  const credCols = await db.query(`
    SELECT column_name FROM information_schema.columns 
    WHERE table_name = 'api_credentials' AND column_name IN ('encrypted_value', 'iv', 'auth_tag')
  `);
  assert(credCols.rows.length === 3, 'api_credentials has AES-256-GCM columns (encrypted_value, iv, auth_tag)');

  // 2. Generate Real Tokens for Roles
  console.log('\n--- 2. AUTHENTICATION & ACCESS CONTROL TOKENS ---');
  const usersRes = await db.query(`SELECT id, username, role, name, email FROM users`);
  const superadminUser = usersRes.rows.find(u => u.role === 'SUPERADMIN') || { id: 'u-superadmin-1', username: 'superadmin', role: 'SUPERADMIN', name: 'Super Admin', email: 'admin@fha.gov.ng' };
  const pmUser = usersRes.rows.find(u => u.role === 'PM') || { id: 'u-pm-1', username: 'pm_director', role: 'PM', name: 'Engr. Bello', email: 'pm@fha.gov.ng' };
  const contractorUser = usersRes.rows.find(u => u.role === 'CONTRACTOR') || { id: 'u-contractor-1', username: 'contractor_nze', role: 'CONTRACTOR', name: 'Nze & Sons Ltd', email: 'nze@contractor.ng' };

  const superadminToken = jwt.sign({ id: superadminUser.id, username: superadminUser.username, role: 'SUPERADMIN', name: superadminUser.name, email: superadminUser.email }, JWT_SECRET, { expiresIn: '1h' });
  const pmToken = jwt.sign({ id: pmUser.id, username: pmUser.username, role: 'PM', name: pmUser.name, email: pmUser.email }, JWT_SECRET, { expiresIn: '1h' });
  const contractorToken = jwt.sign({ id: contractorUser.id, username: contractorUser.username, role: 'CONTRACTOR', name: contractorUser.name, email: contractorUser.email }, JWT_SECRET, { expiresIn: '1h' });

  assert(Boolean(superadminToken && pmToken && contractorToken), 'Generated verified JWT tokens for test roles');

  // 3. AI Chat: Query-Scoped & Contractor Lockout
  console.log('\n--- 3. AI CHAT QUERY-SCOPED & CONTRACTOR LOCKOUT VERIFICATION ---');
  // Contractor requesting chat -> MUST return 403 Forbidden
  const contractorChatRes = await fetch(`${BASE_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${contractorToken}` },
    body: JSON.stringify({ message: 'What is the project progress?' })
  });
  assert(contractorChatRes.status === 403, 'Contractor accounts strictly locked out of AI Chat (HTTP 403)');

  // Superadmin / Executive requesting chat
  const executiveChatRes = await fetch(`${BASE_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${superadminToken}` },
    body: JSON.stringify({ message: 'What is the physical progress of Kada Hill Estate?' })
  });
  assert(executiveChatRes.status === 200, 'Executive AI Chat returns HTTP 200');
  const chatData = await executiveChatRes.json();
  assert(typeof chatData.reply === 'string' && chatData.reply.length > 20, 'AI Chat returns substantive query-scoped briefing');
  assert(!chatData.reply.includes('LIVE DB') && !chatData.reply.includes('Live Telemetry'), 'AI Chat response contains no prohibited telemetry tags');

  // 4. Custom AI Bot Branding
  console.log('\n--- 4. CUSTOM AI BOT NAME & ICON BRANDING ---');
  const updateBrandingRes = await fetch(`${BASE_URL}/api/branding`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${superadminToken}` },
    body: JSON.stringify({
      appName: 'Federal Housing Authority of Nigeria',
      primaryColor: '#047857',
      secondaryColor: '#059669',
      logoUrl: 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png',
      darkLogoUrl: 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png',
      headerText: 'Federal Housing Authority • Executive Command',
      footerText: '© 2026 Federal Housing Authority of Nigeria.',
      aiBotName: 'YOMI ORACLE',
      aiBotIconUrl: 'https://fha.gov.ng/assets/bot-orb.png'
    })
  });
  assert(updateBrandingRes.status === 200, 'Superadmin updated branding with custom AI bot name & icon');

  const getBrandingRes = await fetch(`${BASE_URL}/api/branding`);
  const brandingData = await getBrandingRes.json();
  assert(brandingData.aiBotName === 'YOMI ORACLE', 'Branding returns configured aiBotName');
  assert(brandingData.aiBotIconUrl === 'https://fha.gov.ng/assets/bot-orb.png', 'Branding returns configured aiBotIconUrl');

  // 5. Zero-Plaintext Encrypted Credentials Vault
  console.log('\n--- 5. ZERO-PLAINTEXT ENCRYPTED VAULT VERIFICATION ---');
  const secretKeyInput = 'sk_live_test_fha_enterprise_secret_key_998877';
  const vaultRes = await fetch(`${BASE_URL}/api/credentials`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${superadminToken}` },
    body: JSON.stringify({
      serviceName: 'TEST_GATEWAY_KEY',
      keyType: 'SECRET_KEY',
      secretValue: secretKeyInput
    })
  });
  assert(vaultRes.status === 201, 'POST /api/credentials successfully vaults secret');
  const vaultData = await vaultRes.json();
  assert(!vaultData.maskedSecret.includes(secretKeyInput), 'Vault response does NOT expose plaintext secret');

  // Verify in PostgreSQL that the plaintext is NOT stored in DB
  const rawDbCred = await db.query(`SELECT service_name, encrypted_value, iv, auth_tag, masked_value FROM api_credentials WHERE service_name = 'TEST_GATEWAY_KEY'`);
  assert(rawDbCred.rows.length === 1, 'Database row created in api_credentials');
  assert(!rawDbCred.rows[0].encrypted_value.includes(secretKeyInput), 'Database stores AES-256-GCM ciphertext, NOT plaintext');
  assert(rawDbCred.rows[0].iv && rawDbCred.rows[0].auth_tag, 'Database has cryptographic IV and Auth Tag stored');

  // 6. SMTP Configuration & Live Handshake
  console.log('\n--- 6. SMTP NOTIFICATIONS & CONFIGURATION VERIFICATION ---');
  const smtpSaveRes = await fetch(`${BASE_URL}/api/admin/smtp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${superadminToken}` },
    body: JSON.stringify({
      host: 'smtp.fha.gov.ng',
      port: 587,
      secure: false,
      senderName: 'FHA Project Platform',
      senderEmail: 'relay@fha.gov.ng',
      username: 'relay_fha_user',
      password: 'SuperSecretSmtpPassword2026!'
    })
  });
  assert(smtpSaveRes.status === 200, 'POST /api/admin/smtp saves SMTP configuration');

  // Verify SMTP in PostgreSQL is encrypted
  const rawDbSmtp = await db.query(`SELECT id, host, username, encrypted_password, iv, auth_tag FROM smtp_configs WHERE id = 'primary'`);
  assert(rawDbSmtp.rows.length === 1, 'smtp_configs record exists');
  assert(!rawDbSmtp.rows[0].encrypted_password.includes('SuperSecretSmtpPassword2026!'), 'SMTP password is encrypted with AES-256-GCM in DB');

  const smtpGetRes = await fetch(`${BASE_URL}/api/admin/smtp`, {
    headers: { 'Authorization': `Bearer ${superadminToken}` }
  });
  const smtpGetData = await smtpGetRes.json();
  assert(smtpGetData.host === 'smtp.fha.gov.ng', 'GET /api/admin/smtp returns host');
  assert(smtpGetData.hasPassword === true, 'GET /api/admin/smtp reports hasPassword: true without exposing plaintext');

  // 7. Dynamic RBAC & Custom Roles
  console.log('\n--- 7. DYNAMIC RBAC & CUSTOM ROLES VERIFICATION ---');
  const createRoleRes = await fetch(`${BASE_URL}/api/admin/roles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${superadminToken}` },
    body: JSON.stringify({
      roleName: 'ZONAL_AUDITOR',
      displayName: 'Zonal Compliance Auditor',
      description: 'Reviews project accounts and inspections in designated zones',
      permissions: ['projects:view', 'submissions:view', 'reports:view', 'messages:send']
    })
  });
  assert(createRoleRes.status === 201, 'POST /api/admin/roles creates custom role');
  const newRoleData = await createRoleRes.json();
  assert(newRoleData.roleName === 'ZONAL_AUDITOR', 'New role code matches');
  assert(newRoleData.isSystem === false, 'New role is marked isSystem: false');

  // Attempting to delete a built-in role -> MUST fail
  const mdRole = (await (await fetch(`${BASE_URL}/api/admin/roles`, { headers: { 'Authorization': `Bearer ${superadminToken}` } })).json()).find((r: any) => r.roleName === 'MD');
  const deleteSystemRoleRes = await fetch(`${BASE_URL}/api/admin/roles/${mdRole.id}`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${superadminToken}` }
  });
  assert(deleteSystemRoleRes.status === 400, 'Deleting built-in system role is blocked (HTTP 400)');

  // Deleting custom role -> MUST succeed
  const deleteCustomRoleRes = await fetch(`${BASE_URL}/api/admin/roles/${newRoleData.id}`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${superadminToken}` }
  });
  assert(deleteCustomRoleRes.status === 200, 'Deleting custom role succeeds');

  // 8. Private Messaging
  console.log('\n--- 8. PEER-TO-PEER PRIVATE MESSAGING VERIFICATION ---');
  const contactsRes = await fetch(`${BASE_URL}/api/messages/contacts`, {
    headers: { 'Authorization': `Bearer ${superadminToken}` }
  });
  assert(contactsRes.status === 200, 'GET /api/messages/contacts returns contacts');
  const contacts = await contactsRes.json();
  assert(Array.isArray(contacts) && contacts.length > 0, 'Contacts roster populated');

  // Send message from Superadmin to PM
  const sendMsgRes = await fetch(`${BASE_URL}/api/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${superadminToken}` },
    body: JSON.stringify({
      recipientId: pmUser.id,
      content: 'Please verify the foundation inspection log for Kada Hill Estate.'
    })
  });
  assert(sendMsgRes.status === 200, 'POST /api/messages sends private message');
  const sentMsg = await sendMsgRes.json();
  assert(sentMsg.recipientId === pmUser.id, 'Message recipient matches');

  // Fetch conversation thread
  const threadRes = await fetch(`${BASE_URL}/api/messages/${pmUser.id}`, {
    headers: { 'Authorization': `Bearer ${superadminToken}` }
  });
  assert(threadRes.status === 200, 'GET /api/messages/:contactId returns conversation thread');
  const thread = await threadRes.json();
  assert(thread.some((m: any) => m.content.includes('Kada Hill Estate')), 'Conversation thread contains sent message');

  // 9. Contractor Support Ticketing Desk
  console.log('\n--- 9. CONTRACTOR SUPPORT TICKETS VERIFICATION ---');
  // Contractor files a ticket
  const fileTicketRes = await fetch(`${BASE_URL}/api/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${contractorToken}` },
    body: JSON.stringify({
      subject: 'Request for Site Boundary Survey Adjustment',
      category: 'VARIATION',
      priority: 'HIGH',
      description: 'Kaduna site sector B requires boundary verification before trenching.',
      routedToRole: 'PM'
    })
  });
  assert(fileTicketRes.status === 201, 'Contractor creates support ticket (HTTP 201)');
  const ticket = await fileTicketRes.json();
  assert(Boolean(ticket.ticketNumber && ticket.ticketNumber.startsWith('TCK-')), 'Ticket has generated ticket number (TCK-...)');

  // PM / Superadmin inspects and resolves ticket
  const resolveTicketRes = await fetch(`${BASE_URL}/api/tickets/${ticket.id}/resolve`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${superadminToken}` },
    body: JSON.stringify({
      status: 'RESOLVED',
      notes: 'Zonal surveyor dispatched to site; boundary markers re-aligned and certified.'
    })
  });
  assert(resolveTicketRes.status === 200, 'Superadmin/PM resolves support ticket (HTTP 200)');
  const resolvedTicket = await resolveTicketRes.json();
  assert(resolvedTicket.status === 'RESOLVED', 'Ticket status updated to RESOLVED');
  assert(resolvedTicket.resolutionNotes.includes('Zonal surveyor dispatched'), 'Ticket resolution notes recorded');

  // 10. Dedicated Submissions Queue
  console.log('\n--- 10. SUBMISSIONS QUEUE ENDPOINT VERIFICATION ---');
  const submissionsRes = await fetch(`${BASE_URL}/api/submissions`, {
    headers: { 'Authorization': `Bearer ${superadminToken}` }
  });
  assert(submissionsRes.status === 200, 'GET /api/submissions returns HTTP 200');
  const submissions = await submissionsRes.json();
  assert(Array.isArray(submissions), 'Submissions returned as list');

  await db.end();

  console.log('\n================================================================');
  console.log(`🎉 ALL ${passedTests}/${totalTests} WORKFLOW VERIFICATION TESTS PASSED SUCCESSFULLY!`);
  console.log('================================================================');
}

runTestSuite().catch(err => {
  console.error('\n❌ Verification Suite Failed:', err);
  process.exit(1);
});

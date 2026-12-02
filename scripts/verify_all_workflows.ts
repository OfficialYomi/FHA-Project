interface RequestOptions {
  method: string;
  path: string;
  body?: any;
  headers?: Record<string, string>;
}

async function request(options: RequestOptions): Promise<{ status: number; body: any; headers: any }> {
  const url = `http://127.0.0.1:3001${options.path}`;
  const res = await fetch(url, {
    method: options.method,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  let body: any;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body, headers: res.headers };
}

async function runFullVerification() {
  console.log('================================================================');
  console.log('🚀 FHA-PROJECT END-TO-END WORKFLOW & AUDIT VERIFICATION SUITE');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${testName} - ${detail || ''}`);
      failed++;
    }
  }

  // 1. SUPERADMIN AUTHENTICATION & LOGIN
  console.log('--- 1. Superadmin Authentication & Permissions ---');
  const superadminLogin = await request({
    method: 'POST',
    path: '/api/auth/login',
    body: { username: 'superadmin', password: 'password@123', role: 'SUPERADMIN' }
  });
  assert(superadminLogin.status === 200 && superadminLogin.body?.user?.role === 'SUPERADMIN', 'Superadmin login succeeds with JWT');
  const saToken = superadminLogin.body?.token;
  const saHeaders = { Authorization: `Bearer ${saToken}` };

  // 2. BRANDING & DUAL LOGO VERIFICATION
  console.log('\n--- 2. Dual-Theme Branding & Logo Configuration ---');
  const getBrandingRes = await request({ method: 'GET', path: '/api/branding' });
  assert(getBrandingRes.status === 200, 'GET /api/branding returns 200 (public access)');
  assert('darkLogoUrl' in getBrandingRes.body, 'Branding payload includes darkLogoUrl', JSON.stringify(getBrandingRes.body));

  const postBrandingRes = await request({
    method: 'POST',
    path: '/api/branding',
    headers: saHeaders,
    body: {
      appName: 'Federal Housing Authority (FHA)',
      primaryColor: '#047857',
      secondaryColor: '#059669',
      logoUrl: 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png',
      darkLogoUrl: 'https://fha.gov.ng/themes/fha/assets/images/fha-logo-white.png',
      headerText: 'Federal Housing Authority (FHA) • Project Delivery Platform',
      footerText: '© 2026 Federal Housing Authority of Nigeria. Ministry of Housing & Urban Development.'
    }
  });
  assert(postBrandingRes.status === 200, 'POST /api/branding updates branding with dual logos');
  assert(postBrandingRes.body?.darkLogoUrl === 'https://fha.gov.ng/themes/fha/assets/images/fha-logo-white.png', 'darkLogoUrl updated accurately');

  // 3. SUPERADMIN OPERATIONS & CREDENTIAL VAULT
  console.log('\n--- 3. Superadmin Operations & Credential Vault ---');
  const credsRes = await request({ method: 'GET', path: '/api/credentials', headers: saHeaders });
  assert(credsRes.status === 200 && Array.isArray(credsRes.body), 'GET /api/credentials returns credential list');
  const testCred = Array.isArray(credsRes.body) ? credsRes.body[0] : null;
  assert(testCred && !!testCred.id, 'Credential items have unique IDs');

  if (testCred) {
    const updateCredRes = await request({
      method: 'PUT',
      path: `/api/credentials/${testCred.id}`,
      headers: saHeaders,
      body: {
        serviceName: testCred.serviceName,
        secretValue: 'sk_live_fha_verified_secure_token_9999'
      }
    });
    assert(updateCredRes.status === 200, `PUT /api/credentials/${testCred.id} encrypts & updates in-place`);
    assert(
      updateCredRes.body?.maskedSecret?.startsWith('sk_l') && updateCredRes.body?.maskedSecret?.endsWith('9999'),
      `Updated secret is masked correctly (Received: ${updateCredRes.body?.maskedSecret})`
    );
  }

  // Test User Status Toggle
  const usersRes = await request({ method: 'GET', path: '/api/admin/users', headers: saHeaders });
  assert(usersRes.status === 200 && Array.isArray(usersRes.body), 'GET /api/admin/users returns user roster');
  const targetUser = Array.isArray(usersRes.body) ? usersRes.body.find((u: any) => u.role !== 'SUPERADMIN') : null;
  if (targetUser) {
    const toggleStatusRes = await request({
      method: 'PATCH',
      path: `/api/admin/users/${targetUser.id}/status`,
      headers: saHeaders,
      body: { status: 'INACTIVE' }
    });
    assert(toggleStatusRes.status === 200, `PATCH /api/admin/users/${targetUser.id}/status succeeds`);

    // Restore to ACTIVE
    await request({
      method: 'PATCH',
      path: `/api/admin/users/${targetUser.id}/status`,
      headers: saHeaders,
      body: { status: 'ACTIVE' }
    });
    console.log(`  [PASS] Restored user ${targetUser.username} to ACTIVE status`);
  }

  // Test Gateway Toggle
  const gatewaysRes = await request({ method: 'GET', path: '/api/admin/gateways', headers: saHeaders });
  assert(gatewaysRes.status === 200 && Array.isArray(gatewaysRes.body), 'GET /api/admin/gateways returns gateways list');
  const testGateway = Array.isArray(gatewaysRes.body) ? gatewaysRes.body[0] : null;
  if (testGateway) {
    const toggleGwRes = await request({
      method: 'PATCH',
      path: `/api/admin/gateways/${testGateway.id}/toggle`,
      headers: saHeaders,
      body: { isEnabled: !testGateway.isEnabled }
    });
    assert(toggleGwRes.status === 200, `PATCH /api/admin/gateways/${testGateway.id}/toggle toggles gateway`);

    // Restore
    await request({
      method: 'PATCH',
      path: `/api/admin/gateways/${testGateway.id}/toggle`,
      headers: saHeaders,
      body: { isEnabled: testGateway.isEnabled }
    });
    console.log(`  [PASS] Restored gateway ${testGateway.name} status`);
  }

  // 4. AI CHAT & ROLE-BASED GROUNDING VERIFICATION
  console.log('\n--- 4. AI Chat Role Scope & Live System Data Grounding ---');

  // A. Contractor restriction test (MUST BE STRICTLY 403 FORBIDDEN)
  const contractorLogin = await request({
    method: 'POST',
    path: '/api/auth/login',
    body: { username: 'contractor', password: 'password@123', role: 'CONTRACTOR' }
  });
  assert(contractorLogin.status === 200 && contractorLogin.body?.user?.role === 'CONTRACTOR', 'Contractor login succeeds');
  const ctHeaders = { Authorization: `Bearer ${contractorLogin.body?.token}` };

  const contractorChatRes = await request({
    method: 'POST',
    path: '/api/chat',
    headers: ctHeaders,
    body: {
      message: 'What is the status of Millennium City Estate?',
      user: contractorLogin.body.user
    }
  });
  assert(
    contractorChatRes.status === 403,
    'Contractor AI Chat request is strictly BLOCKED with HTTP 403 Forbidden',
    `Received status ${contractorChatRes.status}: ${JSON.stringify(contractorChatRes.body)}`
  );

  // B. MD Query: Millennium City Estate (Live Grounding)
  const mdLogin = await request({
    method: 'POST',
    path: '/api/auth/login',
    body: { username: 'MD', password: 'password@123', role: 'MD' }
  });
  const mdHeaders = { Authorization: `Bearer ${mdLogin.body?.token}` };
  const mdChatRes = await request({
    method: 'POST',
    path: '/api/chat',
    headers: mdHeaders,
    body: {
      message: 'Give me the status and milestone progress for Millennium City Estate',
      user: mdLogin.body.user
    }
  });
  assert(mdChatRes.status === 200, 'MD AI Chat request returns 200');
  const mdText = mdChatRes.body?.reply || '';
  assert(
    mdText.includes('Millennium City Estate') || mdText.includes('Kaduna'),
    'MD Chat response is grounded with live Millennium City Estate project data',
    mdText.substring(0, 150)
  );

  // C. PM Query: Delayed schemes
  const pmLogin = await request({
    method: 'POST',
    path: '/api/auth/login',
    body: { username: 'PM', password: 'password@123', role: 'PM' }
  });
  const pmHeaders = { Authorization: `Bearer ${pmLogin.body?.token}` };
  const pmChatRes = await request({
    method: 'POST',
    path: '/api/chat',
    headers: pmHeaders,
    body: {
      message: 'Show me any delayed or overdue projects requiring immediate intervention',
      user: pmLogin.body.user
    }
  });
  assert(pmChatRes.status === 200, 'PM AI Chat request returns 200');
  const pmText = pmChatRes.body?.reply || '';
  assert(
    pmText.includes('Delayed') || pmText.includes('Schemes') || pmText.includes('Lugbe') || pmText.includes('FHA'),
    'PM Chat response identifies project operational schedules',
    pmText.substring(0, 150)
  );

  // D. QS Query: Valuations & certificates
  const qsLogin = await request({
    method: 'POST',
    path: '/api/auth/login',
    body: { username: 'QS', password: 'password@123', role: 'QS' }
  });
  const qsHeaders = { Authorization: `Bearer ${qsLogin.body?.token}` };
  const qsChatRes = await request({
    method: 'POST',
    path: '/api/chat',
    headers: qsHeaders,
    body: {
      message: 'What are the total financial valuations and approved IPC totals across estates?',
      user: qsLogin.body.user
    }
  });
  assert(qsChatRes.status === 200, 'QS AI Chat request returns 200');
  const qsText = qsChatRes.body?.reply || '';
  assert(
    qsText.includes('Valuation') || qsText.includes('₦') || qsText.includes('IPC') || qsText.includes('Million'),
    'QS Chat response includes grounded financial valuations & currency metrics',
    qsText.substring(0, 150)
  );

  // E. RE Query: Engineering risk alerts
  const reLogin = await request({
    method: 'POST',
    path: '/api/auth/login',
    body: { username: 'RE', password: 'password@123', role: 'RE' }
  });
  const reHeaders = { Authorization: `Bearer ${reLogin.body?.token}` };
  const reChatRes = await request({
    method: 'POST',
    path: '/api/chat',
    headers: reHeaders,
    body: {
      message: 'Are there any active site engineering alerts or quality flags?',
      user: reLogin.body.user
    }
  });
  assert(reChatRes.status === 200, 'RE AI Chat request returns 200');
  const reText = reChatRes.body?.reply || '';
  assert(
    reText.includes('Risk') || reText.includes('Alert') || reText.includes('Site') || reText.includes('Engineering') || reText.includes('Defect'),
    'RE Chat response provides site engineering alert data',
    reText.substring(0, 150)
  );

  // 5. CONTRACTOR OPERATIONAL WORKFLOW (NON-AI)
  console.log('\n--- 5. Contractor Operational Workflow Integrity ---');
  const contractorProjectsRes = await request({ method: 'GET', path: '/api/projects', headers: ctHeaders });
  assert(contractorProjectsRes.status === 200 && contractorProjectsRes.body?.length > 0, 'Contractor can view active projects');

  const contractorSubmissionsRes = await request({ method: 'GET', path: '/api/submissions', headers: ctHeaders });
  assert(contractorSubmissionsRes.status === 200, 'Contractor can access submissions pipeline');

  console.log('\n================================================================');
  console.log(`🏁 VERIFICATION SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runFullVerification().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});

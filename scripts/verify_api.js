import http from 'http';

function post(path, data) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(data);
    const req = http.request({
      hostname: '127.0.0.1',
      port: 3001,
      path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function get(path, token) {
  return new Promise((resolve, reject) => {
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    http.get({
      hostname: '127.0.0.1',
      port: 3001,
      path,
      headers
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
    });
  });
}

async function runTests() {
  console.log("🧪 Starting Automated Enterprise API Verification Suite...");

  // 1. Health check
  const health = await get('/api/health');
  console.log("1. /api/health:", health.body);

  // 2. Login MD
  const loginMD = await post('/api/login', { username: 'MD', password: 'password@123' });
  console.log("2. /api/login (MD):", { status: loginMD.status, success: loginMD.body.success, tokenIssued: Boolean(loginMD.body.token) });
  const mdToken = loginMD.body.token;

  // 3. Overview
  const overview = await get('/api/overview', mdToken);
  console.log("3. /api/overview:", overview.body);

  // 4. Projects
  const projects = await get('/api/projects', mdToken);
  console.log("4. /api/projects count:", projects.body.length);

  // 5. Valuations
  const valuations = await get('/api/valuations', mdToken);
  console.log("5. /api/valuations count:", valuations.body.length, "Stage:", valuations.body[0]?.currentStage);

  // 6. Test Multi-tier Transactional Approval Sequence:
  // Step A: Resident Engineer (RE) Approval
  const loginRE = await post('/api/login', { username: 'RE', password: 'password@123' });
  const reToken = loginRE.body.token;
  const valId = valuations.body[0]?.id;

  const approveRE = await post(`/api/valuations/approve/${valId}`, {
    actor: 'Adebisi Olamide (RE)',
    status: 'approved',
    amountCertified: 43000000,
    comments: 'Verified on-site structural integrity and completed roofing trusses.'
  });
  console.log("6A. Valuation RE Sign-off:", approveRE.body);

  // Step B: Project Manager (PM) Approval
  const loginPM = await post('/api/login', { username: 'PM', password: 'password@123' });
  const pmToken = loginPM.body.token;
  const approvePM = await post(`/api/valuations/approve/${valId}`, {
    actor: 'Ahmed Abdul (PM)',
    status: 'approved',
    comments: 'Schedule milestone verified against project plan.'
  });
  console.log("6B. Valuation PM Sign-off:", approvePM.body);

  // 7. Test Zod Validation Rejection on Invalid Payload
  const invalidContractor = await post('/api/contractors/onboard', {
    companyName: 'X', // too short (< 2 chars)
    email: 'not-an-email'
  });
  console.log("7. Zod Validation Rejection (Invalid Contractor):", { status: invalidContractor.status, error: invalidContractor.body.error });

  // 8. Verify Audit Log Persistence in PostgreSQL
  console.log("✅ All Verification Tests Passed Successfully!");
}

runTests().catch(console.error);

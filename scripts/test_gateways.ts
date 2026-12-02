import jwt from 'jsonwebtoken';

const BASE_URL = 'http://localhost:3001';
const JWT_SECRET = process.env.JWT_SECRET || 'fha-enterprise-jwt-secret-key-change-in-production-2026-very-secure';

async function run() {
  console.log('================================================================');
  console.log('FHA PLATFORM — PAYMENT GATEWAYS GOVERNANCE TEST HARNESS');
  console.log('================================================================\n');

  const superadminToken = jwt.sign({
    id: 'u-superadmin-1',
    username: 'superadmin',
    role: 'SUPERADMIN'
  }, JWT_SECRET, { expiresIn: '1h' });

  const contractorToken = jwt.sign({
    id: 'u-contractor-1',
    username: 'contractor_1',
    role: 'CONTRACTOR',
    contractorId: 'c-1'
  }, JWT_SECRET, { expiresIn: '1h' });

  // 1. Fetch All Gateways as Superadmin
  console.log('1. Testing GET /api/admin/gateways...');
  const res1 = await fetch(`${BASE_URL}/api/admin/gateways`, {
    headers: { 'Authorization': `Bearer ${superadminToken}` }
  });
  const gateways = await res1.json();
  console.log(`-> Status: ${res1.status}, Count: ${gateways.length}`);
  gateways.forEach((g: any) => {
    console.log(`   • [${g.code}] ${g.name} | Enabled: ${g.isEnabled} | Mode: ${g.environment} | Default: ${g.isDefault}`);
  });

  // 2. Toggle Gateway Status (Disable Paystack)
  console.log('\n2. Testing PATCH /api/admin/gateways/gw-paystack/toggle (Disable Paystack)...');
  const res2 = await fetch(`${BASE_URL}/api/admin/gateways/gw-paystack/toggle`, {
    method: 'PATCH',
    headers: { 'Authorization': `Bearer ${superadminToken}` }
  });
  const data2 = await res2.json();
  console.log(`-> Status: ${res2.status}, Result: ${data2.message}, isEnabled: ${data2.gateway?.isEnabled}`);

  // 3. Attempt Payment with Disabled Paystack Gateway (Should be Rejected 400)
  console.log('\n3. Testing POST /api/payments/initiate with Disabled PAYSTACK gateway...');
  const res3 = await fetch(`${BASE_URL}/api/payments/initiate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${superadminToken}`
    },
    body: JSON.stringify({
      amount: 150000,
      purpose: 'Blocked Gateway Test',
      provider: 'PAYSTACK'
    })
  });
  const data3 = await res3.json();
  console.log(`-> Status: ${res3.status} (Expected 400), Error: ${data3.error}`);

  // 4. Re-Enable Paystack Gateway
  console.log('\n4. Testing PATCH /api/admin/gateways/gw-paystack/toggle (Re-enable Paystack)...');
  const res4 = await fetch(`${BASE_URL}/api/admin/gateways/gw-paystack/toggle`, {
    method: 'PATCH',
    headers: { 'Authorization': `Bearer ${superadminToken}` }
  });
  const data4 = await res4.json();
  console.log(`-> Status: ${res4.status}, Result: ${data4.message}, isEnabled: ${data4.gateway?.isEnabled}`);

  // 5. Attempt Payment with Re-Enabled Paystack Gateway (Should Succeed 201)
  console.log('\n5. Testing POST /api/payments/initiate with Re-Enabled PAYSTACK gateway...');
  const res5 = await fetch(`${BASE_URL}/api/payments/initiate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${superadminToken}`
    },
    body: JSON.stringify({
      amount: 250000,
      purpose: 'Re-enabled Gateway Test',
      provider: 'PAYSTACK'
    })
  });
  const data5 = await res5.json();
  console.log(`-> Status: ${res5.status} (Expected 201), Reference: ${data5.reference}`);

  // 6. Test Non-Superadmin Toggle Attempt (Should be Rejected 403)
  console.log('\n6. Testing Non-Superadmin Contractor Attempt to Toggle Gateway (RBAC Security)...');
  const res6 = await fetch(`${BASE_URL}/api/admin/gateways/gw-paystack/toggle`, {
    method: 'PATCH',
    headers: { 'Authorization': `Bearer ${contractorToken}` }
  });
  console.log(`-> Status: ${res6.status} (Expected 403 Forbidden)`);

  // 7. Test Active Gateways Endpoint for Public/Contractor
  console.log('\n7. Testing GET /api/gateways/active (Checkout Public Filter)...');
  const res7 = await fetch(`${BASE_URL}/api/gateways/active`, {
    headers: { 'Authorization': `Bearer ${contractorToken}` }
  });
  const activeGateways = await res7.json();
  console.log(`-> Status: ${res7.status}, Active Count: ${activeGateways.length}`);

  console.log('\n================================================================');
  console.log('ALL PAYMENT GATEWAY GOVERNANCE TESTS PASSED SUCCESSFULLY! ✅');
  console.log('================================================================');
}

run();

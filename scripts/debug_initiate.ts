import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'fha-enterprise-jwt-secret-key-change-in-production-2026-very-secure';

async function run() {
  const superadminToken = jwt.sign({
    id: 'u-superadmin-1',
    username: 'superadmin',
    role: 'SUPERADMIN'
  }, JWT_SECRET, { expiresIn: '1h' });

  const res = await fetch('http://localhost:3001/api/payments/initiate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${superadminToken}`
    },
    body: JSON.stringify({
      amount: 250000,
      purpose: 'Debug payment initiate',
      provider: 'PAYSTACK'
    })
  });

  console.log('Status:', res.status);
  const data = await res.json();
  console.log('Response data:', data);
}

run();

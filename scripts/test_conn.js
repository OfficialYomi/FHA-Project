import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://fha_app_user:fha_app_password_2026@localhost:5432/fha_db'
});

async function test() {
  try {
    const res = await pool.query('SELECT NOW() as current_time, current_database(), current_user');
    console.log('✅ PostgreSQL Connected Successfully:', res.rows[0]);
    await pool.end();
  } catch (err) {
    console.error('❌ Connection error:', err);
    process.exit(1);
  }
}

test();

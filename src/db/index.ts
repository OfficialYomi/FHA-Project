import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const connectionString = process.env.DATABASE_URL || 'postgresql://fha_app_user:fha_app_password_2026@localhost:5432/fha_db';

if (!connectionString) {
  console.error("[FATAL ERROR] DATABASE_URL environment variable is mandatory for Enterprise FHA Persistence.");
  process.exit(1);
}

export const pool = new Pool({
  connectionString,
  max: 25,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : (process.env.NODE_ENV === 'production' && !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1') ? { rejectUnauthorized: false } : false)
});

pool.on('error', (err) => {
  console.error('[ERROR] Unexpected idle PostgreSQL client error:', err);
});

export async function query(text: string, params?: any[]) {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    if (process.env.NODE_ENV !== 'production' && duration > 200) {
      console.warn(`[SLOW QUERY] Execution took ${duration}ms: ${text.slice(0, 100)}`);
    }
    return res;
  } catch (error) {
    console.error('Database query error:', { text, error });
    throw error;
  }
}

export async function withTransaction<T>(callback: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Transaction rolled back due to error:', error);
    throw error;
  } finally {
    client.release();
  }
}

// Enterprise Audit Logger
export async function logAuditEvent(
  clientOrPool: pg.Pool | pg.PoolClient | null | undefined,
  actor: { id?: string; username: string; role: string },
  action: string,
  entityName: string,
  entityId: string,
  beforeState: any = null,
  afterState: any = null,
  ipAddress: string = '127.0.0.1',
  userAgent: string = 'FHA-Backend'
) {
  const db = clientOrPool || pool;
  const text = `
    INSERT INTO audit_logs (
      actor_id, actor_username, actor_role, action, entity_name, entity_id,
      before_state, after_state, ip_address, user_agent, timestamp
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
  `;
  const values = [
    actor?.id || null,
    actor?.username || 'SYSTEM',
    actor?.role || 'SYSTEM',
    action,
    entityName,
    entityId || 'system',
    beforeState ? JSON.stringify(beforeState) : null,
    afterState ? JSON.stringify(afterState) : null,
    ipAddress,
    userAgent
  ];

  try {
    await db.query(text, values);
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}

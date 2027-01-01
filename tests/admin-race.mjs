import { Pool } from '@neondatabase/serverless';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
if (!process.env.TEST_DATABASE_URL || process.env.VERCEL_ENV === 'production')
  throw Error('Use uma base Neon de teste descartável');
const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
try {
  const {
    rows: [{ account_id: a, user_id: u }],
  } = await pool.query('SELECT * FROM bootstrap_account($1,$2,$3)', [
    randomUUID(),
    'first@example.org',
    'fixture',
  ]);
  const {
    rows: [{ id: v }],
  } = await pool.query(
    "INSERT INTO users(account_id,email,active) VALUES ($1,'second@example.org',true) RETURNING id",
    [a],
  );
  await pool.query(
    'INSERT INTO user_groups SELECT account_id,$2,id FROM groups WHERE account_id=$1 AND system_admin',
    [a, v],
  );
  const results = await Promise.all(
    [u, v].map(async (id) => {
      const db = await pool.connect();
      try {
        await db.query('BEGIN');
        await db.query('SET LOCAL ROLE agenda_app');
        await db.query("SELECT set_config('app.account_id',$1,true)", [a]);
        await db.query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [a]);
        await db.query('DELETE FROM user_groups WHERE account_id=$1 AND user_id=$2', [a, id]);
        await db.query('COMMIT');
        return 'ok';
      } catch (error) {
        await db.query('ROLLBACK');
        return error.code;
      } finally {
        db.release();
      }
    }),
  );
  assert.deepEqual(results.sort(), ['23514', 'ok']);
} finally {
  await pool.end();
}

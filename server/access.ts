import { Pool, type PoolClient } from '@neondatabase/serverless';
import { session } from './session.js';
import { permissions } from '../src/access.js';
const reply = (status: number, body: unknown = null) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function requirePermission(
  db: PoolClient,
  accountId: string,
  userId: string,
  resource: string,
  action: 'read' | 'write',
) {
  const { rows } = await db.query(
    `SELECT g.system_admin,p.permission FROM users u
JOIN user_groups m ON (u.account_id,u.id)=(m.account_id,m.user_id)
JOIN groups g ON (m.account_id,m.group_id)=(g.account_id,g.id)
LEFT JOIN group_permissions p ON (p.account_id,p.group_id)=(g.account_id,g.id)
WHERE u.account_id=$1 AND u.id=$2 AND u.active`,
    [accountId, userId],
  );
  const key = resource + '.' + action;
  return rows.some(
    (row) => row.system_admin || (permissions.includes(key) && row.permission === key),
  );
}
const uuid = (x: unknown) =>
  typeof x === 'string' && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(x);
export async function handle(req: Request, resource: 'groups' | 'users') {
  const ctx = await session(req);
  if (!ctx) return reply(401);
  const read = req.method === 'GET',
    group = resource === 'groups';
  const { accountId: a, userId: u } = ctx;
  if (
    !read &&
    (req.headers.get('origin') !== new URL(req.url).origin ||
      req.headers.get('content-type')?.split(';')[0] !== 'application/json')
  )
    return reply(403);
  if (!process.env['DATABASE_URL']) return reply(503);
  const pool = new Pool({ connectionString: process.env['DATABASE_URL'] });
  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      await db.query('SET LOCAL ROLE agenda_app');
      await db.query("SELECT set_config('app.account_id',$1,true)", [a]);
      if (!read) await db.query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [a]);
      if (!(await requirePermission(db, a, u, resource, read ? 'read' : 'write')))
        return reply(403);
      if (read) {
        const { rows } = await db.query(
          group
            ? `SELECT g.id,g.name,g.system_admin AS admin,ARRAY(SELECT p.permission FROM group_permissions p WHERE p.account_id=g.account_id AND p.group_id=g.id) AS permissions FROM groups g WHERE account_id=$1 ORDER BY system_admin DESC,name`
            : `SELECT u.id,u.email,u.active,ARRAY(SELECT m.group_id FROM user_groups m WHERE m.account_id=u.account_id AND m.user_id=u.id) AS groups FROM users u WHERE account_id=$1 ORDER BY email`,
          [a],
        );
        return reply(200, group ? rows.map((g) => (g.admin ? { ...g, permissions } : g)) : rows);
      }
      const data = await req.json().catch(() => null);
      const items = group ? data?.permissions : data?.groups;
      if (
        !Array.isArray(items) ||
        items.length > 100 ||
        new Set(items).size !== items.length ||
        (data.id !== undefined && !uuid(data.id))
      )
        return reply(400);
      let target = data.id;
      if (group) {
        if (!items.every((p) => permissions.includes(p))) return reply(400);
        if (target) {
          if (
            !(
              await db.query(
                'SELECT id FROM groups WHERE account_id=$1 AND id=$2 AND NOT system_admin',
                [a, target],
              )
            ).rowCount
          )
            return reply(403);
          await db.query('DELETE FROM group_permissions WHERE account_id=$1 AND group_id=$2', [
            a,
            target,
          ]);
        } else {
          if (
            typeof data.name !== 'string' ||
            !data.name.trim() ||
            data.name.length > 80 ||
            data.name.trim().toUpperCase() === 'ADM'
          )
            return reply(400);
          target = (
            await db.query('INSERT INTO groups(account_id,name) VALUES($1,$2) RETURNING id', [
              a,
              data.name.trim(),
            ])
          ).rows[0].id;
        }
        await db.query('INSERT INTO group_permissions SELECT $1,$2,unnest($3::text[])', [
          a,
          target,
          items,
        ]);
      } else {
        if (!items.length || !items.every(uuid)) return reply(400);
        if (target) {
          if (
            !(await db.query('SELECT id FROM users WHERE account_id=$1 AND id=$2', [a, target]))
              .rowCount
          )
            return reply(403);
          await db.query('DELETE FROM user_groups WHERE account_id=$1 AND user_id=$2', [a, target]);
        } else {
          if (
            typeof data.email !== 'string' ||
            data.email.length > 254 ||
            !/^\S+@[^@\s]+\.[^@\s]+$/.test(data.email)
          )
            return reply(400);
          target = (
            await db.query(
              'INSERT INTO users(account_id,email) VALUES($1,lower($2)) RETURNING id',
              [a, data.email],
            )
          ).rows[0].id;
        }
        await db.query('INSERT INTO user_groups SELECT $1,$2,unnest($3::uuid[])', [
          a,
          target,
          items,
        ]);
      }
      await db.query(
        'INSERT INTO access_audit(account_id,actor,change,target) VALUES ($1,$2,$3,$4)',
        [a, u, resource + (data.id ? '.update' : '.create'), target],
      );
      await db.query('COMMIT');
      return reply(200, { id: target });
    } finally {
      try {
        await db.query('ROLLBACK');
      } finally {
        db.release();
      }
    }
  } catch (error) {
    return reply(
      ['23514', '23505', '23503'].includes((error as { code: string }).code) ? 409 : 503,
    );
  } finally {
    await pool.end();
  }
}

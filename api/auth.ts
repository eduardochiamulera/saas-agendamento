import { Pool, type PoolClient } from '@neondatabase/serverless';
import { token, digest, hash, verify } from '../server/password.js';
import { cookieName, sessionDigest, session } from '../server/session.js';
function reply(status: number, body: unknown = null, cookie?: string) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (cookie !== undefined)
    headers.set(
      'Set-Cookie',
      cookieName +
        '=' +
        cookie +
        '; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=' +
        (cookie ? 28800 : 0),
    );
  return Response.json(body, { status, headers });
}
async function allowed(db: PoolClient, key: string, max: number) {
  const { rows } = await db.query(
    `INSERT INTO auth_limits VALUES($1,1,now()+interval '15 minutes')
ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN auth_limits.expires_at<=now() THEN 1 ELSE auth_limits.attempts+1 END,
expires_at=CASE WHEN auth_limits.expires_at<=now() THEN excluded.expires_at ELSE auth_limits.expires_at END RETURNING attempts`,
    [digest(key)],
  );
  return rows[0].attempts <= max;
}
export async function GET(req: Request) {
  try {
    const ctx = await session(req, { reportUnavailable: true });
    return ctx
      ? reply(200, { admin: await ctx.requirePermission(ctx.accountId, 'groups', 'read') })
      : reply(401);
  } catch {
    return reply(503);
  }
}
export async function POST(req: Request) {
  if (
    req.headers.get('origin') !== new URL(req.url).origin ||
    req.headers.get('content-type')?.split(';')[0] !== 'application/json'
  )
    return reply(403);
  const data = await req.json().catch(() => null);
  const action = data?.action;
  if (!['create', 'login', 'logout', 'reset', 'issue'].includes(action)) return reply(400);
  if (!process.env['DATABASE_URL']) return reply(503);
  const pool = new Pool({ connectionString: process.env['DATABASE_URL'] });
  try {
    const db = await pool.connect();
    try {
      const key = sessionDigest(req);
      if (action === 'logout') {
        if (key) await db.query('DELETE FROM auth_sessions WHERE digest=$1', [key]);
        return reply(200, null, '');
      }
      const { password, code } = data;
      const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
      const slug = typeof data.slug === 'string' ? data.slug.trim().toLowerCase() : '';
      if (
        !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
        email.length > 254 ||
        typeof password !== 'string' ||
        password.length < 12 ||
        password.length > 256 ||
        (action !== 'issue' && !/^[a-z0-9-]{3,64}$/.test(slug))
      )
        return reply(400);
      const ip = req.headers.get('x-vercel-forwarded-for')?.split(',')[0] ?? 'local';
      if (
        !(await allowed(db, 'ip:' + ip, 60)) ||
        !(await allowed(db, 'acct:' + (action === 'issue' ? key : slug), 30)) ||
        !(await allowed(db, 'identity:' + slug + ':' + email, 10))
      )
        return reply(429);
      await db.query('DELETE FROM auth_limits WHERE expires_at<now()');
      await db.query('BEGIN');
      if (action === 'create') {
        const {
          rows: [admin],
        } = await db.query('SELECT * FROM bootstrap_account($1,$2,$3)', [
          slug,
          email,
          await hash(password),
        ]);
        const codes = [token(), token(), token()];
        await db.query(
          'INSERT INTO auth_codes(digest,account_id,user_id) SELECT unnest($1::text[]),$2,$3',
          [codes.map(digest), admin.account_id, admin.user_id],
        );
        await db.query('COMMIT');
        return reply(201, { codes });
      }
      if (action === 'issue') {
        if (!key) return reply(401);
        const {
          rows: [owner],
        } = await db.query('SELECT account_id FROM auth_sessions WHERE digest=$1', [key]);
        if (!owner) return reply(401);
        await db.query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [owner.account_id]);
        const {
          rows: [admin],
        } = await db.query(
          `SELECT u.password_hash FROM auth_sessions s JOIN users u ON (u.account_id,u.id)=(s.account_id,s.user_id)
JOIN user_groups m ON (m.account_id,m.user_id)=(u.account_id,u.id) JOIN groups g ON (g.account_id,g.id)=(m.account_id,m.group_id)
WHERE s.digest=$1 AND s.expires_at>now() AND u.active AND g.system_admin`,
          [key],
        );
        if (!admin || !(await verify(password, admin.password_hash))) return reply(403);
        const {
          rows: [target],
        } = await db.query('SELECT id FROM users WHERE account_id=$1 AND email=$2', [
          owner.account_id,
          email,
        ]);
        if (!target) return reply(400);
        const temporary = token();
        await db.query(
          'DELETE FROM auth_codes WHERE account_id=$1 AND user_id=$2 AND expires_at IS NOT NULL',
          [owner.account_id, target.id],
        );
        await db.query("INSERT INTO auth_codes VALUES ($1,$2,$3,now()+interval '15 minutes')", [
          digest(temporary),
          owner.account_id,
          target.id,
        ]);
        await db.query('COMMIT');
        return reply(200, { code: temporary });
      }
      await db.query('SELECT id FROM accounts WHERE slug=$1 FOR UPDATE', [slug]);
      const {
        rows: [user],
      } = await db.query(
        'SELECT u.* FROM users u JOIN accounts a ON u.account_id=a.id WHERE a.slug=$1 AND u.email=$2',
        [slug, email],
      );
      if (action === 'login') {
        if (!(await verify(password, user?.password_hash)) || !user?.active) return reply(401);
        const value = token();
        await db.query('INSERT INTO auth_sessions(digest,account_id,user_id) VALUES ($1,$2,$3)', [
          digest(value),
          user.account_id,
          user.id,
        ]);
        await db.query('COMMIT');
        return reply(200, null, value);
      }
      if (!user || (!user.active && user.password_hash !== null) || typeof code !== 'string' || !/^[\w-]{43}$/.test(code)) return reply(401);
      const args = [user.account_id, user.id];
      const result = await db.query(
        'DELETE FROM auth_codes WHERE account_id=$1 AND user_id=$2 AND digest=$3 AND (expires_at IS NULL OR expires_at>now())',
        [...args, digest(code)],
      );
      if (!result.rowCount) return reply(401);
      await db.query(
        'UPDATE users SET active=true,password_hash=$3 WHERE account_id=$1 AND id=$2',
        [...args, await hash(password)],
      );
      await db.query('DELETE FROM auth_sessions WHERE account_id=$1 AND user_id=$2', args);
      await db.query(
        'DELETE FROM auth_codes WHERE account_id=$1 AND user_id=$2 AND expires_at IS NOT NULL',
        args,
      );
      await db.query('COMMIT');
      return reply(200, null, '');
    } finally {
      try {
        await db.query('ROLLBACK');
      } finally {
        db.release();
      }
    }
  } catch (error) {
    return reply((error as { code?: string }).code === '23505' ? 409 : 503);
  } finally {
    await pool.end();
  }
}

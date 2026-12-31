import { Pool } from '@neondatabase/serverless';
import { clientContext } from '../server/client-context.js';
import { normalize, uuid } from '../server/client.js';
const reply = (status: number, data: unknown = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
async function handle(req: Request) {
  const ctx = await clientContext(req);
  if (!ctx) return reply(401);
  const account = ctx.accountId,
    read = req.method === 'GET',
    edit = req.method === 'PATCH';
  if (account && read && new URL(req.url).searchParams.has('permissions'))
    return reply(200, {
      read: await ctx.requirePermission(account, 'clients', 'read'),
      write: await ctx.requirePermission(account, 'clients', 'write'),
    });
  if (!account || !(await ctx.requirePermission(account, 'clients', read ? 'read' : 'write')))
    return reply(403);
  if (
    !read &&
    (req.headers.get('origin') !== new URL(req.url).origin ||
      req.headers.get('content-type')?.split(';')[0] !== 'application/json')
  )
    return reply(403);
  const body = read ? null : await req.json().catch(() => null);
  const data = normalize(body, edit);
  if (!read && !data) return reply(400);
  if (!process.env.DATABASE_URL) return reply(503);
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      await db.query('SET LOCAL ROLE agenda_app');
      await db.query("SELECT set_config('app.account_id',$1,true)", [account]);
      if (!data) {
        const params = new URL(req.url).searchParams,
          id = params.get('id');
        if (id !== null) {
          if (!uuid(id)) return reply(400);
          const result = await db.query(
            'SELECT id,name,phone,email,cpf,notes,version FROM clients WHERE account_id=$1 AND id=$2',
            [account, id],
          );
          return result.rowCount ? reply(200, result.rows[0]) : reply(404);
        }
        let name = '';
        try {
          name = decodeURIComponent(req.headers.get('X-Client-Search') || '').trim();
        } catch {
          return reply(400);
        }
        const page = Number(params.get('page') || 0);
        if (!Number.isSafeInteger(page) || page < 0 || page > 1000000 || name.length > 160)
          return reply(400);
        const { rows } = await db.query(
          'SELECT id,name,email FROM clients WHERE account_id=$1 AND strpos(lower(name),lower($2))>0 ORDER BY name,id LIMIT 21 OFFSET $3',
          [account, name, page * 20],
        );
        return reply(200, {
          items: rows.slice(0, 20),
          more: rows.length > 20,
          write: await ctx.requirePermission(account, 'clients', 'write'),
        });
      }
      const args = [account, data.name, data.email, data.cpf, data.phone, data.notes];
      const result = edit
        ? await db.query(
            'UPDATE clients SET name=$2,email=$3,cpf=$4,phone=$5,notes=$6,version=version+1 WHERE account_id=$1 AND id=$7 AND version=$8 RETURNING id',
            [...args, body.id, body.version],
          )
        : await db.query(
            'INSERT INTO clients(account_id,name,email,cpf,phone,notes) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
            args,
          );
      if (!result.rowCount) return reply(409);
      await db.query('COMMIT');
      return reply(edit ? 200 : 201, { id: result.rows[0].id });
    } finally {
      try {
        await db.query('ROLLBACK');
      } finally {
        db.release();
      }
    }
  } catch (err) {
    const { code, constraint } = err as { code: string; constraint: string };
    if (code === '23505')
      return reply(409, {
        field:
          constraint === 'clients_cpf' ? 'cpf' : constraint === 'clients_phone' ? 'phone' : null,
      });
    return reply(503);
  } finally {
    await pool.end();
  }
}
export { handle as GET, handle as POST, handle as PATCH };

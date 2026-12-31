import { Pool } from '@neondatabase/serverless';
import { catalogContext } from '../server/catalog-context.js';
import { valid, type Service } from '../server/catalog.js';
const reply = (status: number, data: unknown = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
async function handle(req: Request) {
  const ctx = await catalogContext(req);
  if (!ctx) return reply(401);
  const account = ctx.accountId,
    edit = req.method === 'PATCH',
    read = req.method === 'GET';
  const write = await ctx.requirePermission(account, 'services', 'write');
  const list = read && (await ctx.requirePermission(account, 'services', 'read'));
  if (!account || (!write && !list)) return reply(403);
  if (
    !read &&
    (req.headers.get('origin') !== new URL(req.url).origin ||
      req.headers.get('content-type')?.split(';')[0] !== 'application/json')
  )
    return reply(403);
  const v: Service = read ? null : await req.json().catch(() => null);
  if (!read && !valid(v, edit)) return reply(400);
  if (!process.env.DATABASE_URL) return reply(503);
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      await db.query('SET LOCAL ROLE agenda_app');
      await db.query("SELECT set_config('app.account_id',$1,true)", [account]);
      if (!read) await db.query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [account]);
      const team = write
        ? (
            await db.query(
              'SELECT e.id,e.name FROM employees e JOIN users u ON u.account_id=e.account_id AND u.id=e.user_id WHERE e.account_id=$1 AND u.active ORDER BY e.name',
              [account],
            )
          ).rows
        : [];
      if (read) {
        const services = list
          ? (
              await db.query(
                `SELECT s.id,s.description,s.duration_min AS "durationMin",s.price_cents AS "priceCents",s.billing,s.assignment,s.version,
ARRAY(SELECT employee_id FROM service_employees WHERE account_id=s.account_id AND service_id=s.id) AS employees
FROM services s WHERE s.account_id=$1 AND s.active ORDER BY s.description`,
                [account],
              )
            ).rows
          : [];
        await db.query('COMMIT');
        return reply(200, { services, team, write, list });
      }
      const active = new Set(team.map((e) => e.id));
      if (v.employees.some((id) => !active.has(id))) return reply(422);
      const args = [
        account,
        v.description.trim(),
        v.durationMin,
        v.billing,
        v.priceCents,
        v.assignment,
      ];
      const saved = edit
        ? await db.query(
            'UPDATE services SET description=$2,duration_min=$3,billing=$4,price_cents=$5,assignment=$6,version=version+1 WHERE account_id=$1 AND id=$7 AND version=$8 AND active RETURNING id',
            [...args, v.id, v.version],
          )
        : await db.query(
            'INSERT INTO services(account_id,description,duration_min,billing,price_cents,assignment) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
            args,
          );
      if (!saved.rowCount) return reply(409);
      const id = saved.rows[0].id;
      await db.query('DELETE FROM service_employees WHERE account_id=$1 AND service_id=$2', [
        account,
        id,
      ]);
      await db.query(
        'INSERT INTO service_employees(account_id,service_id,employee_id) SELECT $1,$2,unnest($3::uuid[])',
        [account, id, v.employees],
      );
      await db.query('COMMIT');
      return reply(edit ? 200 : 201, { id });
    } finally {
      try {
        await db.query('ROLLBACK');
      } finally {
        db.release();
      }
    }
  } catch (error) {
    return reply(['23503', '23514'].includes((error as { code: string }).code) ? 409 : 503);
  } finally {
    await pool.end();
  }
}
export { handle as GET, handle as POST, handle as PATCH };

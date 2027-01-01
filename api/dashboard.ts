import { Pool } from '@neondatabase/serverless';
import { session } from '../server/session.js';
import { statuses, validRange, type Status } from '../src/summary.js';
const reply = (status: number, data: unknown = null) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
export async function GET(req: Request) {
  const ctx = await session(req);
  if (!ctx) return reply(401);
  const account = ctx.accountId;
  if (!(await ctx.requirePermission(account, 'agenda', 'read'))) return reply(403);
  const params = new URL(req.url).searchParams;
  const from = params.get('from'),
    to = params.get('to');
  if (!validRange(from, to)) return reply(400);
  if (!process.env['DATABASE_URL']) return reply(503);
  const pool = new Pool({ connectionString: process.env['DATABASE_URL'] });
  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      await db.query('SET LOCAL ROLE agenda_app');
      await db.query("SELECT set_config('app.account_id',$1,true)", [account]);
      const {
        rows: [period],
      } = await db.query(
        `SELECT timezone,
to_char(coalesce($2::date,date_trunc('month',now() AT TIME ZONE timezone)::date),'YYYY-MM-DD') AS "from",
to_char(coalesce($3::date,(date_trunc('month',now() AT TIME ZONE timezone)+interval '1 month')::date-1),'YYYY-MM-DD') AS "to"
FROM companies WHERE account_id=$1`,
        [account, from, to],
      );
      if (!period) return reply(409);
      const { rows } = await db.query(
        `SELECT status,COUNT(*) AS amount FROM appointments WHERE account_id=$1
AND starts_at >= ($2::date::timestamp AT TIME ZONE $4)
AND starts_at < (($3::date+1)::timestamp AT TIME ZONE $4) GROUP BY status`,
        [account, period.from, period.to, period.timezone],
      );
      const counts = Object.fromEntries(
        statuses.map((status) => [
          status,
          Number(rows.find((r) => r.status === status)?.amount ?? 0),
        ]),
      ) as Record<Status, number>;
      return reply(200, {
        ...period,
        counts,
        total: statuses.reduce((n, status) => n + counts[status], 0),
      });
    } finally {
      try {
        await db.query('ROLLBACK');
      } finally {
        db.release();
      }
    }
  } catch {
    return reply(503);
  } finally {
    await pool.end();
  }
}

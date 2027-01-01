import { Pool } from '@neondatabase/serverless';
import { session } from '../server/session.js';
import { valid, uuid, dateOk } from '../server/block.js';
const reply = (status: number, data: unknown = null) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
async function handle(req: Request) {
  const ctx = await session(req);
  if (!ctx) return reply(401);
  const account = ctx.accountId,
    read = req.method === 'GET',
    remove = req.method === 'DELETE';
  if (!(await ctx.requirePermission(account, 'agenda', 'write'))) return reply(403);
  if (
    !read &&
    (req.headers.get('origin') !== new URL(req.url).origin ||
      req.headers.get('content-type')?.split(';')[0] !== 'application/json')
  )
    return reply(403);
  const body = read ? null : await req.json().catch(() => null);
  if (!read && (remove ? !uuid(body?.id) || body.confirm !== true : !valid(body)))
    return reply(400);
  const date = new URL(req.url).searchParams.get('date');
  if (date !== null && !dateOk(date)) return reply(400);
  if (!process.env['DATABASE_URL']) return reply(503);
  const pool = new Pool({ connectionString: process.env['DATABASE_URL'] });
  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await db.query('SET LOCAL ROLE agenda_app');
      await db.query("SELECT set_config('app.account_id',$1,true)", [account]);
      if (!read) await db.query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [account]);
      if (read) {
        const {
          rows: [company],
        } = await db.query(
          "SELECT timezone,to_char(now() AT TIME ZONE timezone,'YYYY-MM-DD') AS today FROM companies WHERE account_id=$1",
          [account],
        );
        if (!company) return reply(422);
        const { rows: team } = await db.query(
          'SELECT id,name FROM employees WHERE account_id=$1 ORDER BY name',
          [account],
        );
        const blocks = (await ctx.requirePermission(account, 'agenda', 'read'))
          ? (
              await db.query(
                `
SELECT id,employee_id AS "employeeId",to_char(lower(period) AT TIME ZONE $2,'HH24:MI') AS start_time,
CASE WHEN (upper(period) AT TIME ZONE $2)::date>$3::date THEN '24:00' ELSE to_char(upper(period) AT TIME ZONE $2,'HH24:MI') END AS end_time
FROM blocks WHERE account_id=$1 AND (lower(period) AT TIME ZONE $2)::date=$3 ORDER BY lower(period)`,
                [account, company.timezone, date ?? company.today],
              )
            ).rows
          : [];
        return reply(200, { ...company, team, blocks });
      }
      if (remove) {
        if (
          !(await db.query('DELETE FROM blocks WHERE account_id=$1 AND id=$2', [account, body.id]))
            .rowCount
        )
          return reply(404);
        await db.query(
          "INSERT INTO access_audit(account_id,actor,change,target) VALUES($1,$2,'block.delete',$3)",
          [account, ctx.userId, body.id],
        );
        await db.query('COMMIT');
        return reply(200);
      }
      const {
        rows: [slot],
      } = await db.query(
        `
WITH candidate AS (SELECT tstzrange(($2::date+$3::time) AT TIME ZONE timezone,($2::date+$4::time) AT TIME ZONE timezone,'[)') AS span
FROM companies c JOIN opening_hours h USING(account_id) WHERE c.account_id=$1
AND h.iso_day=extract(isodow FROM $2::date) AND h.start_min*60<=extract(epoch FROM $3::time)
AND h.end_min*60>=extract(epoch FROM $4::time)
AND ($5::uuid IS NULL OR EXISTS(SELECT FROM employees WHERE account_id=$1 AND id=$5)))
SELECT span::text,EXISTS(SELECT FROM blocks b WHERE b.account_id=$1 AND b.period && span AND ($5 IS NULL OR b.employee_id IS NULL OR b.employee_id=$5))
OR EXISTS(SELECT FROM appointment_items i JOIN appointments a ON (a.account_id,a.id)=(i.account_id,i.appointment_id)
WHERE i.account_id=$1 AND i.period && span AND ($5 IS NULL OR i.employee_id=$5) AND a.status IN ('scheduled','confirmed')) AS conflict FROM candidate`,
        [account, body.date, body.start, body.end, body.employeeId],
      );
      if (!slot) return reply(422);
      if (slot.conflict) return reply(409);
      const {
        rows: [created],
      } = await db.query(
        'INSERT INTO blocks(account_id,employee_id,period,reason) VALUES($1,$2,$3::tstzrange,$4) RETURNING id',
        [account, body.employeeId, slot.span, body.reason?.trim() || null],
      );
      await db.query('COMMIT');
      return reply(201, created);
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
export { handle as GET, handle as POST, handle as DELETE };

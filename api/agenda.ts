import { Pool } from '@neondatabase/serverless';
import { session } from '../server/session.js';
import { valid } from '../src/calendar.js';
const reply = (status: number, data: unknown = null) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export async function GET(req: Request) {
  const ctx = await session(req);
  if (!ctx) return reply(401);
  const a = ctx.accountId;
  if (!(await ctx.requirePermission(a, 'agenda', 'read'))) return reply(403);
  const params = new URL(req.url).searchParams;
  const from = params.get('from') ?? '',
    to = params.get('to') ?? '',
    employee = params.get('employeeId') || null;
  if (
    ((from || to) && !valid(from, to)) ||
    (employee && !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(employee))
  )
    return reply(400);
  const pool = new Pool({ connectionString: process.env['DATABASE_URL'] });
  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      await db.query('SET LOCAL ROLE agenda_app');
      await db.query("SELECT set_config('app.account_id',$1,true)", [a]);
      const {
        rows: [company],
      } = await db.query(
        "SELECT timezone,to_char(now() AT TIME ZONE timezone,'YYYY-MM-DD') AS today FROM companies WHERE account_id=$1",
        [a],
      );
      if (!company) return reply(409);
      const { rows: team } = await db.query(
        'SELECT id,name FROM employees WHERE account_id=$1 ORDER BY name',
        [a],
      );
      if (employee && !team.some((e) => e.id === employee)) return reply(400);
      const write = await ctx.requirePermission(a, 'agenda', 'write');
      if (!from) return reply(200, { ...company, team, write });
      const clients = await ctx.requirePermission(a, 'clients', 'read');
      const { rows: events } = await db.query(
        `
WITH bounds AS (SELECT tstzrange($2::date::timestamp AT TIME ZONE $5,$3::date::timestamp AT TIME ZONE $5,'[)') AS span),
entries AS (
 SELECT i.appointment_id AS id,i.employee_id,i.period,i.description,p.status,CASE WHEN $6 THEN c.name END AS client
 FROM appointment_items i JOIN appointments p ON (p.account_id,p.id)=(i.account_id,i.appointment_id)
 JOIN clients c ON (c.account_id,c.id)=(p.account_id,p.client_id)
 CROSS JOIN bounds b WHERE i.account_id=$1 AND i.period && b.span AND ($4::uuid IS NULL OR i.employee_id=$4)
 UNION ALL
 SELECT k.id,k.employee_id,k.period,NULL,'block',NULL FROM blocks k CROSS JOIN bounds b WHERE k.account_id=$1 AND k.period && b.span AND ($4 IS NULL OR k.employee_id IS NULL OR k.employee_id=$4)
)
SELECT id,status,client,json_agg(json_build_object('employeeId',employee_id,'description',description,
 'start',to_char(lower(period) AT TIME ZONE $5,'YYYY-MM-DD HH24:MI'),
 'end',to_char(upper(period) AT TIME ZONE $5,'YYYY-MM-DD HH24:MI')) ORDER BY lower(period)) AS parts
 FROM entries GROUP BY id,status,client ORDER BY min(lower(period))`,
        [a, from, to, employee, company.timezone, clients],
      );
      return reply(200, { ...company, team, write, events });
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

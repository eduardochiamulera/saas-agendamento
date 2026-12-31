import { Pool } from '@neondatabase/serverless';
import { employeeContext } from '../server/employee-context.js';
import { validSchedule } from '../server/employee.js';
const reply = (status: number, data: unknown = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
async function handle(req: Request) {
  const ctx = await employeeContext(req);
  if (!ctx) return reply(401);
  const account = ctx.accountId,
    read = req.method === 'GET';
  if (!(await ctx.requirePermission(account, 'employees', read ? 'read' : 'write')))
    return reply(403);
  if (
    !read &&
    (req.headers.get('origin') !== new URL(req.url).origin ||
      req.headers.get('content-type')?.split(';')[0] !== 'application/json')
  )
    return reply(403);
  const input = read ? null : await req.json().catch(() => null);
  const edit = req.method === 'PATCH';
  if (
    !read &&
    (!input ||
      typeof input.name !== 'string' ||
      !input.name.trim() ||
      input.name.length > 120 ||
      typeof input.color !== 'string' ||
      !/^#[a-f0-9]{6}$/i.test(input.color) ||
      typeof input.email !== 'string' ||
      input.email.length > 254 ||
      !/^\S+@[^@\s]+\.[^@\s]+$/.test(input.email) ||
      (edit &&
        (!Number.isInteger(input.version) ||
          typeof input.id !== 'string' ||
          !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(input.id))))
  )
    return reply(400);
  if (!process.env.DATABASE_URL) return reply(503);
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      await db.query('SET LOCAL ROLE agenda_app');
      await db.query("SELECT set_config('app.account_id',$1,true)", [account]);
      if (!read) await db.query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [account]);
      const hours = (
        await db.query(
          'SELECT iso_day AS day,start_min AS start,end_min AS "end" FROM opening_hours WHERE account_id=$1 ORDER BY 1,2',
          [account],
        )
      ).rows;
      if (read) {
        const employees = (
          await db.query(
            `SELECT e.id,e.name,e.color,e.version,u.email,
 COALESCE((SELECT json_agg(json_build_object('day',iso_day,'start',start_min,'end',end_min) ORDER BY iso_day,start_min) FROM availability WHERE account_id=e.account_id AND employee_id=e.id),'[]') AS shifts
 FROM employees e JOIN users u ON u.account_id=e.account_id AND u.id=e.user_id WHERE e.account_id=$1 ORDER BY e.name`,
            [account],
          )
        ).rows;
        await db.query('COMMIT');
        return reply(200, { employees, hours });
      }
      if (!validSchedule(input.shifts, hours)) return reply(422);
      const email = input.email.toLowerCase();
      let id: string;
      if (edit) {
        const changed = await db.query(
          `UPDATE employees e SET name=$3,color=$4,version=version+1 FROM users u WHERE e.account_id=$1 AND e.id=$2 AND e.version=$5 AND u.account_id=e.account_id AND u.id=e.user_id AND u.email=$6 RETURNING e.id`,
          [account, input.id, input.name.trim(), input.color, input.version, email],
        );
        if (!changed.rowCount) return reply(409);
        id = changed.rows[0].id;
        await db.query('DELETE FROM availability WHERE account_id=$1 AND employee_id=$2', [
          account,
          id,
        ]);
      } else {
        await db.query(
          "INSERT INTO users(account_id,email,active) VALUES ($1,$2,false) ON CONFLICT(account_id,email) DO NOTHING",
          [account, email],
        );
        const result = await db.query(
          'INSERT INTO employees(account_id,user_id,name,color) SELECT account_id,id,$3,$4 FROM users WHERE account_id=$1 AND email=$2 RETURNING id',
          [account, email, input.name.trim(), input.color],
        );
        id = result.rows[0].id;
      }
      await db.query(
        `INSERT INTO availability(account_id,employee_id,iso_day,start_min,end_min) SELECT $1::uuid,$2::uuid,day,start_min,end_min FROM jsonb_to_recordset($3::jsonb) AS x(day smallint,start_min smallint,end_min smallint)`,
        [
          account,
          id,
          JSON.stringify(
            input.shifts.map((s: { day: number; start: number; end: number }) => ({
              day: s.day,
              start_min: s.start,
              end_min: s.end,
            })),
          ),
        ],
      );
      if (
        edit &&
        (await db.query("SELECT to_regclass('appointment_items') AS items")).rows[0].items
      ) {
        const conflicts = await db.query(
          `SELECT 1 FROM appointment_items i JOIN companies c USING(account_id)
 JOIN appointments p ON p.account_id=i.account_id AND p.id=i.appointment_id
 WHERE i.account_id=$1 AND i.employee_id=$2 AND upper(i.period)>now() AND p.status IN ('scheduled','confirmed')
 AND NOT EXISTS(SELECT 1 FROM availability a WHERE a.account_id=i.account_id AND a.employee_id=i.employee_id
 AND a.iso_day=extract(isodow FROM lower(i.period) AT TIME ZONE c.timezone)
 AND tsrange(date_trunc('day',lower(i.period) AT TIME ZONE c.timezone)+a.start_min*interval '1 minute',
 date_trunc('day',lower(i.period) AT TIME ZONE c.timezone)+a.end_min*interval '1 minute','[)')
 @> tsrange(lower(i.period) AT TIME ZONE c.timezone,upper(i.period) AT TIME ZONE c.timezone,'[)')) LIMIT 1`,
          [account, id],
        );
        if (conflicts.rowCount) return reply(409, { reason: 'reservations' });
      }
      await db.query('COMMIT');
      return reply(edit ? 200 : 201, { id });
    } finally {
      try {
        await db.query('ROLLBACK');
      } finally {
        db.release();
      }
    }
  } catch (err) {
    return reply(['23505', '23P01', '23514'].includes((err as { code: string }).code) ? 409 : 503);
  } finally {
    await pool.end();
  }
}
export { handle as GET, handle as POST, handle as PATCH };

import { Pool } from '@neondatabase/serverless';
import { session } from '../server/session.js';
import { digest } from '../server/password.js';
import { uuid, valid, dateOk, type Booking } from '../server/booking.js';
const reply = (status: number, data: unknown = null) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const catalog = `SELECT s.id,s.description,s.price_cents,s.duration_min,
ARRAY(SELECT e.id FROM employees e JOIN users u ON (u.account_id,u.id)=(e.account_id,e.user_id)
 WHERE e.account_id=s.account_id AND u.active AND (s.assignment='any' OR EXISTS(
 SELECT FROM service_employees se WHERE se.account_id=e.account_id AND se.service_id=s.id AND se.employee_id=e.id))) AS team
FROM services s WHERE s.account_id=$1 AND s.active ORDER BY s.description`;
async function handle(req: Request) {
  const ctx = await session(req);
  if (!ctx) return reply(401);
  const a = ctx.accountId,
    u = ctx.userId,
    read = req.method === 'GET',
    edit = req.method === 'PATCH';
  if (!(await ctx.requirePermission(a, 'agenda', 'write'))) return reply(403);
  const list = await ctx.requirePermission(a, 'agenda', 'read');
  const create =
    (await ctx.requirePermission(a, 'clients', 'read')) &&
    (await ctx.requirePermission(a, 'services', 'read'));
  if ((edit && !list) || (!read && !edit && !create)) return reply(403);
  if (
    !read &&
    (req.headers.get('origin') !== new URL(req.url).origin ||
      req.headers.get('content-type')?.split(';')[0] !== 'application/json')
  )
    return reply(403);
  const data = read ? null : await req.json().catch(() => null);
  const date = new URL(req.url).searchParams.get('date');
  if (date !== null && !dateOk(date)) return reply(400);
  if (
    !read &&
    (edit
      ? !uuid(data?.id) ||
        !Number.isInteger(data.version) ||
        !['confirmed', 'completed', 'cancelled', 'no_show'].includes(data.status)
      : !valid(data))
  )
    return reply(400);
  if (!process.env['DATABASE_URL']) return reply(503);
  const pool = new Pool({ connectionString: process.env['DATABASE_URL'] });
  let step = 0;
  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await db.query('SET LOCAL ROLE agenda_app');
      await db.query("SELECT set_config('app.account_id',$1,true)", [a]);
      if (!read) await db.query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [a]);
      const {
        rows: [company],
      } = await db.query(
        "SELECT timezone,to_char(now() AT TIME ZONE timezone,'YYYY-MM-DD') AS today FROM companies WHERE account_id=$1",
        [a],
      );
      if (!company) return reply(422);
      if (read) {
        const clients = create
          ? (await db.query('SELECT id,name FROM clients WHERE account_id=$1 ORDER BY name', [a]))
              .rows
          : [];
        const team = create
          ? (await db.query('SELECT id,name FROM employees WHERE account_id=$1 ORDER BY name', [a]))
              .rows
          : [];
        const services = create ? (await db.query(catalog, [a])).rows : [];
        const appointments = list
          ? (
              await db.query(
                `SELECT p.id,p.status,p.version,to_char(p.starts_at AT TIME ZONE $2,'HH24:MI') AS time,
CASE WHEN $4 THEN c.name END AS client,
(SELECT string_agg(e.name,' → ' ORDER BY i.position) FROM appointment_items i JOIN employees e ON (e.account_id,e.id)=(i.account_id,i.employee_id) WHERE (i.account_id,i.appointment_id)=(p.account_id,p.id)) AS team
FROM appointments p JOIN clients c ON (p.account_id,p.client_id)=(c.account_id,c.id)
WHERE p.account_id=$1 AND (p.starts_at AT TIME ZONE $2)::date=$3 ORDER BY p.starts_at`,
                [
                  a,
                  company.timezone,
                  date ?? company.today,
                  await ctx.requirePermission(a, 'clients', 'read'),
                ],
              )
            ).rows
          : [];
        return reply(200, { ...company, clients, team, services, appointments, create });
      }
      if (edit) {
        const {
          rows: [row],
        } = await db.query(
          `UPDATE appointments SET status=$4,version=version+1 WHERE account_id=$1 AND id=$2 AND version=$3 AND status IN ('scheduled','confirmed') AND status<>$4 RETURNING version`,
          [a, data.id, data.version, data.status],
        );
        if (!row) return reply(409);
        if (data.status === 'cancelled')
          await db.query(
            'UPDATE appointment_items SET occupied=false WHERE account_id=$1 AND appointment_id=$2',
            [a, data.id],
          );
        await db.query(
          'INSERT INTO appointment_history(account_id,appointment_id,actor,version,status) VALUES($1,$2,$3,$4,$5)',
          [a, data.id, u, row.version, data.status],
        );
        await db.query('COMMIT');
        return reply(200, row);
      }
      const { requestId, items, clientId, date: day, start } = data as Booking;
      const fingerprint = digest(
        JSON.stringify([clientId, day, start, items.map((i) => [i.serviceId, i.employeeId])]),
      );
      const {
        rows: [previous],
      } = await db.query(
        'SELECT id,payload_hash FROM appointments WHERE account_id=$1 AND author=$2 AND request_id=$3',
        [a, u, requestId],
      );
      if (previous)
        return previous.payload_hash === fingerprint ? reply(200, { id: previous.id }) : reply(409);
      const {
        rows: [saved],
      } = await db.query(
        `INSERT INTO appointments(account_id,client_id,author,request_id,payload_hash,starts_at) SELECT $1,$2,$3,$4,$5,($6::date+$7::time) AT TIME ZONE $8 FROM clients WHERE account_id=$1 AND id=$2 RETURNING id`,
        [a, clientId, u, requestId, fingerprint, day, start, company.timezone],
      );
      if (!saved) return reply(422);
      const services = (await db.query(catalog, [a])).rows;
      let minutes = Number(start.slice(0, 2)) * 60 + Number(start.slice(3));
      for (const item of items) {
        step++;
        const service = services.find((s) => s.id === item.serviceId);
        if (!service?.team.includes(item.employeeId)) return reply(422, { step });
        const end = minutes + service.duration_min;
        if (end > 1440) return reply(422, { step });
        const {
          rows: [slot],
        } = await db.query(
          `WITH candidate AS (
SELECT tstzrange(($2::date+$3::integer*interval '1 minute') AT TIME ZONE $6,($2::date+$4::integer*interval '1 minute') AT TIME ZONE $6,'[)') AS span
FROM opening_hours h JOIN availability v USING(account_id,iso_day)
WHERE h.account_id=$1 AND v.employee_id=$5 AND h.iso_day=extract(isodow FROM $2::date)
AND h.start_min<=$3 AND h.end_min>=$4 AND v.start_min<=$3 AND v.end_min>=$4)
SELECT span::text,EXISTS(SELECT FROM blocks WHERE account_id=$1 AND (employee_id IS NULL OR employee_id=$5) AND period && span)
OR EXISTS(SELECT FROM appointment_items WHERE account_id=$1 AND employee_id=$5 AND occupied AND period && span) AS conflict FROM candidate`,
          [a, day, minutes, end, item.employeeId, company.timezone],
        );
        if (!slot) return reply(422, { step });
        if (slot.conflict) return reply(409, { step });
        await db.query(
          'INSERT INTO appointment_items(account_id,appointment_id,employee_id,service_id,position,description,duration_min,price_cents,period) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::tstzrange)',
          [
            a,
            saved.id,
            item.employeeId,
            service.id,
            step,
            service.description,
            service.duration_min,
            service.price_cents,
            slot.span,
          ],
        );
        minutes = end;
      }
      await db.query(
        "INSERT INTO appointment_history(account_id,appointment_id,actor,version,status) VALUES($1,$2,$3,1,'scheduled')",
        [a, saved.id, u],
      );
      await db.query('COMMIT');
      return reply(201, saved);
    } finally {
      try {
        await db.query('ROLLBACK');
      } finally {
        db.release();
      }
    }
  } catch (error) {
    return reply((error as { code?: string }).code === '23P01' ? 409 : 503, { step });
  } finally {
    await pool.end();
  }
}
export { handle as GET, handle as POST, handle as PATCH };

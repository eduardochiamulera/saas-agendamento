import { Pool } from '@neondatabase/serverless';
import { session } from '../server/company-access.js';
import { minutes, validate, type Company, type Slot } from '../src/company.js';
function reply(status: number, body: unknown = null) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}
function clock(value: number) {
  return (
    String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0')
  );
}
async function handle(req: Request) {
  const ctx = await session(req);
  if (!ctx) return reply(401);
  const id = ctx.accountId;
  const write = req.method === 'PUT';
  if (!id || !(await ctx.requirePermission(id, 'company', write ? 'write' : 'read')))
    return reply(403);
  let data: Company | undefined;
  if (write) {
    if (req.headers.get('origin') !== new URL(req.url).origin) return reply(403);
    const body = await req.json().catch(() => null);
    const error = validate(body);
    if (error) return reply(400, { error });
    data = body;
  }
  if (!process.env['DATABASE_URL']) return reply(503);
  const pool = new Pool({ connectionString: process.env['DATABASE_URL'] });
  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      await db.query('SET LOCAL ROLE agenda_app');
      await db.query("SELECT set_config('app.account_id',$1,true)", [id]);
      if (data) await db.query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [id]);
      const {
        rows: [current],
      } = await db.query(
        'SELECT version,cnpj,legal_name AS "legalName",email,phone,timezone FROM companies WHERE account_id=$1 FOR SHARE',
        [id],
      );
      if (!data) {
        const days: Slot[][] = Array.from({ length: 7 }, () => []);
        const { rows } = await db.query(
          'SELECT iso_day,start_min,end_min FROM opening_hours WHERE account_id=$1 ORDER BY start_min',
          [id],
        );
        for (const row of rows)
          days[row.iso_day - 1].push({ start: clock(row.start_min), end: clock(row.end_min) });
        await db.query('COMMIT');
        return reply(200, current ? { ...current, days } : null);
      }
      if ((current?.version ?? 0) !== data.version) {
        await db.query('ROLLBACK');
        return reply(409, { error: 'Outra pessoa salvou alterações. Recarregue para revisar.' });
      }
      const phone = data.phone.replace(/[() -]/g, '');
      await db.query(
        `INSERT INTO companies(account_id,cnpj,legal_name,email,phone,timezone,version)
VALUES ($1,$2,$3,$4,$5,$6,$7)
ON CONFLICT(account_id) DO UPDATE SET cnpj=excluded.cnpj, legal_name=excluded.legal_name,
email=excluded.email, phone=excluded.phone, timezone=excluded.timezone, version=excluded.version`,
        [
          id,
          data.cnpj.replace(/[./ -]/g, '').toUpperCase(),
          data.legalName.trim(),
          data.email,
          phone.startsWith('+') ? phone : '+' + (phone.length <= 11 ? '55' : '') + phone,
          data.timezone,
          data.version + 1,
        ],
      );
      await db.query('DELETE FROM opening_hours WHERE account_id=$1', [id]);
      const slots = data.days.flatMap((day, i) =>
        day.map((s) => ({ d: i + 1, a: minutes(s.start), b: minutes(s.end) })),
      );
      await db.query(
        'INSERT INTO opening_hours SELECT $1,d,a,b FROM jsonb_to_recordset($2::jsonb) AS t(d smallint,a smallint,b smallint)',
        [id, JSON.stringify(slots)],
      );
      await db.query('COMMIT');
      return reply(200, { version: data.version + 1 });
    } catch (error) {
      await db.query('ROLLBACK');
      if ((error as { code?: string }).code === '23514')
        return reply(409, {
          error:
            'O expediente conflita com a disponibilidade dos colaboradores. Revise as escalas.',
        });
      if ((error as { code?: string }).code === '23P01')
        return reply(409, { error: 'Conflito de horários. Revise a agenda antes de salvar.' });
      throw error;
    } finally {
      db.release();
    }
  } catch {
    return reply(503);
  } finally {
    await pool.end();
  }
}
export { handle as GET, handle as PUT };

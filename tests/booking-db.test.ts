import { it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { GET, POST, PATCH } from '../api/appointments';
let db: any;
let accountId: string;
let read = false;
let userId: string;
vi.mock('../server/session', () => ({
  session: async () => ({
    accountId,
    userId,
    requirePermission: async (_: string, r: string, a: string) => read,
  }),
}));
vi.mock('@neondatabase/serverless', () => ({
  Pool: class {
    connect() {
      return {
        query: async (sql: string, args: unknown[]) =>
          db.query(sql, args).catch((e: any) => {
            console.error(e.message);
            throw e;
          }),
        release() {},
      };
    }
    end() {}
  },
}));
it('isola contas, bloqueia conflitos, aceita adjacência e audita remoção', async () => {
  const path = process.env.PGLITE_DIR;
  const { PGlite } = await import(path ? path + '/index.js' : '@electric-sql/pglite');
  const { btree_gist } = await import(
    path ? path + '/contrib/btree_gist.js' : '@electric-sql/pglite/contrib/btree_gist'
  );
  db = new PGlite({ extensions: { btree_gist } });
  try {
    for (const file of [
      'access',
      'company',
      '003-employees',
      '004-services',
      '005-clients',
      '008-agenda',
      '009-blocks',
    ])
      await db.exec(readFileSync((process.env.BASE_SQL ?? 'db') + '/' + file + '.sql', 'utf8'));
    await db.exec(readFileSync('db/010-appointments.sql', 'utf8'));
    vi.stubEnv('DATABASE_URL', 'mock');
    const setup = async (slug: string) => {
      const {
        rows: [u],
      } = await db.query("SELECT * FROM bootstrap_account($1,'test@example.org','test')", [slug]);
      await db.query(
        "INSERT INTO companies VALUES($1,'test','test','test','test','America/Sao_Paulo',1)",
        [u.account_id],
      );
      await db.query('INSERT INTO opening_hours VALUES($1,1,540,720),($1,1,900,1080)', [
        u.account_id,
      ]);
      const {
        rows: [employee],
      } = await db.query(
        "INSERT INTO employees(account_id,user_id,name,color) VALUES($1,$2,'Test','#ABCDEF') RETURNING id",
        [u.account_id, u.user_id],
      );
      return { ...u, employeeId: employee.id };
    };
    const foreign = await setup('bravo');
    const local = await setup('alpha');
    accountId = local.account_id;
    userId = local.user_id;
    await db.query('INSERT INTO availability VALUES($1,$2,1,540,720)', [
      accountId,
      local.employeeId,
    ]);
    const clientId = (
      await db.query("INSERT INTO clients(account_id,name) VALUES($1,'Test') RETURNING id", [
        accountId,
      ])
    ).rows[0].id;
    const serviceId = (
      await db.query(
        "INSERT INTO services(account_id,description,duration_min,billing,assignment) VALUES($1,'Test',60,'open','any') RETURNING id",
        [accountId],
      )
    ).rows[0].id;
    const item = { serviceId, employeeId: local.employeeId };
    const input = {
      requestId: crypto.randomUUID(),
      date: '2030-01-07',
      start: '09:00',
      items: [item, item],
      clientId,
    };
    const request = (fields = {}, method = 'POST') =>
      new Request('https://example.org/api/appointments?date=2030-01-07', {
        method,
        headers: { origin: 'https://example.org', 'content-type': 'application/json' },
        body: JSON.stringify({ ...input, ...fields }),
      });
    expect((await POST(request())).status).toBe(403);
    read = true;
    expect(
      (await POST(request({ items: [item, { ...item, employeeId: foreign.employeeId }] }))).status,
    ).toBe(422);
    expect((await db.query('SELECT * FROM appointments')).rows).toHaveLength(0);
    await db.query(
      "INSERT INTO blocks(account_id,period) VALUES($1,'[2030-01-07 13:00+00,2030-01-07 14:00+00)')",
      [accountId],
    );
    expect((await POST(request())).status).toBe(409);
    expect((await db.query('SELECT * FROM appointment_items')).rows).toHaveLength(0);
    await db.query('DELETE FROM blocks WHERE account_id=$1', [accountId]);
    const saved = await POST(request());
    expect(saved.status).toBe(201);
    const { id } = await saved.json();
    expect((await POST(request())).status).toBe(200);
    expect((await POST(request({ requestId: crypto.randomUUID() }))).status).toBe(409);
    expect((await GET(new Request(request().url))).status).toBe(200);
    expect((await PATCH(request({ id, status: 'cancelled', version: 1 }, 'PATCH'))).status).toBe(
      200,
    );
    expect((await POST(request({ requestId: crypto.randomUUID() }))).status).toBe(201);
    expect((await db.query('SELECT * FROM appointment_history')).rows).toHaveLength(3);
  } finally {
    vi.unstubAllEnvs();
    await db.close();
  }
}, 30000);

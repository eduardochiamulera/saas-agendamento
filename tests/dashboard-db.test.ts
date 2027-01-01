import { it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { GET } from '../api/dashboard';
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
it('isola contas e conta visitas por início local sem duplicar itens', async () => {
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
    await db.exec(readFileSync((process.env.BASE_SQL ?? 'db') + '/010-appointments.sql', 'utf8'));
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
    const get = (query = '') => GET(new Request('https://example.org/api/dashboard' + query));
    expect((await get()).status).toBe(403);
    read = true;
    expect((await get('?from=2021-01-02&to=2021-01-01')).status).toBe(400);
    for (const slug of ['alpha', 'bravo']) {
      const local = await setup(slug);
      accountId = local.account_id;
      const client = (
        await db.query("INSERT INTO clients(account_id,name) VALUES($1,'Test') RETURNING id", [
          accountId,
        ])
      ).rows[0].id;
      const service = (
        await db.query(
          "INSERT INTO services(account_id,description,duration_min,billing,assignment) VALUES($1,'Test',10,'open','any') RETURNING id",
          [accountId],
        )
      ).rows[0].id;
      const appointment = (
        await db.query(
          "INSERT INTO appointments(account_id,client_id,starts_at,status) VALUES($1,$2,'2021-01-01 02:00+00','confirmed'),($1,$2,'2021-01-01 03:00+00','cancelled') RETURNING id",
          [accountId, client],
        )
      ).rows[0].id;
      await db.query(
        "INSERT INTO appointment_items(account_id,appointment_id,employee_id,service_id,position,description,duration_min,period) SELECT $1,$2,$3,$4,n,'Test',10,tstzrange('2021-01-01 02:00+00'::timestamptz+n*interval '10 minutes','2021-01-01 02:10+00'::timestamptz+n*interval '10 minutes') FROM generate_series(0,2) n",
        [accountId, appointment, local.employeeId, service],
      );
      await db.query(
        "INSERT INTO blocks(account_id,period) VALUES($1,'[2020-12-31 18:00+00,2020-12-31 19:00+00)')",
        [accountId],
      );
    }
    expect((await (await get()).json()).from.endsWith('-01')).toBe(true);
    const december = '?from=2020-12-01&to=2020-12-31';
    const response = await get(december);
    expect(response.headers.get('cache-control')).toContain('no-store');
    const summary = await response.json();
    expect(summary.total).toBe(1);
    expect(summary.counts).toEqual({
      confirmed: 1,
      completed: 0,
      scheduled: 0,
      no_show: 0,
      cancelled: 0,
    });
    await db.query("UPDATE companies SET timezone='America/Manaus' WHERE account_id=$1", [
      accountId,
    ]);
    expect((await (await get(december)).json()).total).toBe(2);
    expect((await (await get('?from=2021-01-01&to=2021-01-31')).json()).total).toBe(0);
  } finally {
    vi.unstubAllEnvs();
    await db.close();
  }
}, 30000);

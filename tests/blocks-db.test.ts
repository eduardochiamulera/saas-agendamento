import { it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { GET, POST, DELETE } from '../api/blocks';
let db: any;
let accountId: string;
let read = false;
let userId: string;
vi.mock('../server/session', () => ({
  session: async () => ({
    accountId,
    userId,
    requirePermission: async (_: string, r: string, a: string) =>
      r === 'agenda' && (a === 'write' || read),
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
    ])
      await db.exec(readFileSync((process.env.BASE_SQL ?? 'db') + '/' + file + '.sql', 'utf8'));
    await db.exec(readFileSync('db/009-blocks.sql', 'utf8'));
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
    const url = 'https://example.org/api/blocks?date=2030-01-07';
    const request = (data = {}, method = 'POST') =>
      new Request(url, {
        method,
        headers: { origin: 'https://example.org', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: '2030-01-07',
          start: '09:00',
          end: '10:00',
          employeeId: local.employeeId,
          ...data,
        }),
      });
    expect((await POST(request({ employeeId: foreign.employeeId }))).status).toBe(422);
    expect((await POST(request({ end: '16:00' }))).status).toBe(422);
    const saved = await POST(request());
    expect(saved.status).toBe(201);
    const { id } = await saved.json();
    expect((await POST(request({ employeeId: null, confirmAll: true }))).status).toBe(409);
    expect(
      (await POST(request({ start: '10:00', end: '12:00', employeeId: null, confirmAll: true })))
        .status,
    ).toBe(201);
    expect((await (await GET(new Request(url))).json()).blocks).toHaveLength(0);
    read = true;
    expect((await (await GET(new Request(url))).json()).blocks).toHaveLength(2);
    expect((await DELETE(request({ id, confirm: true }, 'DELETE'))).status).toBe(200);
    expect((await db.query('SELECT * FROM access_audit')).rows).toHaveLength(1);
  } finally {
    vi.unstubAllEnvs();
    await db.close();
  }
}, 30000);

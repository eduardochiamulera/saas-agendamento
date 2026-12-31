import { it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { GET } from '../api/agenda';
let db: any;
let accountId: string;
let read = false;
vi.mock('../server/session', () => ({
  session: async () => ({
    accountId,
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
it('nega escrita sem leitura e filtra período, conta, colaborador e bloqueio global', async () => {
  const path = process.env.PGLITE_DIR;
  const { PGlite } = await import(path ? path + '/index.js' : '@electric-sql/pglite');
  const { btree_gist } = await import(
    path ? path + '/contrib/btree_gist.js' : '@electric-sql/pglite/contrib/btree_gist'
  );
  db = new PGlite({ extensions: { btree_gist } });
  try {
    for (const file of ['access', 'company', '003-employees', '004-services', '005-clients'])
      await db.exec(readFileSync((process.env.BASE_SQL ?? 'db') + '/' + file + '.sql', 'utf8'));
    await db.exec(readFileSync('db/008-agenda.sql', 'utf8'));
    for (const slug of ['bravo', 'alpha']) {
      const {
        rows: [user],
      } = await db.query("SELECT * FROM bootstrap_account($1,'test@example.org','test')", [slug]);
      accountId = user.account_id;
      await db.query(
        "INSERT INTO companies VALUES($1,'test','test','test','test','America/Sao_Paulo',1)",
        [accountId],
      );
      await db.query(
        "INSERT INTO employees(account_id,user_id,name,color) VALUES($1,$2,'Test','#ABCDEF')",
        [accountId, user.user_id],
      );
      await db.query(
        "INSERT INTO blocks(account_id,period) VALUES($1,'[2026-02-01 02:00+00,2026-02-01 04:00+00)'),($1,'[2026-02-01 01:00+00,2026-02-01 03:00+00)')",
        [accountId],
      );
    }
    const emp = (await db.query('SELECT id FROM employees WHERE account_id=$1', [accountId]))
      .rows[0].id;
    const request = new Request(
      'https://example.org/api/agenda?from=2026-02-01&to=2026-02-02&employeeId=' + emp,
    );
    expect((await GET(request)).status).toBe(403);
    read = true;
    const result = await GET(request);
    expect(result.status).toBe(200);
    const body = await result.json();
    expect(body.team).toHaveLength(1);
    expect(body.events).toHaveLength(1);
    expect(body.events[0].parts[0].start).toBe('2026-01-31 23:00');
  } finally {
    await db.close();
  }
}, 30000);

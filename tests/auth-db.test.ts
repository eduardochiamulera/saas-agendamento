// Requires migration #6 and @electric-sql/pglite 0.6.4. Run with vitest after integration.
import { it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { POST, GET } from '../api/auth';
let db: any;
vi.mock('@neondatabase/serverless', () => ({
  Pool: class {
    connect() {
      return {
        query: async (sql: string, args: unknown[]) => {
          const result = await db.query(sql, args);
          return { ...result, rowCount: result.affectedRows ?? result.rows.length };
        },
        release() {},
      };
    }
    end() {}
  },
  neon:
    () =>
    async (strings: TemplateStringsArray, ...values: unknown[]) =>
      (await db.query(strings.join('$1'), values)).rows,
}));
it('isola contas, rejeita códigos expirados e reutilizados e revoga sessões', async () => {
  const { PGlite } = await import(process.env.PGLITE_PATH ?? '@electric-sql/pglite');
  db = new PGlite();
  vi.stubEnv('DATABASE_URL', 'mock');
  try {
    await db.exec(readFileSync(process.env.ACCESS_SQL ?? 'db/access.sql', 'utf8'));
    await db.exec(readFileSync('db/auth.sql', 'utf8'));
    const url = 'https://example.org/api/auth';
    const call = (action: string, fields = {}, cookie = '') =>
      POST(
        new Request(url, {
          method: 'POST',
          headers: { origin: 'https://example.org', 'Content-Type': 'application/json', cookie },
          body: JSON.stringify({
            action,
            email: 'admin@example.org',
            slug: 'alpha',
            password: 'test-password',
            ...fields,
          }),
        }),
      );
    const created = await call('create');
    expect(created.status).toBe(201);
    const { codes } = await created.json();
    expect((await call('create')).status).toBe(409);
    expect((await call('create', { slug: 'bravo' })).status).toBe(201);
    expect((await call('reset', { slug: 'bravo', code: codes[0] })).status).toBe(401);
    const login = await call('login');
    const cookie = login.headers.get('set-cookie')!;
    expect(cookie).toContain('HttpOnly');
    const current = () => GET(new Request(url, { headers: { cookie } }));
    expect((await (await current()).json()).admin).toBe(true);
    const temp = await call('issue', {}, cookie);
    expect(temp.status).toBe(200);
    await db.exec(
      "UPDATE auth_codes SET expires_at=now()-interval '1 minute' WHERE expires_at IS NOT NULL",
    );
    expect((await call('reset', { code: (await temp.json()).code })).status).toBe(401);
    expect((await call('reset', { code: codes[0], password: 'new-password' })).status).toBe(200);
    expect((await current()).status).toBe(401);
    expect((await call('reset', { code: codes[0] })).status).toBe(401);
    expect((await call('login')).status).toBe(401);
    expect((await call('login', { password: 'new-password' })).status).toBe(200);
  } finally {
    await db.close();
    vi.unstubAllEnvs();
  }
}, 30000);

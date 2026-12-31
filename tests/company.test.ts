import { it, expect, vi } from 'vitest';
import { GET, PUT } from '../api/company';
import { session } from '../server/company-access';
vi.mock('../server/company-access', () => ({ session: vi.fn() }));
const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('@neondatabase/serverless', () => ({
  Pool: class {
    connect() {
      return { query, release() {} };
    }
    end() {}
  },
}));
const url = 'https://example.org/api/company?account_id=other';
const admin = { accountId: 'account-a', requirePermission: async () => true };
it('denies anonymous and unauthorized requests', async () => {
  vi.mocked(session)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ ...admin, requirePermission: async () => false });
  expect((await GET(new Request(url))).status).toBe(401);
  expect((await GET(new Request(url))).status).toBe(403);
  expect(query).not.toHaveBeenCalled();
});
it('ignores client account and rolls back stale writes under account lock', async () => {
  vi.stubEnv('DATABASE_URL', 'mock');
  vi.mocked(session).mockResolvedValue(admin);
  query.mockResolvedValue({ rows: [{ version: 1 }] });
  const body = {
    accountId: 'other',
    cnpj: '04.252.011/0001-10',
    phone: '11999991111',
    email: 'a@example.org',
    legalName: 'Teste',
    version: 0,
    timezone: 'America/Sao_Paulo',
    days: Array(7).fill([]),
  };
  const result = await PUT(
    new Request(url, {
      method: 'PUT',
      body: JSON.stringify(body),
      headers: { origin: 'https://example.org', 'x-account-id': 'other' },
    }),
  );
  expect(result.status).toBe(409);
  expect(query).toHaveBeenNthCalledWith(4, expect.stringContaining('FOR UPDATE'), ['account-a']);
  expect(query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(JSON.stringify(query.mock.calls)).not.toContain('other');
});
it('preserva o expediente se a escala conflitar no commit', async () => {
  vi.stubEnv('DATABASE_URL', 'mock');
  vi.mocked(session).mockResolvedValue(admin);
  query.mockImplementation(async (sql: string) => {
    if (sql === 'COMMIT') throw { code: '23514' };
    return { rows: [] };
  });
  const body = {
    cnpj: '04.252.011/0001-10',
    phone: '11999991111',
    email: 'a@example.org',
    legalName: 'Teste',
    version: 0,
    timezone: 'America/Sao_Paulo',
    days: Array(7).fill([]),
  };
  const result = await PUT(
    new Request(url, {
      method: 'PUT',
      headers: { origin: 'https://example.org' },
      body: JSON.stringify(body),
    }),
  );
  expect(result.status).toBe(409);
  expect(query).toHaveBeenLastCalledWith('ROLLBACK');
  vi.unstubAllEnvs();
});

import { expect, it, vi } from 'vitest';
import { handle, requirePermission } from '../server/access';
import type { PoolClient } from '@neondatabase/serverless';
it('nega sem sessão, mesmo com identificação enviada', async () => {
  expect(
    (
      await handle(
        new Request('https://example.org/api/groups', { headers: { 'x-account-id': 'fake' } }),
        'groups',
      )
    ).status,
  ).toBe(401);
});
it('combina concessões, separa escrita de leitura e consulta revogação na próxima requisição', async () => {
  const query = vi
    .fn()
    .mockResolvedValue({ rows: [{ permission: 'agenda.write' }, { permission: 'clients.read' }] });
  const db = { query } as unknown as PoolClient;
  expect(await requirePermission(db, 'a', 'u', 'agenda', 'read')).toBe(false);
  expect(await requirePermission(db, 'a', 'u', 'clients', 'write')).toBe(false);
  expect(await requirePermission(db, 'a', 'u', 'agenda', 'write')).toBe(true);
  expect(await requirePermission(db, 'a', 'u', 'clients', 'read')).toBe(true);
  expect(await requirePermission(db, 'a', 'u', 'groups', 'read')).toBe(false);
  query.mockResolvedValue({ rows: [] });
  expect(await requirePermission(db, 'a', 'u', 'agenda', 'write')).toBe(false);
  query.mockResolvedValue({ rows: [{ system_admin: true }] });
  expect(await requirePermission(db, 'a', 'u', 'groups', 'write')).toBe(true);
});

import { it, expect, vi } from 'vitest';
import { GET, POST } from '../api/auth';
import { hash, verify, token, digest } from '../server/password';
import { session, sessionDigest } from '../server/session';
it('valida Argon2id com salts independentes e nega equivalência com senha errada', async () => {
  const first = await hash('example-password');
  expect(first).not.toEqual(await hash('example-password'));
  expect(await verify('example-password', first)).toBe(true);
  expect(await verify('other-password', first)).toBe(false);
  expect(await verify('example-password', null)).toBe(false);
});
it('ignora identificadores externos e cookies inválidos', async () => {
  const req = new Request('https://example.org/api/auth?accountId=A', {
    headers: { cookie: '__Host-agenda=short', 'x-account-id': 'A' },
  });
  expect(await session(req)).toBeNull();
  expect((await POST(req)).status).toBe(403);
  const value = token();
  expect(
    sessionDigest(new Request(req.url, { headers: { cookie: '__Host-agenda=' + value } })),
  ).toBe(digest(value));
});

vi.mock('@neondatabase/serverless', () => ({
  neon: () => async () => {
    throw new Error('offline');
  },
}));

it('distingue ausência de sessão de indisponibilidade na consulta ao banco', async () => {
  const url = 'https://example.org/api/auth';
  vi.stubEnv('DATABASE_URL', 'mock');
  try {
    expect((await GET(new Request(url))).status).toBe(401);
    const req = new Request(url, { headers: { cookie: '__Host-agenda=' + token() } });
    const failure = await GET(req);
    expect(failure.status).toBe(503);
    expect(await failure.json()).toBeNull();
  } finally {
    vi.unstubAllEnvs();
  }
});

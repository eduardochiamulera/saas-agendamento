// Conta sintética exclusiva de preview, sem compromissos pré-existentes no horário.
import assert from 'node:assert/strict';
const { PREVIEW_URL, PREVIEW_COOKIE, TEST_APPOINTMENT, TEST_BLOCK } = process.env;
assert.ok(PREVIEW_COOKIE && PREVIEW_URL && TEST_APPOINTMENT && TEST_BLOCK);
const origin = new URL(PREVIEW_URL).origin;
assert.match(origin, /^https:\/\/saas-agendamento-[\w-]+-eduardo-c82a\.vercel\.app$/);
const post = (path, body) =>
  fetch(origin + '/api/' + path, {
    method: 'POST',
    headers: { origin, cookie: PREVIEW_COOKIE, 'content-type': 'application/json' },
    redirect: 'error',
    body,
  });
const results = await Promise.all([
  post('appointments', TEST_APPOINTMENT),
  post('blocks', JSON.stringify({ ...JSON.parse(TEST_BLOCK), employeeId: null, confirmAll: true })),
]);
assert.equal(results.filter((r) => r.ok).length, 1);
assert.equal(results.filter((r) => r.status === 409).length, 1);

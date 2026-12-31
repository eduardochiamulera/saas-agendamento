// Execute somente no preview com conta descartável. Mantém um registro de teste.
import assert from 'node:assert/strict';
const { PREVIEW_URL, TEST_COOKIE, TEST_PHONE } = process.env;
const origin = new URL(PREVIEW_URL).origin;
if (
  !origin.startsWith('https://saas-agendamento-') ||
  !origin.endsWith('.vercel.app') ||
  !TEST_COOKIE ||
  !TEST_PHONE
)
  throw Error('Configure preview, sessão de teste e telefone sintético exclusivo.');
const create = () =>
  fetch(origin + '/api/clients', {
    method: 'POST',
    redirect: 'error',
    headers: { Origin: origin, Cookie: TEST_COOKIE, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Cliente de teste', phone: TEST_PHONE }),
  }).then((r) => r.status);
assert.deepEqual((await Promise.all([create(), create()])).sort(), [201, 409]);

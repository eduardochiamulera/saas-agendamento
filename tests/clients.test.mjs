import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize } from '../server/client.ts';
for (const [name, data] of [
  ['nome vazio', { name: ' ' }],
  ['email', { email: 'a@@a.br' }],
  ['repetido', { cpf: '11111111111' }],
  ['dígito inválido', { cpf: '12345678900' }],
  ['DDD', { phone: '20999999999' }],
  ['prefixo', { phone: '+5411999999999' }],
])
  test(name, () => assert.equal(normalize({ name: 'Teste', ...data }), null));
test('máscaras e nulos', () =>
  assert.deepEqual(
    normalize({ name: ' Teste ', cpf: '123.456.789-09', phone: '(11) 90000-0000', notes: '' }),
    { name: 'Teste', cpf: '12345678909', phone: '+5511900000000', email: null, notes: null },
  ));
test('mesma normalização', () =>
  assert.equal(
    normalize({ name: 'Teste', phone: '+55 11 90000-0000' }).phone,
    normalize({ name: 'Teste', phone: '11900000000' }).phone,
  ));

import test from 'node:test';
import assert from 'node:assert/strict';
import { valid } from '../server/catalog.ts';
const id = '00000000-0000-0000-0000-000000000001';
const s = {
  description: 'Corte',
  durationMin: 90,
  billing: 'open',
  priceCents: null,
  assignment: 'any',
  employees: [],
};
for (const [name, v, ok] of [
  ['aberto', {}, true],
  ['duração zero', { durationMin: 0 }, false],
  ['preço indevido', { priceCents: 50 }, false],
  ['fixo sem preço', { billing: 'fixed' }, false],
  ['fixo', { billing: 'fixed', priceCents: 0 }, true],
  ['fração de centavo', { billing: 'fixed', priceCents: 0.1 }, false],
  ['específico vazio', { assignment: 'specific' }, false],
  ['vínculo', { assignment: 'specific', employees: [id] }, true],
  ['duplicado', { assignment: 'specific', employees: [id, id] }, false],
])
  test(name, () => assert.equal(valid({ ...s, ...v }, false), ok));

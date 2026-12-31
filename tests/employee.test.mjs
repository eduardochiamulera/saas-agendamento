import test from 'node:test';
import assert from 'node:assert/strict';
import { validSchedule } from '../server/employee.ts';
const wed = (start, end) => ({ day: 3, start: start * 60, end: end * 60 });
const hours = [wed(9, 12), wed(15, 18)];
for (const [name, input, expected] of [
  ['intervalos adjacentes e fechamento', [wed(9, 10), wed(10, 12), wed(15, 18)], true],
  ['indisponível', [], true],
  ['almoço', [wed(11, 16)], false],
  ['sobreposição', [wed(9, 11), wed(10, 12)], false],
  ['dia fechado', [{ ...wed(10, 11), day: 1 }], false],
  ['ordem', [wed(10, 9)], false],
  ['conta sem expediente', [wed(10, 11)], false, []],
])
  test(name, () =>
    assert.equal(validSchedule(input, name === 'conta sem expediente' ? [] : hours), expected),
  );

import { it, expect } from 'vitest';
import { valid } from '../server/block';
const entry = {
  employeeId: null,
  confirmAll: true,
  date: '2028-02-29',
  start: '09:00',
  end: '10:00',
};
it('requer confirmação de bloqueio geral', () => {
  expect(valid(entry)).toBe(true);
  expect(valid({ ...entry, confirmAll: false })).toBe(false);
  expect(valid({ ...entry, employeeId: 'other' })).toBe(false);
});
it('nega datas e intervalos inválidos', () => {
  expect(valid({ ...entry, date: '2027-02-29' })).toBe(false);
  expect(valid({ ...entry, end: '09:00' })).toBe(false);
  expect(valid({ ...entry, start: '25:00' })).toBe(false);
});

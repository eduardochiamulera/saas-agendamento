import { expect, it } from 'vitest';
import { valid } from '../server/booking';
const step = { serviceId: crypto.randomUUID(), employeeId: crypto.randomUUID() };
const input = {
  date: '2030-01-07',
  start: '09:00',
  requestId: crypto.randomUUID(),
  clientId: crypto.randomUUID(),
  items: [step, step],
};
it('permite o mesmo colaborador em duas etapas', () => expect(valid(input)).toBe(true));
it('recusa data inválida, etapa ausente e duração da lista excessiva', () => {
  expect(valid({ ...input, date: '2030-02-30' })).toBe(false);
  expect(valid({ ...input, items: [] })).toBe(false);
  expect(valid({ ...input, items: Array(51).fill(step) })).toBe(false);
});

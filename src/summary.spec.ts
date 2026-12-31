import { validRange } from './summary';
it('aceita mês padrão e um dia inclusivo', () => {
  expect(validRange(null, null)).toBe(true);
  expect(validRange('2024-02-29', '2024-02-29')).toBe(true);
});
it('recusa datas impossíveis, invertidas e incompletas', () => {
  expect(validRange('2023-02-29', '2023-03-01')).toBe(false);
  expect(validRange('2026-02-01', '2026-01-31')).toBe(false);
  expect(validRange(null, '2026-01-31')).toBe(false);
});

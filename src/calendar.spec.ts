import { move, range, valid } from './calendar';
it('preserva o dia até o limite do mês', () =>
  expect(move('2024-01-31', 'month', 1)).toBe('2024-02-29'));
it('vira o ano na semana de segunda a domingo', () =>
  expect(range('2025-01-01', 'week').from).toBe('2024-12-30'));
it('rejeita períodos inválidos e longos', () => {
  expect(valid('2025-02-29', '2025-03-01')).toBe(false);
  expect(valid('2025-01-01', '2025-03-01')).toBe(false);
  expect(valid('2025-01-01', '2025-02-01')).toBe(true);
});

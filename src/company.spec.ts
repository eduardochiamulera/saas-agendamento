import { validate, type Company } from './company';
const input: Company = {
  cnpj: '04.252.011/0001-10',
  phone: '(11) 99999-1111',
  email: 'teste@example.org',
  legalName: 'Teste',
  version: 0,
  timezone: 'America/Sao_Paulo',
  days: [
    [],
    [],
    [
      { start: '09:00', end: '12:00' },
      { start: '15:00', end: '18:00' },
    ],
    [],
    [],
    [],
    [],
  ],
};
it('aceita pausas e dias fechados', () => expect(validate(input)).toBe(''));
for (const field of ['cnpj', 'phone', 'timezone', 'email'])
  it('rejeita ' + field, () =>
    expect(validate({ ...input, [field]: 'Europe/London' })).toBeTruthy(),
  );
for (const [start, end, valid] of [
  ['12:00', '15:00', true],
  ['11:00', '15:00', false],
  ['13:00', '12:00', false],
  ['13:00', '13:00', false],
] as const)
  it(start + ' a ' + end, () => {
    const days = structuredClone(input.days);
    days[2].push({ start, end });
    expect(validate({ ...input, days }) === '').toBe(valid);
  });

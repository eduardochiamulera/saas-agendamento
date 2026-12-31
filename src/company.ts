export const zones =
  'Noronha Belem Fortaleza Recife Araguaina Maceio Bahia Sao_Paulo Campo_Grande Cuiaba Santarem Porto_Velho Boa_Vista Manaus Eirunepe Rio_Branco'
    .split(' ')
    .map((s) => 'America/' + s);
export type Slot = { start: string; end: string };
export type Company = {
  cnpj: string;
  legalName: string;
  email: string;
  phone: string;
  timezone: string;
  version: number;
  days: Slot[][];
};
function validCnpj(value: string) {
  const code = value.replace(/[./ -]/g, '').toUpperCase();
  if (!/^[A-Z0-9]{12}\d{2}$/.test(code) || /^(.)\1+$/.test(code)) return false;
  for (const length of [12, 13]) {
    let sum = 0;
    for (let i = 0; i < length; i++)
      sum += (code.charCodeAt(i) - 48) * (2 + ((length - i - 1) % 8));
    if (((11 - (sum % 11)) % 11) % 10 !== Number(code[length])) return false;
  }
  return true;
}
export function minutes(time: string) {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}
export function validate(data: Company): string {
  if (
    !data ||
    !Number.isSafeInteger(data.version) ||
    data.version < 0 ||
    ![data.cnpj, data.legalName, data.email, data.phone, data.timezone].every(
      (x) => typeof x === 'string' && x.trim() && x.length <= 254,
    )
  )
    return 'Preencha todos os campos.';
  if (!validCnpj(data.cnpj)) return 'CNPJ inválido.';
  if (
    !/^(?:\+?55)?(?:1[1-9]|2[12478]|3[1-578]|4[1-69]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])(?:9\d{8}|[2-5]\d{7})$/.test(
      data.phone.replace(/[() -]/g, ''),
    )
  )
    return 'Telefone brasileiro inválido.';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email)) return 'E-mail inválido.';
  if (!zones.includes(data.timezone)) return 'Escolha um fuso brasileiro.';
  if (!Array.isArray(data.days) || data.days.length !== 7) return 'Semana inválida.';
  for (const day of data.days) {
    if (!Array.isArray(day) || day.length > 1440) return 'Dia inválido.';
    const valid = (x: string) => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
    if (
      day.some((s) => !valid(s?.start) || !(valid(s?.end) || s.end === '24:00') || s.start >= s.end)
    )
      return 'Informe início e fim válidos em HH:mm.';
    let end = '';
    for (const slot of [...day].sort((a, b) => a.start.localeCompare(b.start))) {
      if (slot.start < end) return 'Há horários sobrepostos.';
      end = slot.end;
    }
  }
  return '';
}

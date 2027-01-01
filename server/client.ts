export interface Client {
  name: string;
  email?: string | null;
  cpf?: string | null;
  phone?: string | null;
  notes?: string | null;
  id?: string;
  version?: number;
}
export const uuid = (v: unknown) =>
  typeof v === 'string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
function validCpf(cpf: string) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return false;
  for (const length of [9, 10]) {
    const sum = [...cpf.slice(0, length)].reduce(
      (total, digit, index) => total + Number(digit) * (length + 1 - index),
      0,
    );
    if (((sum * 10) % 11) % 10 !== Number(cpf[length])) return false;
  }
  return true;
}
export function normalize(v: Client, edit = false) {
  if (
    !v ||
    typeof v.name !== 'string' ||
    !v.name.trim() ||
    v.name.length > 160 ||
    [v.email, v.cpf, v.phone, v.notes].some((x) => x != null && typeof x !== 'string') ||
    (edit &&
      (!uuid(v.id) ||
        !v.version ||
        !Number.isInteger(v.version) ||
        v.version < 1 ||
        v.version > 2147483647))
  )
    return null;
  const email = v.email?.trim() || null,
    notes = v.notes?.trim() || null;
  if (
    (email && (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) ||
    (notes && notes.length > 2000)
  )
    return null;
  const cpf = v.cpf?.trim() ? v.cpf.replace(/[. -]/g, '') : null;
  if (cpf !== null && !validCpf(cpf)) return null;
  const raw = v.phone?.trim() ? v.phone.replace(/[() -]/g, '') : null;
  if (
    raw !== null &&
    !/^(?:\+?55)?(?:1[1-9]|2[12478]|3[1-578]|4[1-69]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])(?:9\d{8}|[2-5]\d{7})$/.test(
      raw,
    )
  )
    return null;
  const phone = raw ? '+55' + (raw.length > 11 ? raw.replace(/^\+?55/, '') : raw) : null;
  return { name: v.name.trim(), email, cpf, phone, notes };
}

export const uuid = (v: unknown) =>
  typeof v === 'string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
export interface Service {
  description: string;
  durationMin: number;
  billing: 'fixed' | 'open';
  priceCents: number | null;
  assignment: 'specific' | 'any';
  employees: string[];
  id?: string;
  version?: number;
}
const integer = (n: number) => Number.isInteger(n) && n >= 0 && n <= 2147483647;
export function valid(v: Service, edit: boolean) {
  return (
    !!v &&
    typeof v.description === 'string' &&
    v.description.trim().length > 0 &&
    v.description.length <= 240 &&
    integer(v.durationMin) &&
    v.durationMin > 0 &&
    ((v.billing === 'fixed' && v.priceCents !== null && integer(v.priceCents)) ||
      (v.billing === 'open' && v.priceCents === null)) &&
    Array.isArray(v.employees) &&
    v.employees.every(uuid) &&
    new Set(v.employees).size === v.employees.length &&
    ((v.assignment === 'any' && !v.employees.length) ||
      (v.assignment === 'specific' && v.employees.length > 0)) &&
    (!edit || (uuid(v.id) && !!v.version && integer(v.version)))
  );
}

export const uuid = (v: unknown) =>
  typeof v === 'string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
export const dateOk = (d: unknown) =>
  typeof d === 'string' &&
  /^[12]\d{3}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
const time = (v: unknown) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export function valid(v: Record<string, unknown>) {
  return (
    dateOk(v?.['date']) &&
    time(v['start']) &&
    (time(v['end']) || v['end'] === '24:00') &&
    String(v['start']) < String(v['end']) &&
    (uuid(v['employeeId']) || (v['employeeId'] === null && v['confirmAll'] === true)) &&
    (v['reason'] === undefined || (typeof v['reason'] === 'string' && v['reason'].length <= 300))
  );
}

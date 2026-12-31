export const uuid = (v: unknown) =>
  typeof v === 'string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
export const dateOk = (d: unknown) =>
  typeof d === 'string' &&
  /^[12]\d{3}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
export type Step = { serviceId: string; employeeId: string };
export type Booking = {
  date: string;
  start: string;
  clientId: string;
  requestId: string;
  items: Step[];
};
export function valid(v: Booking) {
  return (
    uuid(v?.clientId) &&
    uuid(v.requestId) &&
    dateOk(v.date) &&
    typeof v.start === 'string' &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(v.start) &&
    Array.isArray(v.items) &&
    v.items.length > 0 &&
    v.items.length <= 50 &&
    v.items.every((s) => uuid(s?.employeeId) && uuid(s?.serviceId))
  );
}

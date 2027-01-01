export type View = 'month' | 'week' | 'day';
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export function add(date: string, n: number) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}
export function move(date: string, view: View, n: number) {
  if (view !== 'month') return add(date, n * (view === 'day' ? 1 : 7));
  const day = Number(date.slice(8));
  const d = new Date(date);
  d.setUTCMonth(d.getUTCMonth() + n + 1, 0);
  d.setUTCDate(Math.min(day, d.getUTCDate()));
  return iso(d);
}
export function range(date: string, view: View) {
  const from =
    view === 'month'
      ? date.slice(0, 8) + '01'
      : view === 'week'
        ? add(date, -((new Date(date).getUTCDay() + 6) % 7))
        : date;
  const to = move(from, view, 1);
  return {
    from,
    to,
    days: Array.from({ length: (Date.parse(to) - Date.parse(from)) / 86400000 }, (_, i) =>
      add(from, i),
    ),
  };
}
export function valid(from: string, to: string) {
  return (
    [from, to].every(
      (v) =>
        /^[12]\d{3}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && iso(new Date(v)) === v,
    ) &&
    from < to &&
    Date.parse(to) - Date.parse(from) <= 31 * 86400000
  );
}

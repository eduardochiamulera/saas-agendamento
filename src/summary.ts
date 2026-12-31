export const statuses = ['scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'] as const;
export type Status = (typeof statuses)[number];
export interface Summary {
  timezone: string;
  from: string;
  to: string;
  counts: Record<Status, number>;
  total: number;
}
export function validRange(from: string | null, to: string | null) {
  if (from === null && to === null) return true;
  return (
    from !== null &&
    to !== null &&
    from <= to &&
    [from, to].every(
      (v) =>
        /^[1-9]\d{3}-\d\d-\d\d$/.test(v) &&
        Number.isFinite(Date.parse(v)) &&
        new Date(v).toISOString().slice(0, 10) === v,
    )
  );
}

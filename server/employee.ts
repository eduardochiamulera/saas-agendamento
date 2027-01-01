export interface Shift {
  day: number;
  start: number;
  end: number;
}
export function validSchedule(shifts: Shift[], hours: Shift[]) {
  return (
    Array.isArray(shifts) &&
    shifts.length <= 10080 &&
    shifts.every(
      (s, i) =>
        s &&
        [s.day, s.start, s.end].every(Number.isInteger) &&
        s.day >= 1 &&
        s.day <= 7 &&
        s.start >= 0 &&
        s.end <= 1440 &&
        s.start < s.end &&
        hours.some((h) => h.day === s.day && h.start <= s.start && h.end >= s.end) &&
        !shifts
          .slice(0, i)
          .some((other) => other.day === s.day && other.start < s.end && s.start < other.end),
    )
  );
}

/** A calendar day in the user's own time zone, written "YYYY-MM-DD". */
export type DayKey = string;

const pad = (n: number): string => String(n).padStart(2, "0");

export function dayKey(date: Date): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `month` is zero-based, as in `Date`. */
export function dayKeyOf(year: number, month: number, day: number): DayKey {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

export function dateOf(key: DayKey): Date {
  const [year = 1970, month = 1, day = 1] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

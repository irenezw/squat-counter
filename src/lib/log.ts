import { dayKeyOf, type DayKey } from "./dates";

/** Squats added per tap. */
export const STEP = 10;

/** Squats per day. Days with no squats have no entry. */
export type SquatLog = Readonly<Record<DayKey, number>>;

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** Keeps only well-formed days with a positive count, from data of unknown shape. */
export function cleanLog(input: unknown): SquatLog {
  const out: Record<DayKey, number> = {};
  if (input && typeof input === "object") {
    for (const [key, value] of Object.entries(input)) {
      const count = Number(value);
      if (DAY_KEY.test(key) && Number.isFinite(count) && count > 0) out[key] = Math.round(count);
    }
  }
  return out;
}

export function sortLog(log: SquatLog): SquatLog {
  return Object.fromEntries(Object.entries(log).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

export function sameLog(a: SquatLog, b: SquatLog): boolean {
  return JSON.stringify(sortLog(a)) === JSON.stringify(sortLog(b));
}

/** Adds `delta` (which may be negative) to one day, never going below zero. */
export function addToDay(log: SquatLog, key: DayKey, delta: number): SquatLog {
  const next: Record<DayKey, number> = { ...log };
  const count = Math.max(0, (log[key] ?? 0) + delta);
  if (count > 0) next[key] = count;
  else delete next[key];
  return next;
}

/** Sets a day's exact count: rounded, never negative. Zero (or junk) removes the day. */
export function setDay(log: SquatLog, key: DayKey, count: number): SquatLog {
  const next: Record<DayKey, number> = { ...log };
  const rounded = Math.round(count);
  if (Number.isFinite(rounded) && rounded > 0) next[key] = rounded;
  else delete next[key];
  return next;
}

/**
 * Combines the saved file with counts held in the window before the file was loaded.
 * The file wins, except on days the user changed in this visit (`touched`).
 */
export function mergeLogs(file: SquatLog, local: SquatLog, touched: Iterable<DayKey>): SquatLog {
  const merged: Record<DayKey, number> = { ...local, ...file };
  for (const key of touched) {
    const count = local[key];
    if (count) merged[key] = count;
    else delete merged[key];
  }
  return merged;
}

/** Which drawing frame to show: one step per tap, holding on the last frame. */
export function frameIndex(count: number, frameCount: number): number {
  return Math.min(frameCount - 1, Math.floor(count / STEP));
}

export interface CalendarDay {
  key: DayKey;
  day: number;
  count: number;
  isToday: boolean;
  isFuture: boolean;
}

export interface MonthView {
  /** Empty cells before the 1st, for a week that starts on Sunday. */
  leadingBlanks: number;
  days: CalendarDay[];
  total: number;
  activeDays: number;
  max: number;
}

/** `month` is zero-based, as in `Date`. */
export function monthView(log: SquatLog, year: number, month: number, today: DayKey): MonthView {
  const length = new Date(year, month + 1, 0).getDate();
  const days: CalendarDay[] = [];
  let total = 0;
  let activeDays = 0;
  let max = 0;
  for (let day = 1; day <= length; day++) {
    const key = dayKeyOf(year, month, day);
    const count = log[key] ?? 0;
    total += count;
    if (count > 0) activeDays++;
    max = Math.max(max, count);
    days.push({ key, day, count, isToday: key === today, isFuture: key > today });
  }
  return { leadingBlanks: new Date(year, month, 1).getDay(), days, total, activeDays, max };
}

// ---- the log file ----

export interface LogFile {
  log: SquatLog;
  /** True once counts from the earlier account-based version have been moved into the file. */
  accountImported: boolean;
}

export function serializeLogFile({ log, accountImported }: LogFile): string {
  return `${JSON.stringify({ app: "Squat Counter", version: 1, accountImported, days: sortLog(log) }, null, 2)}\n`;
}

// ---- backups (the Export and Import buttons) ----

/** The downloadable backup: the log file's shape, without the desktop-only flag. */
export function serializeExport(log: SquatLog): string {
  return `${JSON.stringify({ app: "Squat Counter", version: 1, days: sortLog(log) }, null, 2)}\n`;
}

/**
 * Reads counts from a backup, the desktop log file, or a bare `{"2026-12-02": 40}` map.
 * Returns null when the text is not JSON; a readable file with no counts gives `{}`.
 */
export function parseImport(text: string): SquatLog | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") return null;
    const { days } = parsed as { days?: unknown };
    return cleanLog(days && typeof days === "object" ? days : parsed);
  } catch {
    return null;
  }
}

/** Takes the higher count for each day, so an import can add squats but never lose any. */
/** The days whose counts differ between two logs, sorted. */
export function diffDays(a: SquatLog, b: SquatLog): DayKey[] {
  const days = new Set([...Object.keys(a), ...Object.keys(b)] as DayKey[]);
  return [...days].filter((day) => (a[day] ?? 0) !== (b[day] ?? 0)).sort();
}

export function maxMerge(a: SquatLog, b: SquatLog): SquatLog {
  const out: Record<DayKey, number> = { ...a };
  for (const [day, count] of Object.entries(b)) out[day] = Math.max(out[day] ?? 0, count);
  return out;
}

/** Returns null when the text is not a readable log file. */
export function parseLogFile(text: string): LogFile | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") return null;
    const { days, accountImported } = parsed as { days?: unknown; accountImported?: unknown };
    return { log: cleanLog(days), accountImported: accountImported === true };
  } catch {
    return null;
  }
}

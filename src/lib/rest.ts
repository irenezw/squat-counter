/** The rest timer: how long since the last set, and whether a reminder is due. */

export interface RestState {
  /** Whole minutes since the last set, or null when no set has been timed. */
  minutes: number | null;
  /** True once the rest has reached the reminder time. */
  due: boolean;
  /** "just now", "12 min ago", "1 h 35 min ago"; empty when no set has been timed. */
  label: string;
}

export function restState(lastSetAt: number | null, now: number, remindMinutes: number): RestState {
  if (lastSetAt === null) return { minutes: null, due: false, label: "" };
  const minutes = Math.max(0, Math.floor((now - lastSetAt) / 60000));
  return { minutes, due: remindMinutes > 0 && minutes >= remindMinutes, label: sinceLabel(minutes) };
}

export function sinceLabel(minutes: number): string {
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours} h ${rest} min ago` : `${hours} h ago`;
}

// ---- stored on this device only: when the last set was done, and the reminder choice ----

const LAST_SET_KEY = "squat-last-set-v1";
const REMIND_KEY = "squat-remind-v1";

export function loadLastSet(): number | null {
  try {
    const value = Number(localStorage.getItem(LAST_SET_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function saveLastSet(at: number): void {
  try {
    localStorage.setItem(LAST_SET_KEY, String(at));
  } catch {
    // The timer still works for this visit.
  }
}

export function loadRemind(): number {
  try {
    const value = Number(localStorage.getItem(REMIND_KEY));
    return Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
  } catch {
    return 0;
  }
}

export function saveRemind(minutes: number): void {
  try {
    localStorage.setItem(REMIND_KEY, String(minutes));
  } catch {
    // Ignored for the same reason.
  }
}

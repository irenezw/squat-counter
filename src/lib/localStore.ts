import { cleanLog, type SquatLog } from "./log";

/**
 * Browser storage. In a browser this is the only copy; in the desktop app it holds counts
 * only until the log file takes over. Storage can be missing or throw, so every call is guarded.
 */
const KEY = "squat-log-v1";

export function loadLocal(): SquatLog {
  try {
    return cleanLog(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
  } catch {
    return {};
  }
}

export function saveLocal(log: SquatLog): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(log));
  } catch {
    // Nothing to do: the counts stay in memory for this visit.
  }
}

export function clearLocal(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Ignored for the same reason.
  }
}

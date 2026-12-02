import { getAccountDb, getAccountUser } from "./claude";
import { cleanLog, type SquatLog } from "./log";

/**
 * One-time migration. The first version of this app saved counts to the user's Claude
 * account; this reads that copy so it can be moved into the log file.
 *
 * Returns null when the account can't be reached (try again on a later launch).
 */
export interface AccountCopy {
  log: SquatLog;
  /** Deletes the account copy. Call only after the file is known to hold these counts. */
  remove(): Promise<void>;
}

export async function readAccountCopy(): Promise<AccountCopy | null> {
  try {
    const [db, user] = await Promise.all([getAccountDb(), getAccountUser()]);
    const id = await user?.id();
    if (!db || !id) return null;
    const doc = db.collection(`data/users/${id}`).doc("squats");
    return { log: cleanLog(unwrap(await doc.get())?.days), remove: () => doc.delete() };
  } catch {
    return null;
  }
}

/** A read may hand back the stored object itself or a snapshot wrapping it. */
function unwrap(snapshot: unknown): { days?: unknown } | undefined {
  if (!snapshot || typeof snapshot !== "object") return undefined;
  const { data } = snapshot as { data?: unknown };
  const value = typeof data === "function" ? (data as () => unknown).call(snapshot) : (data ?? snapshot);
  return value && typeof value === "object" ? (value as { days?: unknown }) : undefined;
}

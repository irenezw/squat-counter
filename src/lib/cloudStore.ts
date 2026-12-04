import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { DayKey } from "./dates";
import { cleanLog, type SquatLog } from "./log";
import { cloudConfigured, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabaseConfig";

/**
 * The Supabase side of the log: one `squat_days` row per (user, day), guarded by
 * row-level security (see supabase/schema.sql). Day keys match Postgres `date`
 * serialization ("2026-12-02"), so they pass through unchanged.
 */
const TABLE = "squat_days";

let client: SupabaseClient | null = null;

/** The shared client, or null when the project isn't configured. */
export function getSupabase(): SupabaseClient | null {
  if (!cloudConfigured) return null;
  client ??= createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  return client;
}

function fail(message: string): never {
  throw new Error(message);
}

/** Reads the signed-in user's whole log. */
export async function fetchCloudLog(): Promise<SquatLog> {
  const supabase = getSupabase();
  if (!supabase) return {};
  const { data, error } = await supabase.from(TABLE).select("day, count");
  if (error) fail(error.message);
  const log: Record<string, number> = {};
  for (const row of data ?? []) log[String(row.day)] = Number(row.count);
  return cleanLog(log);
}

/** Writes the given days of `log` up: counts above zero are upserted, vanished days deleted. */
export async function pushDays(userId: string, log: SquatLog, days: DayKey[]): Promise<void> {
  const supabase = getSupabase();
  if (!supabase || days.length === 0) return;
  const up = days.filter((day) => (log[day] ?? 0) > 0).map((day) => ({ user_id: userId, day, count: log[day] }));
  const gone = days.filter((day) => (log[day] ?? 0) === 0);
  if (up.length > 0) {
    const { error } = await supabase.from(TABLE).upsert(up);
    if (error) fail(error.message);
  }
  if (gone.length > 0) {
    const { error } = await supabase.from(TABLE).delete().eq("user_id", userId).in("day", gone);
    if (error) fail(error.message);
  }
}

import { errorMessage, type DesktopFs } from "./claude";
import { parseLogFile, serializeLogFile, type LogFile } from "./log";

export const LOG_DIR = "~/Documents/Squat Counter";
export const LOG_FILE = `${LOG_DIR}/squats.json`;
const TEMP_FILE = `${LOG_FILE}.tmp`;

export type FileRead =
  | ({ status: "ok" } & LogFile)
  | { status: "missing" }
  | { status: "unreadable" };

/**
 * Reads the log file. A file that exists but cannot be parsed is reported as "unreadable";
 * with `keepUnreadableCopy` a copy is saved beside it first, so nothing is lost when the
 * app starts a fresh file.
 */
export async function readLogFile(fs: DesktopFs, options: { keepUnreadableCopy: boolean }): Promise<FileRead> {
  let text: string;
  try {
    text = await fs.readFile(LOG_FILE, "utf8");
  } catch (error) {
    if (errorMessage(error).startsWith("ENOENT")) return { status: "missing" };
    throw error;
  }
  const file = parseLogFile(text);
  if (file) return { status: "ok", ...file };
  if (options.keepUnreadableCopy) {
    await fs.copyFile(LOG_FILE, `${LOG_DIR}/squats.unreadable-${Date.now()}.json`).catch(() => undefined);
  }
  return { status: "unreadable" };
}

/** Writes to a temporary file and renames it, so a crash can't leave a half-written log. */
export async function writeLogFile(fs: DesktopFs, file: LogFile): Promise<void> {
  await fs.mkdir(LOG_DIR, { recursive: true });
  await fs.writeFile(TEMP_FILE, serializeLogFile(file), "utf8");
  await fs.rename(TEMP_FILE, LOG_FILE);
}

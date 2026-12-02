/**
 * The parts of the Claude artifact runtime this app uses.
 *
 * When the page runs inside Claude, `window.claude.use(name)` resolves a capability or null.
 * In a plain browser (for example `npm run dev`) `window.claude` does not exist, so every
 * helper here resolves null and the app falls back to browser storage.
 */

export type PermissionState = "granted" | "prompt" | "denied" | "unavailable";
export type InstallState = "available" | "installed" | "unavailable";
export type InstallResult = InstallState | "opened" | "cancelled" | "failed";

export interface DesktopFs {
  readFile(path: string, encoding: "utf8"): Promise<string>;
  writeFile(path: string, data: string, encoding?: "utf8"): Promise<void>;
  mkdir(path: string, options?: { recursive?: boolean }): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  copyFile(from: string, to: string): Promise<void>;
}

/** Outside the installed app's own window only `install` exists. */
export interface Desktop {
  install?: {
    state(): Promise<InstallState>;
    request(): Promise<InstallResult>;
    open?(): Promise<InstallResult>;
  };
  permissions?: {
    state(name: "full-access"): Promise<PermissionState>;
    request(names: "full-access"[]): Promise<unknown>;
    manage(): Promise<void>;
  };
  window?: { setOptions(options: Record<string, unknown>): Promise<unknown> };
  app?: { dock: { setIcon(pngDataUrl: string): Promise<unknown> } };
  fs?: DesktopFs;
  shell?: { showItemInFolder(path: string): Promise<void> };
}

export interface AccountDoc {
  get(): Promise<unknown>;
  delete(): Promise<void>;
}

export interface AccountDb {
  collection(path: string): { doc(id: string): AccountDoc };
}

export interface AccountUser {
  id(): Promise<string | null>;
}

declare global {
  interface Window {
    claude?: { use(name: string): Promise<unknown> };
  }
}

async function use<T>(name: string): Promise<T | null> {
  try {
    const capability = await window.claude?.use(name);
    return (capability as T | undefined) ?? null;
  } catch {
    return null;
  }
}

export const getDesktop = (): Promise<Desktop | null> => use<Desktop>("desktop");
export const getAccountDb = (): Promise<AccountDb | null> => use<AccountDb>("db");
export const getAccountUser = (): Promise<AccountUser | null> => use<AccountUser>("user");

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

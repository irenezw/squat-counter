import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { readAccountCopy } from "../lib/accountImport";
import { drawAppIcon } from "../lib/appIcon";
import { errorMessage, getDesktop, type Desktop, type PermissionState } from "../lib/claude";
import { fetchCloudLog, pushDays } from "../lib/cloudStore";
import type { DayKey } from "../lib/dates";
import { LOG_FILE, readLogFile, writeLogFile } from "../lib/fileStore";
import { clearLocal, loadLocal, saveLocal } from "../lib/localStore";
import { addToDay, diffDays, maxMerge, mergeLogs, sameLog, setDay, type LogFile, type SquatLog } from "../lib/log";
import type { CloudUser } from "./useCloudAccount";

/** Where the counts are being kept right now. */
export type StorageState =
  | { kind: "starting" }
  /** A browser tab, or Claude outside the installed app: browser storage only. */
  | { kind: "browser" }
  /** The desktop app without file access yet: counts wait in the window. */
  | { kind: "window"; reason: "prompt" | "denied" | "unavailable" | "error" }
  /** The desktop app, saving to the log file. `recovered`: an unreadable file was set aside. */
  | { kind: "file"; recovered: boolean }
  /** Signed in: counts sync to the Supabase account, with browser storage as the local copy. */
  | { kind: "cloud"; email: string };

export type SaveStatus =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "error"; message: string };

export type InstallOffer = "none" | "install" | "open";

export interface StorageActions {
  enableFileSaving(): void;
  manageFileAccess(): void;
  revealFile(): void;
  installApp(): void;
}

export interface SquatLogApi {
  log: SquatLog;
  /** Adds `delta` to a day and returns that day's new count. */
  add(day: DayKey, delta: number): number;
  /** Sets a day's exact count and returns the value stored. */
  set(day: DayKey, count: number): number;
  /** Merges a backup in, taking the higher count per day; returns how many days changed. */
  importCounts(imported: SquatLog): number;
  storage: StorageState;
  saveStatus: SaveStatus;
  installOffer: InstallOffer;
  actions: StorageActions;
}

const WINDOW_OPTIONS = { width: 780, height: 560, minWidth: 340, minHeight: 440 };
const ignore = (): undefined => undefined;

/**
 * Owns the squat log and keeps it saved.
 *
 * In the installed desktop app the log lives in a JSON file on disk; everywhere else it
 * lives in browser storage. Until the file is loaded, counts are held in the window and
 * merged into the file once it is. Signed in to the Supabase account (and outside the
 * desktop app), the cloud plays the file's role, with browser storage kept as the local copy.
 */
export function useSquatLog(cloudUser: CloudUser | null = null): SquatLogApi {
  const [log, setLogState] = useState<SquatLog>(loadLocal);
  const [storage, setStorage] = useState<StorageState>({ kind: "starting" });
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ kind: "idle" });
  const [installOffer, setInstallOffer] = useState<InstallOffer>("none");

  // State the async storage code reads directly, without waiting for a re-render.
  const s = useRef({
    log,
    desktop: null as Desktop | null,
    fileActive: false,
    cloudUser: null as CloudUser | null,
    cloudActive: false,
    /** Days whose cloud push failed; retried on the next focus. */
    cloudDirty: new Set<DayKey>(),
    installOffer: "none" as InstallOffer,
    accountImported: false,
    /** Days changed in this visit before the file was loaded. */
    touched: new Set<DayKey>(),
    /** Writes run one at a time, in order. */
    writes: Promise.resolve(true),
    pendingWrites: 0,
    /** Bumped when the component unmounts, so stale async work can stop. */
    generation: 0,
    retryTimer: undefined as ReturnType<typeof setTimeout> | undefined,
  }).current;

  const setLog = useCallback(
    (next: SquatLog): void => {
      s.log = next;
      setLogState(next);
    },
    [s],
  );

  const offerInstall = useCallback(
    (offer: InstallOffer): void => {
      s.installOffer = offer;
      setInstallOffer(offer);
    },
    [s],
  );

  const queueWrite = useCallback((): Promise<boolean> => {
    const fs = s.desktop?.fs;
    if (!fs) return Promise.resolve(false);
    const file: LogFile = { log: s.log, accountImported: s.accountImported };
    s.pendingWrites++;
    setSaveStatus({ kind: "saving" });
    s.writes = s.writes.then(async () => {
      try {
        await writeLogFile(fs, file);
        clearLocal();
        if (--s.pendingWrites === 0) setSaveStatus({ kind: "saved" });
        return true;
      } catch (error) {
        s.pendingWrites--;
        saveLocal(s.log);
        setSaveStatus({ kind: "error", message: errorMessage(error) });
        return false;
      }
    });
    return s.writes;
  }, [s]);

  /** Pushes the given days of the current log to the account, retrying failures on focus. */
  const queueCloudWrite = useCallback(
    (days: DayKey[]): void => {
      if (days.length === 0) return;
      s.pendingWrites++;
      setSaveStatus({ kind: "saving" });
      s.writes = s.writes.then(async () => {
        try {
          const user = s.cloudUser;
          if (!user) throw new Error("Signed out before the save finished.");
          await pushDays(user.id, s.log, days);
          for (const day of days) s.cloudDirty.delete(day);
          if (--s.pendingWrites === 0) setSaveStatus({ kind: "saved" });
          return true;
        } catch (error) {
          s.pendingWrites--;
          for (const day of days) s.cloudDirty.add(day);
          setSaveStatus({ kind: "error", message: errorMessage(error) });
          return false;
        }
      });
    },
    [s],
  );

  /** Signed in: read the account's log, merge it with this browser's, push the difference. */
  const activateCloud = useCallback(async (): Promise<void> => {
    const user = s.cloudUser;
    if (!user || s.fileActive || s.desktop?.fs) return;
    const cloud = await fetchCloudLog();
    if (s.cloudUser?.id !== user.id || s.fileActive) return;
    const merged = mergeLogs(cloud, s.log, s.touched);
    s.touched.clear();
    s.cloudActive = true;
    setLog(merged);
    saveLocal(merged);
    setStorage({ kind: "cloud", email: user.email });
    const changed = diffDays(cloud, merged);
    if (changed.length > 0) queueCloudWrite(changed);
    else setSaveStatus({ kind: "saved" });
  }, [s, setLog, queueCloudWrite]);

  /** Picks up other devices' sets when the window comes back into focus. */
  const refreshFromCloud = useCallback(async (): Promise<void> => {
    if (!s.cloudActive || s.pendingWrites > 0) return;
    const cloud = await fetchCloudLog().catch(() => null);
    if (!cloud || !s.cloudActive || s.pendingWrites > 0) return;
    const merged = mergeLogs(cloud, s.log, s.cloudDirty);
    if (!sameLog(merged, s.log)) {
      setLog(merged);
      saveLocal(merged);
    }
    if (s.cloudDirty.size > 0) queueCloudWrite([...s.cloudDirty]);
  }, [s, setLog, queueCloudWrite]);

  /** One time only: move counts from the earlier account-based version into the file. */
  const importAccountCopy = useCallback(async (): Promise<void> => {
    if (s.accountImported) return;
    const copy = await readAccountCopy();
    const fs = s.desktop?.fs;
    if (!copy || !fs || !s.fileActive) return;

    const imported = Object.entries(copy.log);
    const next: Record<DayKey, number> = { ...s.log };
    for (const [day, count] of imported) next[day] = Math.max(next[day] ?? 0, count);
    s.accountImported = true;
    setLog(next);
    if (!(await queueWrite())) {
      s.accountImported = false;
      return;
    }
    if (imported.length === 0) return;

    // Delete the account copy only after reading the counts back from disk.
    const check = await readLogFile(fs, { keepUnreadableCopy: false }).catch(() => null);
    const safe = check?.status === "ok" && imported.every(([day, count]) => (check.log[day] ?? 0) >= count);
    if (safe) await copy.remove().catch(ignore);
  }, [s, setLog, queueWrite]);

  const activateFile = useCallback(async (): Promise<void> => {
    const fs = s.desktop?.fs;
    if (!fs) return;
    const read = await readLogFile(fs, { keepUnreadableCopy: true });
    const onDisk = read.status === "ok" ? read.log : {};
    const merged = mergeLogs(onDisk, s.log, s.touched);
    if (read.status === "ok") s.accountImported = read.accountImported;
    s.touched.clear();
    s.fileActive = true;
    s.cloudActive = false;
    setLog(merged);
    setStorage({ kind: "file", recovered: read.status === "unreadable" });
    if (read.status !== "ok" || !sameLog(merged, onDisk)) {
      await queueWrite();
    } else {
      clearLocal();
      setSaveStatus({ kind: "saved" });
    }
    void importAccountCopy();
  }, [s, setLog, queueWrite, importAccountCopy]);

  const checkPermission = useCallback(
    async (tries = 0): Promise<void> => {
      const permissions = s.desktop?.permissions;
      if (!permissions) return;
      const generation = s.generation;
      const state: PermissionState = await permissions.state("full-access").catch(() => "unavailable" as const);
      if (generation !== s.generation) return;

      if (state === "granted") {
        try {
          await activateFile();
        } catch (error) {
          setStorage({ kind: "window", reason: "error" });
          setSaveStatus({ kind: "error", message: errorMessage(error) });
        }
        return;
      }
      setStorage({ kind: "window", reason: state });
      // "unavailable" can simply mean the app is still signing in, so look again shortly.
      if (state === "unavailable" && tries < 5) {
        s.retryTimer = setTimeout(() => void checkPermission(tries + 1), 3000);
      }
    },
    [s, activateFile],
  );

  /** Picks up hand edits to the file when the window comes back into focus. */
  const refreshFromFile = useCallback(async (): Promise<void> => {
    const fs = s.desktop?.fs;
    if (!fs || !s.fileActive || s.pendingWrites > 0) return;
    const read = await readLogFile(fs, { keepUnreadableCopy: false }).catch(() => null);
    if (read?.status !== "ok" || s.pendingWrites > 0) return;
    s.accountImported = read.accountImported;
    setLog(read.log);
  }, [s, setLog]);

  useEffect(() => {
    const generation = ++s.generation;

    void (async () => {
      const desktop = await getDesktop();
      if (generation !== s.generation) return;
      s.desktop = desktop;

      if (!desktop?.fs) {
        setStorage({ kind: "browser" });
        void navigator.storage?.persist().catch(ignore);
        const install = desktop?.install;
        const state = install ? await install.state().catch(() => "unavailable" as const) : "unavailable";
        if (generation !== s.generation) return;
        offerInstall(state === "available" ? "install" : state === "installed" && install?.open ? "open" : "none");
        return;
      }

      const icon = drawAppIcon();
      if (icon) desktop.app?.dock.setIcon(icon).catch(ignore);
      desktop.window?.setOptions(WINDOW_OPTIONS).catch(ignore);
      await checkPermission();
    })();

    const onFocus = (): void => {
      void refreshFromFile();
      void refreshFromCloud();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      s.generation++;
      clearTimeout(s.retryTimer);
      window.removeEventListener("focus", onFocus);
    };
  }, [s, checkPermission, refreshFromFile, refreshFromCloud, offerInstall]);

  // Signing in starts the cloud sync; signing out drops back to plain browser storage.
  useEffect(() => {
    s.cloudUser = cloudUser;
    if (cloudUser && !s.cloudActive) {
      void activateCloud().catch((error) => {
        setSaveStatus({ kind: "error", message: errorMessage(error) });
      });
    }
    if (!cloudUser && s.cloudActive) {
      s.cloudActive = false;
      s.cloudDirty.clear();
      setStorage({ kind: "browser" });
      setSaveStatus({ kind: "idle" });
    }
  }, [s, cloudUser, activateCloud]);

  const add = useCallback(
    (day: DayKey, delta: number): number => {
      const next = addToDay(s.log, day, delta);
      setLog(next);
      if (s.fileActive) {
        void queueWrite();
      } else {
        saveLocal(next);
        if (s.cloudActive) queueCloudWrite([day]);
        else s.touched.add(day);
      }
      return next[day] ?? 0;
    },
    [s, setLog, queueWrite, queueCloudWrite],
  );

  const set = useCallback(
    (day: DayKey, count: number): number => {
      const next = setDay(s.log, day, count);
      setLog(next);
      if (s.fileActive) {
        void queueWrite();
      } else {
        saveLocal(next);
        if (s.cloudActive) queueCloudWrite([day]);
        else s.touched.add(day);
      }
      return next[day] ?? 0;
    },
    [s, setLog, queueWrite, queueCloudWrite],
  );

  const importCounts = useCallback(
    (imported: SquatLog): number => {
      const next = maxMerge(s.log, imported);
      const changed = (Object.keys(next) as DayKey[]).filter((day) => next[day] !== s.log[day]);
      if (changed.length === 0) return 0;
      setLog(next);
      if (s.fileActive) {
        void queueWrite();
      } else {
        saveLocal(next);
        if (s.cloudActive) {
          queueCloudWrite(changed);
        } else {
          // Marked as touched so these counts survive the merge when the file loads.
          for (const day of changed) s.touched.add(day);
        }
      }
      return changed.length;
    },
    [s, setLog, queueWrite, queueCloudWrite],
  );

  // Permission and install requests must start directly from a click, so each action
  // calls the desktop API before its first `await`.
  const actions = useMemo<StorageActions>(
    () => ({
      enableFileSaving() {
        void (s.desktop?.permissions?.request(["full-access"]) ?? Promise.resolve())
          .catch(ignore)
          .then(() => checkPermission());
      },
      manageFileAccess() {
        void (s.desktop?.permissions?.manage() ?? Promise.resolve()).catch(ignore).then(() => checkPermission());
      },
      revealFile() {
        void s.desktop?.shell?.showItemInFolder(LOG_FILE).catch(ignore);
      },
      installApp() {
        const install = s.desktop?.install;
        if (!install) return;
        const request = s.installOffer === "open" && install.open ? install.open() : install.request();
        void request
          .then((result) => {
            if (result === "installed") offerInstall(install.open ? "open" : "none");
            else if (result === "unavailable" || result === "failed") offerInstall("none");
          })
          .catch(ignore);
      },
    }),
    [s, checkPermission, offerInstall],
  );

  return { log, add, set, importCounts, storage, saveStatus, installOffer, actions };
}

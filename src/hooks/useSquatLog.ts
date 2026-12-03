import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { readAccountCopy } from "../lib/accountImport";
import { drawAppIcon } from "../lib/appIcon";
import { errorMessage, getDesktop, type Desktop, type PermissionState } from "../lib/claude";
import type { DayKey } from "../lib/dates";
import { LOG_FILE, readLogFile, writeLogFile } from "../lib/fileStore";
import { clearLocal, loadLocal, saveLocal } from "../lib/localStore";
import { addToDay, maxMerge, mergeLogs, sameLog, setDay, type LogFile, type SquatLog } from "../lib/log";

/** Where the counts are being kept right now. */
export type StorageState =
  | { kind: "starting" }
  /** A browser tab, or Claude outside the installed app: browser storage only. */
  | { kind: "browser" }
  /** The desktop app without file access yet: counts wait in the window. */
  | { kind: "window"; reason: "prompt" | "denied" | "unavailable" | "error" }
  /** The desktop app, saving to the log file. `recovered`: an unreadable file was set aside. */
  | { kind: "file"; recovered: boolean };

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
 * merged into the file once it is.
 */
export function useSquatLog(): SquatLogApi {
  const [log, setLogState] = useState<SquatLog>(loadLocal);
  const [storage, setStorage] = useState<StorageState>({ kind: "starting" });
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ kind: "idle" });
  const [installOffer, setInstallOffer] = useState<InstallOffer>("none");

  // State the async storage code reads directly, without waiting for a re-render.
  const s = useRef({
    log,
    desktop: null as Desktop | null,
    fileActive: false,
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

    const onFocus = (): void => void refreshFromFile();
    window.addEventListener("focus", onFocus);
    return () => {
      s.generation++;
      clearTimeout(s.retryTimer);
      window.removeEventListener("focus", onFocus);
    };
  }, [s, checkPermission, refreshFromFile, offerInstall]);

  const add = useCallback(
    (day: DayKey, delta: number): number => {
      const next = addToDay(s.log, day, delta);
      setLog(next);
      if (s.fileActive) {
        void queueWrite();
      } else {
        s.touched.add(day);
        saveLocal(next);
      }
      return next[day] ?? 0;
    },
    [s, setLog, queueWrite],
  );

  const set = useCallback(
    (day: DayKey, count: number): number => {
      const next = setDay(s.log, day, count);
      setLog(next);
      if (s.fileActive) {
        void queueWrite();
      } else {
        s.touched.add(day);
        saveLocal(next);
      }
      return next[day] ?? 0;
    },
    [s, setLog, queueWrite],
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
        // Marked as touched so these counts survive the merge when the file loads.
        for (const day of changed) s.touched.add(day);
        saveLocal(next);
      }
      return changed.length;
    },
    [s, setLog, queueWrite],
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

import { useCallback, useEffect, useRef, useState } from "react";
import { loadLastSet, loadRemind, restState, saveLastSet, saveRemind } from "../lib/rest";

export interface RestTimerApi {
  /** Whole minutes since the last set; null when no set has been timed yet. */
  minutes: number | null;
  /** "just now", "12 min ago"; empty when no set has been timed. */
  label: string;
  /** True once the rest has reached the reminder time. */
  due: boolean;
  /** Reminder interval in minutes; 0 is off. */
  remind: number;
  setRemind(minutes: number): void;
  /** Call when a set is done now: restarts the rest timer. */
  markSet(): void;
}

async function showReminder(minutes: number): Promise<void> {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const title = "Time for another set";
  const options = {
    body: `${minutes} min since your last set of squats.`,
    icon: "./icons/icon-192.png",
    tag: "squat-reminder",
  };
  try {
    // Android only allows notifications through the service worker; elsewhere both work.
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration?.showNotification) {
      await registration.showNotification(title, options);
    } else {
      new Notification(title, options);
    }
  } catch {
    // The in-app highlight still shows.
  }
}

/**
 * Time since the last set, ticking while the page is open, with an optional reminder.
 * One reminder per rest: it fires when the time is reached and arms again on the next set.
 */
export function useRestTimer(): RestTimerApi {
  const [lastSetAt, setLastSetAt] = useState<number | null>(loadLastSet);
  const [remind, setRemindState] = useState<number>(loadRemind);
  const [now, setNow] = useState<number>(() => Date.now());
  const reminded = useRef<number | null>(null);

  useEffect(() => {
    const tick = (): void => setNow(Date.now());
    const timer = setInterval(tick, 15000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const state = restState(lastSetAt, now, remind);

  useEffect(() => {
    if (!state.due || lastSetAt === null || reminded.current === lastSetAt) return;
    reminded.current = lastSetAt;
    void showReminder(state.minutes ?? 0);
  }, [state.due, state.minutes, lastSetAt]);

  const markSet = useCallback((): void => {
    const at = Date.now();
    setLastSetAt(at);
    setNow(at);
    saveLastSet(at);
  }, []);

  const setRemind = useCallback((minutes: number): void => {
    setRemindState(minutes);
    saveRemind(minutes);
    // Asked here because this runs on a click, where permission prompts are allowed.
    if (minutes > 0 && typeof Notification !== "undefined" && Notification.permission === "default") {
      void Notification.requestPermission().catch(() => undefined);
    }
  }, []);

  return { minutes: state.minutes, label: state.label, due: state.due, remind, setRemind, markSet };
}

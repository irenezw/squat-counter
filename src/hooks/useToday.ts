import { useCallback, useEffect, useState } from "react";
import { dayKey, type DayKey } from "../lib/dates";

/** Today's date, kept current so the app rolls over at midnight without a reload. */
export function useToday(): { today: DayKey; syncToday: () => DayKey } {
  const [today, setToday] = useState(() => dayKey(new Date()));

  const syncToday = useCallback((): DayKey => {
    const now = dayKey(new Date());
    setToday(now);
    return now;
  }, []);

  useEffect(() => {
    const timer = setInterval(syncToday, 30_000);
    return () => clearInterval(timer);
  }, [syncToday]);

  return { today, syncToday };
}

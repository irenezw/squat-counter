import { useRef } from "react";
import { Calendar } from "./components/Calendar";
import { Counter } from "./components/Counter";
import type { ProgressArtHandle } from "./components/ProgressArt";
import { useSquatLog } from "./hooks/useSquatLog";
import { useToday } from "./hooks/useToday";
import { FRAME_URLS } from "./lib/frames";
import { frameIndex, STEP } from "./lib/log";

export function App() {
  const { today, syncToday } = useToday();
  const squats = useSquatLog();
  const art = useRef<ProgressArtHandle>(null);

  const change = (delta: number): void => {
    const count = squats.add(syncToday(), delta);
    if (delta > 0) art.current?.bounce(frameIndex(count, FRAME_URLS.length));
  };

  return (
    <main>
      <Counter
        today={today}
        count={squats.log[today] ?? 0}
        log={squats.log}
        artRef={art}
        onAdd={() => change(STEP)}
        onUndo={() => change(-STEP)}
        onImport={squats.importCounts}
        saveStatus={squats.saveStatus}
        storage={squats.storage}
        installOffer={squats.installOffer}
        actions={squats.actions}
      />
      <Calendar log={squats.log} today={today} onAdd={squats.add} onSet={squats.set} />
    </main>
  );
}

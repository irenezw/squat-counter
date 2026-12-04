import { useRef } from "react";
import { createPortal } from "react-dom";
import { Calendar } from "./components/Calendar";
import { Counter } from "./components/Counter";
import { MiniCounter } from "./components/MiniCounter";
import type { ProgressArtHandle } from "./components/ProgressArt";
import { useCloudAccount } from "./hooks/useCloudAccount";
import { usePictureInPicture } from "./hooks/usePictureInPicture";
import { useRestTimer } from "./hooks/useRestTimer";
import { useSquatLog } from "./hooks/useSquatLog";
import { useToday } from "./hooks/useToday";
import { FRAME_URLS } from "./lib/frames";
import { frameIndex, STEP } from "./lib/log";

export function App() {
  const { today, syncToday } = useToday();
  const account = useCloudAccount();
  const squats = useSquatLog(account.user);
  const timer = useRestTimer();
  const pip = usePictureInPicture();
  const art = useRef<ProgressArtHandle>(null);
  const miniArt = useRef<ProgressArtHandle>(null);

  const change = (delta: number): void => {
    const count = squats.add(syncToday(), delta);
    if (delta > 0) {
      const frame = frameIndex(count, FRAME_URLS.length);
      art.current?.bounce(frame);
      miniArt.current?.bounce(frame);
      timer.markSet();
    }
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
        account={account}
        timer={timer}
        pipSupported={pip.supported}
        onPopOut={pip.open}
        saveStatus={squats.saveStatus}
        storage={squats.storage}
        installOffer={squats.installOffer}
        actions={squats.actions}
      />
      <Calendar log={squats.log} today={today} onAdd={squats.add} onSet={squats.set} />
      {pip.pipWindow &&
        createPortal(
          <MiniCounter
            count={squats.log[today] ?? 0}
            frame={frameIndex(squats.log[today] ?? 0, FRAME_URLS.length)}
            artRef={miniArt}
            sinceLabel={timer.label}
            due={timer.due}
            onAdd={() => change(STEP)}
          />,
          pip.pipWindow.document.body,
        )}
    </main>
  );
}

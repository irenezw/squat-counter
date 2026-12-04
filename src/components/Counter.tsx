import { useState, type Ref } from "react";
import type { CloudAccountApi } from "../hooks/useCloudAccount";
import type { RestTimerApi } from "../hooks/useRestTimer";
import type { InstallOffer, SaveStatus, StorageActions, StorageState } from "../hooks/useSquatLog";
import { dateOf, type DayKey } from "../lib/dates";
import { FRAME_URLS } from "../lib/frames";
import { frameIndex, STEP, type SquatLog } from "../lib/log";
import { Backup } from "./Backup";
import { InstallHint } from "./InstallHint";
import { ProgressArt, type ProgressArtHandle } from "./ProgressArt";
import { StorageNote } from "./StorageNote";
import { SyncRow } from "./SyncRow";
import { TimerRow } from "./TimerRow";

interface Props {
  today: DayKey;
  count: number;
  log: SquatLog;
  artRef: Ref<ProgressArtHandle>;
  onAdd(): void;
  onUndo(): void;
  onImport(imported: SquatLog): number;
  account: CloudAccountApi;
  timer: RestTimerApi;
  pipSupported: boolean;
  onPopOut(): void;
  saveStatus: SaveStatus;
  storage: StorageState;
  installOffer: InstallOffer;
  actions: StorageActions;
}

function saveText(status: SaveStatus): string {
  switch (status.kind) {
    case "saving":
      return "Saving…";
    case "saved":
      return "Saved";
    case "error":
      return `Couldn't save the file: ${status.message}`;
    default:
      return "";
  }
}

export function Counter({
  today,
  count,
  log,
  artRef,
  onAdd,
  onUndo,
  onImport,
  account,
  timer,
  pipSupported,
  onPopOut,
  saveStatus,
  storage,
  installOffer,
  actions,
}: Props) {
  // Changing the key restarts the number's pop animation on every tap.
  const [taps, setTaps] = useState(0);
  const sets = count / STEP;

  return (
    <section className="counter" aria-labelledby="counter-title">
      <div className="counter-head">
        <h1 id="counter-title">Squats today</h1>
        <span className="head-right">
          <span className="sub">
            {dateOf(today).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
          </span>
          {pipSupported && (
            <button
              type="button"
              className="action popout"
              title="Keep a mini counter floating over other windows"
              onClick={onPopOut}
            >
              Pop out <span aria-hidden="true">↗</span>
            </button>
          )}
        </span>
      </div>

      <div className="today-row">
        <div className="today-num">
          <div className="count" aria-live="polite">
            <span key={taps} className={taps > 0 ? "count-value bump" : "count-value"}>
              {count}
            </span>
          </div>
          <div className="count-label">
            {count > 0 ? `${sets} ${sets === 1 ? "set" : "sets"} of ${STEP}` : "No sets yet"}
          </div>
        </div>
        <ProgressArt ref={artRef} frame={frameIndex(count, FRAME_URLS.length)} />
      </div>

      <button
        className="add"
        type="button"
        onClick={() => {
          setTaps((n) => n + 1);
          onAdd();
        }}
      >
        +{STEP}
      </button>

      <div className="row">
        <button className="link" type="button" disabled={count === 0} onClick={onUndo}>
          Undo last {STEP}
        </button>
        <span className="status">{saveText(saveStatus)}</span>
      </div>

      <TimerRow timer={timer} />
      <StorageNote storage={storage} installOffer={installOffer} actions={actions} />
      <SyncRow account={account} />
      <Backup today={today} log={log} onImport={onImport} />
      <InstallHint />
    </section>
  );
}

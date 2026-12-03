import type { RestTimerApi } from "../hooks/useRestTimer";

interface Props {
  timer: RestTimerApi;
}

const CHOICES = [0, 15, 30, 45, 60];

/** "Last set 12 min ago" and the reminder picker. */
export function TimerRow({ timer }: Props) {
  return (
    <div className="timer">
      <span className={timer.due ? "timer-since due" : "timer-since"} aria-live="polite">
        {timer.due ? "Time for another set!" : timer.minutes === null ? "No sets timed yet" : `Last set ${timer.label}`}
      </span>
      <span className="timer-controls">
        <label className="timer-label">
          Remind
          <select
            value={timer.remind}
            aria-label="Remind me to do another set after"
            onChange={(event) => timer.setRemind(Number(event.target.value))}
          >
            {CHOICES.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes === 0 ? "Off" : `${minutes} min`}
              </option>
            ))}
          </select>
        </label>
      </span>
    </div>
  );
}

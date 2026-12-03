import { useState, type CSSProperties } from "react";
import { dateOf, type DayKey } from "../lib/dates";
import { monthView, STEP, type CalendarDay, type SquatLog } from "../lib/log";

interface Props {
  log: SquatLog;
  today: DayKey;
  /** Adds `delta` to a day, never going below zero. */
  onAdd(day: DayKey, delta: number): number;
  /** Sets a day's exact count. */
  onSet(day: DayKey, count: number): number;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** A day with at least this many squats (or the month's best, if higher) gets the full color. */
const FULL_COLOR_AT = 50;

/** How strongly to tint a day, from 18% for any squats at all up to 100%. */
function tint(count: number, scale: number): number {
  return Math.round(18 + 82 * Math.min(1, count / scale));
}

function Day({
  day,
  scale,
  selected,
  onSelect,
}: {
  day: CalendarDay;
  scale: number;
  selected: boolean;
  onSelect(day: CalendarDay): void;
}) {
  const percent = day.count > 0 ? tint(day.count, scale) : 0;
  const className = ["day", day.isToday && "today", day.isFuture && "future", percent >= 60 && "hot", selected && "selected"]
    .filter(Boolean)
    .join(" ");
  const style: CSSProperties | undefined =
    percent > 0 ? { background: `color-mix(in srgb, var(--accent) ${percent}%, var(--cell))` } : undefined;
  const label = `${dateOf(day.key).toLocaleDateString(undefined, { month: "long", day: "numeric" })}: ${day.count} squats`;
  const content = (
    <>
      <span className="num">{day.day}</span>
      <span className="val">{day.count > 0 ? day.count : ""}</span>
    </>
  );

  if (day.isFuture) {
    return (
      <div className={className} style={style} aria-label={label}>
        {content}
      </div>
    );
  }
  return (
    <button type="button" className={className} style={style} aria-label={label} onClick={() => onSelect(day)}>
      {content}
    </button>
  );
}

export function Calendar({ log, today, onAdd, onSet }: Props) {
  // How many months back from the current one is on screen. Counting from "now" means the
  // calendar follows along by itself when a new month starts.
  const [monthsBack, setMonthsBack] = useState(0);
  const [selected, setSelected] = useState<DayKey | null>(null);
  /** The selected day's count when it was selected; "Revert" goes back to it. */
  const [original, setOriginal] = useState(0);
  const [draft, setDraft] = useState("");
  const [badDraft, setBadDraft] = useState(false);
  const now = dateOf(today);
  const first = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
  const view = monthView(log, first.getFullYear(), first.getMonth(), today);
  const scale = Math.max(view.max, FULL_COLOR_AT);
  const count = selected ? (log[selected] ?? 0) : 0;

  const close = (): void => {
    setSelected(null);
    setDraft("");
    setBadDraft(false);
  };

  const showMonth = (back: number): void => {
    setMonthsBack(back);
    close();
  };

  const select = (day: CalendarDay): void => {
    setSelected(day.key);
    setOriginal(day.count);
    setDraft("");
    setBadDraft(false);
  };

  const changeBy = (delta: number): void => {
    if (!selected) return;
    onAdd(selected, delta);
    setDraft("");
    setBadDraft(false);
  };

  const revert = (): void => {
    if (!selected) return;
    onSet(selected, original);
    setDraft("");
    setBadDraft(false);
  };

  const editDraft = (value: string): void => {
    setDraft(value);
    if (!selected || value.trim() === "") {
      setBadDraft(false);
      return;
    }
    const exact = Number(value);
    const bad = !Number.isInteger(exact) || exact < 0;
    setBadDraft(bad);
    if (!bad) onSet(selected, exact);
  };

  return (
    <section aria-labelledby="calendar-title">
      <div className="cal-head">
        <h2 id="calendar-title">{first.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
        <div className="nav">
          <button type="button" aria-label="Previous month" onClick={() => showMonth(monthsBack + 1)}>
            ‹
          </button>
          <button
            type="button"
            aria-label="Next month"
            disabled={monthsBack === 0}
            onClick={() => showMonth(Math.max(0, monthsBack - 1))}
          >
            ›
          </button>
        </div>
      </div>

      <div className="sub month-total">
        {view.total > 0
          ? `${view.total.toLocaleString()} squats across ${view.activeDays} ${view.activeDays === 1 ? "day" : "days"}`
          : "No squats logged this month"}
      </div>

      <div className="grid">
        {WEEKDAYS.map((name) => (
          <div key={name} className="dow" aria-label={name}>
            {name[0]}
          </div>
        ))}
        {Array.from({ length: view.leadingBlanks }, (_, index) => (
          <div key={`blank-${index}`} className="day blank" />
        ))}
        {view.days.map((day) => (
          <Day key={day.key} day={day} scale={scale} selected={day.key === selected} onSelect={select} />
        ))}
      </div>

      {selected ? (
        <div className="day-editor">
          <button type="button" className="editor-close" aria-label="Close day editor" onClick={close}>
            ×
          </button>
          <div className="editor-row">
            <div>
              <div className="editor-date">
                {dateOf(selected).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                {selected === today ? " (today)" : ""}
              </div>
              <div className="editor-count">{count} squats</div>
            </div>
            <div className="editor-controls">
              <button type="button" className="action" aria-label={`Remove ${STEP}`} onClick={() => changeBy(-STEP)}>
                −{STEP}
              </button>
              <button
                type="button"
                className="action step-add"
                aria-label={`Add ${STEP}`}
                onClick={() => changeBy(STEP)}
              >
                +{STEP}
              </button>
              <input
                className="editor-exact"
                type="number"
                min={0}
                placeholder="count"
                aria-label="Exact count, applies as you type"
                value={draft}
                onChange={(event) => editDraft(event.target.value)}
              />
            </div>
          </div>
          <div className="editor-status">
            {count !== original && (
              <button type="button" className="link" onClick={revert}>
                Revert to {original}
              </button>
            )}
            {badDraft && <span className="editor-error">Whole numbers only</span>}
          </div>
        </div>
      ) : (
        <p className="cal-hint">Tap a past day to edit its count</p>
      )}
    </section>
  );
}

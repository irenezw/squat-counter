import { useState, type CSSProperties } from "react";
import { dateOf, type DayKey } from "../lib/dates";
import { monthView, type CalendarDay, type SquatLog } from "../lib/log";

interface Props {
  log: SquatLog;
  today: DayKey;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** A day with at least this many squats (or the month's best, if higher) gets the full color. */
const FULL_COLOR_AT = 50;

/** How strongly to tint a day, from 18% for any squats at all up to 100%. */
function tint(count: number, scale: number): number {
  return Math.round(18 + 82 * Math.min(1, count / scale));
}

function Day({ day, scale }: { day: CalendarDay; scale: number }) {
  const percent = day.count > 0 ? tint(day.count, scale) : 0;
  const className = ["day", day.isToday && "today", day.isFuture && "future", percent >= 60 && "hot"]
    .filter(Boolean)
    .join(" ");
  const style: CSSProperties | undefined =
    percent > 0 ? { background: `color-mix(in srgb, var(--accent) ${percent}%, var(--cell))` } : undefined;
  const label = `${dateOf(day.key).toLocaleDateString(undefined, { month: "long", day: "numeric" })}: ${day.count} squats`;

  return (
    <div className={className} style={style} aria-label={label}>
      <span className="num">{day.day}</span>
      <span className="val">{day.count > 0 ? day.count : ""}</span>
    </div>
  );
}

export function Calendar({ log, today }: Props) {
  // How many months back from the current one is on screen. Counting from "now" means the
  // calendar follows along by itself when a new month starts.
  const [monthsBack, setMonthsBack] = useState(0);
  const now = dateOf(today);
  const first = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
  const view = monthView(log, first.getFullYear(), first.getMonth(), today);
  const scale = Math.max(view.max, FULL_COLOR_AT);

  return (
    <section aria-labelledby="calendar-title">
      <div className="cal-head">
        <h2 id="calendar-title">{first.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
        <div className="nav">
          <button type="button" aria-label="Previous month" onClick={() => setMonthsBack((n) => n + 1)}>
            ‹
          </button>
          <button
            type="button"
            aria-label="Next month"
            disabled={monthsBack === 0}
            onClick={() => setMonthsBack((n) => Math.max(0, n - 1))}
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
          <Day key={day.key} day={day} scale={scale} />
        ))}
      </div>
    </section>
  );
}

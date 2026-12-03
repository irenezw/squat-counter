interface Props {
  count: number;
  /** "just now", "12 min ago"; empty when no set has been timed. */
  sinceLabel: string;
  due: boolean;
  onAdd(): void;
}

/** The floating window's whole content: today's count, the rest, and the one button. */
export function MiniCounter({ count, sinceLabel, due, onAdd }: Props) {
  return (
    <div className="mini">
      <div className="mini-count" aria-live="polite">
        {count}
      </div>
      <div className={due ? "mini-since due" : "mini-since"}>
        {due ? "Time for another set!" : sinceLabel ? `Last set ${sinceLabel}` : "Squats today"}
      </div>
      <button className="add mini-add" type="button" onClick={onAdd}>
        +10
      </button>
    </div>
  );
}

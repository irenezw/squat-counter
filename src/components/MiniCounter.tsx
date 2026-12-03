import type { Ref } from "react";
import { ProgressArt, type ProgressArtHandle } from "./ProgressArt";

interface Props {
  count: number;
  frame: number;
  artRef: Ref<ProgressArtHandle>;
  /** "just now", "12 min ago"; empty when no set has been timed. */
  sinceLabel: string;
  due: boolean;
  onAdd(): void;
}

/** The floating window's whole content: today's count, the drawing, the rest, and the one button. */
export function MiniCounter({ count, frame, artRef, sinceLabel, due, onAdd }: Props) {
  return (
    <div className="mini">
      <div className="mini-top">
        <div className="mini-count" aria-live="polite">
          {count}
        </div>
        <ProgressArt ref={artRef} frame={frame} />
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

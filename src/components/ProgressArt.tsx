import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { playBounce, readAlpha } from "../lib/bounce";
import { FRAME_URLS } from "../lib/frames";

export interface ProgressArtHandle {
  /** Plays the cheek bounce on the given frame. */
  bounce(frame: number): void;
}

interface Props {
  /** Index of the frame to show. */
  frame: number;
  ref?: Ref<ProgressArtHandle>;
}

/** Displayed size in CSS pixels; keep in step with `.art` in styles.css. */
const DISPLAY_SIZE = 150;
const MAX_CANVAS_SIZE = 450;

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The drawing. All frames stay mounted (so they are preloaded) and only the current one is
 * visible. During a bounce a canvas takes over, then hands back to the still image.
 */
export function ProgressArt({ frame, ref }: Props) {
  const images = useRef<(HTMLImageElement | null)[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const alphaCache = useRef(new Map<string, Uint8ClampedArray>());
  const stopBounce = useRef<(() => void) | null>(null);
  const [bouncing, setBouncing] = useState(false);

  useImperativeHandle(
    ref,
    () => ({
      bounce(index) {
        const image = images.current[index];
        const target = canvas.current;
        if (!image || !target || prefersReducedMotion()) return;
        try {
          const size = Math.min(MAX_CANVAS_SIZE, Math.round(DISPLAY_SIZE * (window.devicePixelRatio || 1)));
          const cacheKey = `${index}:${size}`;
          const alpha = alphaCache.current.get(cacheKey) ?? readAlpha(image, size);
          if (!alpha) return;
          alphaCache.current.set(cacheKey, alpha);
          stopBounce.current?.();
          stopBounce.current = playBounce(target, alpha, size, () => setBouncing(false));
          setBouncing(true);
        } catch {
          setBouncing(false);
        }
      },
    }),
    [],
  );

  useEffect(() => () => stopBounce.current?.(), []);

  return (
    <div
      className={bouncing ? "art bouncing" : "art"}
      role="img"
      aria-label={`Progress drawing, frame ${frame + 1} of ${FRAME_URLS.length}`}
    >
      {FRAME_URLS.map((url, index) => (
        <img
          key={url}
          ref={(element) => {
            images.current[index] = element;
          }}
          src={url}
          alt=""
          className={index === frame ? "on" : undefined}
        />
      ))}
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  );
}

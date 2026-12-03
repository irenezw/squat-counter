/**
 * The cheek bounce: a short, damped wobble of the middle band of the drawing.
 *
 * The drawing is black line art with a transparent background, so only its alpha channel
 * matters. Each animation frame re-samples that alpha through a small displacement field:
 * rows in the cheek band shift up and down, and the profile side also sways sideways.
 * Because the field fades smoothly to zero at its edges, lines bend instead of breaking.
 */

const DURATION_MS = 700;
/** Vertical extent of the wobble, as fractions of the drawing's height: start, peak, end. */
const BAND = { start: 0.22, peak: 0.68, end: 0.95 };
/** The sideways sway fades in between these fractions of the width. */
const SWAY = { start: 0.45, full: 0.8 };
const VERTICAL_AMPLITUDE = 0.045;
const SIDEWAYS_AMPLITUDE = 0.02;
const WOBBLES = 3;
const DAMPING = 4.5;

const smoothstep = (t: number): number => t * t * (3 - 2 * t);
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** 0 outside [start, end], rising smoothly to 1 at `peak`. */
function bump(value: number, start: number, peak: number, end: number): number {
  if (value <= start || value >= end) return 0;
  return smoothstep(value < peak ? (value - start) / (peak - start) : (end - value) / (end - peak));
}

/** Reads an image's alpha channel at `size` x `size` pixels. */
export function readAlpha(image: HTMLImageElement, size: number): Uint8ClampedArray | null {
  if (!image.complete || !image.naturalWidth) return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(image, 0, 0, size, size);
  const { data } = context.getImageData(0, 0, size, size);
  const alpha = new Uint8ClampedArray(size * size);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]!;
  return alpha;
}

/** Fills `out` (RGBA) with `alpha` displaced as it is `progress` (0 to 1) of the way through the bounce. */
export function renderBounce(
  out: Uint8ClampedArray,
  alpha: Uint8ClampedArray,
  size: number,
  progress: number,
): void {
  const decay = Math.exp(-DAMPING * progress);
  const phase = 2 * Math.PI * WOBBLES * progress;
  const shiftY = VERTICAL_AMPLITUDE * size * decay * Math.sin(phase);
  // The sway trails the vertical motion slightly; easing it in keeps the first frame at rest.
  const easeIn = Math.min(1, progress * 6);
  const shiftX = SIDEWAYS_AMPLITUDE * size * decay * easeIn * Math.sin(phase - 0.9);
  const last = size - 1;

  for (let y = 0; y < size; y++) {
    const weight = bump(y / size, BAND.start, BAND.peak, BAND.end);
    const row = y * size;
    if (weight === 0) {
      for (let x = 0; x < size; x++) out[(row + x) * 4 + 3] = alpha[row + x]!;
      continue;
    }
    const sourceY = clamp(y - shiftY * weight, 0, last);
    const y0 = Math.floor(sourceY);
    const y1 = Math.min(last, y0 + 1);
    const fy = sourceY - y0;
    for (let x = 0; x < size; x++) {
      const sway = smoothstep(clamp((x / size - SWAY.start) / (SWAY.full - SWAY.start), 0, 1));
      const sourceX = clamp(x - shiftX * weight * sway, 0, last);
      const x0 = Math.floor(sourceX);
      const x1 = Math.min(last, x0 + 1);
      const fx = sourceX - x0;
      const top = alpha[y0 * size + x0]! * (1 - fx) + alpha[y0 * size + x1]! * fx;
      const bottom = alpha[y1 * size + x0]! * (1 - fx) + alpha[y1 * size + x1]! * fx;
      out[(row + x) * 4 + 3] = top * (1 - fy) + bottom * fy;
    }
  }
}

/** Plays the bounce on `canvas`. Returns a function that stops it early. */
export function playBounce(
  canvas: HTMLCanvasElement,
  alpha: Uint8ClampedArray,
  size: number,
  onDone: () => void,
): () => void {
  // Both dimensions checked: a fresh canvas is 300x150, and at devicePixelRatio 2 the
  // width alone already matches `size`, which used to leave the height at 150.
  if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) {
    onDone();
    return () => undefined;
  }
  const image = context.createImageData(size, size);
  // Draw the resting pose straight away, so the canvas never shows a stale frame.
  renderBounce(image.data, alpha, size, 0);
  context.putImageData(image, 0, 0);
  const start = performance.now();
  let frame = 0;

  const step = (now: number): void => {
    const progress = (now - start) / DURATION_MS;
    if (progress >= 1) {
      onDone();
      return;
    }
    renderBounce(image.data, alpha, size, Math.max(0, progress));
    context.putImageData(image, 0, 0);
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

/**
 * The drawing's frames, in order. Every PNG in src/assets/frames is picked up automatically
 * and sorted by the number in its file name, so adding 8.png, 9.png... extends the sequence.
 */
const modules = import.meta.glob<string>("../assets/frames/*.png", { eager: true, import: "default" });

const frameNumber = (path: string): number => Number(/(\d+)\.png$/.exec(path)?.[1] ?? 0);

export const FRAME_URLS: readonly string[] = Object.entries(modules)
  .sort(([a], [b]) => frameNumber(a) - frameNumber(b))
  .map(([, url]) => url);

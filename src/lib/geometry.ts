export type Rect = { x: number; y: number; w: number; h: number };

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

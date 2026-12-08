/** Fraction consumed/target, guarding the zero/invalid-target case (no
 * division by zero, no NaN/Infinity) — same "no target set" semantics as
 * `getCalorieSummary`, just as a raw ratio instead of a left/over state. */
export function ringProgress(consumed: number, target: number): number {
  if (!Number.isFinite(consumed) || !Number.isFinite(target) || target <= 0) {
    return 0;
  }
  return Math.max(0, consumed) / target;
}

export interface RingGeometry {
  radius: number;
  circumference: number;
  /** `strokeDashoffset` for a circle drawn with `strokeDasharray` set to
   * the full circumference — 0 is a fully filled ring, `circumference` is
   * empty. */
  dashOffset: number;
  /** True once raw progress exceeds 1 — the ring itself stays fully filled
   * (never "breaks"/overflows past a full circle), only the color/label
   * change in response to this flag. */
  isOver: boolean;
  /** How far past 1.0 the raw progress went; 0 when not over. */
  excess: number;
}

/** Pure SVG-ring geometry. `progress` is an unclamped ratio (can exceed 1
 * or be negative/NaN) — this is the one place that clamps it to [0, 1] for
 * drawing; callers needing the "over target" state read `isOver`/`excess`
 * instead of re-deriving it from a clamped value. */
export function computeRing(progress: number, size: number, strokeWidth: number): RingGeometry {
  // Called from a Reanimated `useAnimatedProps` worklet (UI thread) in
  // calorie-ring.tsx — an un-marked imported function throws there on
  // native ("Tried to synchronously call a non-worklet function").
  'worklet';
  const safeProgress = Number.isFinite(progress) ? Math.max(0, progress) : 0;
  const clamped = Math.min(1, safeProgress);
  const radius = Math.max(0, (size - strokeWidth) / 2);
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);
  const isOver = safeProgress > 1;
  return { radius, circumference, dashOffset, isOver, excess: isOver ? safeProgress - 1 : 0 };
}

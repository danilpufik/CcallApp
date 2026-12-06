// Pure motion tokens — no RN/Reanimated imports, so this stays trivially
// unit-testable. "Calm minimalism": motion explains a change, it never
// decorates. Short, ease-out, no springs/bounces (the one exception —
// a light press-scale — lives in pressable-scale.tsx, not here).

export const Duration = {
  fast: 120,
  base: 220,
  slow: 360,
  chart: 600,
} as const;

/** How far a pressed element shrinks (1 = no shrink). */
export const PRESS_SCALE = 0.98;

export const STAGGER_STEP_MS = 40;
/** Beyond this many items, every later one starts at the same capped delay
 * — a long list must never make the first paint visibly crawl in. */
export const STAGGER_MAX_ITEMS = 8;

/** `reduceMotion` collapses any duration to 0 — the value still changes,
 * just without a visible transition. */
export function resolveDuration(ms: number, reduceMotion: boolean): number {
  return reduceMotion ? 0 : ms;
}

/** Per-item stagger delay for a small entrance list, capped at
 * `STAGGER_MAX_ITEMS` and zeroed by reduce-motion or an invalid index. */
export function staggerDelay(index: number, reduceMotion: boolean): number {
  if (reduceMotion) {
    return 0;
  }
  if (!Number.isFinite(index) || index < 0) {
    return 0;
  }
  return Math.min(index, STAGGER_MAX_ITEMS) * STAGGER_STEP_MS;
}

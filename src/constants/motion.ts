// Pure motion tokens — no RN/Reanimated imports, so this stays trivially
// unit-testable. "Calm, but alive": motion still explains a change first —
// no spring/bounce on content or lists ever — but presses and "pop" moments
// (a streak growing, an achievement unlocking) may now use a light spring
// with a small overshoot (damping >= 16, never a loose wobble).

export const Duration = {
  fast: 120,
  base: 220,
  slow: 360,
  chart: 600,
} as const;

/** How far a pressed element shrinks (1 = no shrink). */
export const PRESS_SCALE = 0.98;

/** Light springs with a small, deliberate overshoot — never a loose,
 * wobbly bounce. `press`: button/chip release. `pop`: a streak number
 * growing, an achievement unlocking. `soft`: pill-tab indicator and other
 * "move from A to B" transitions that still want a touch of life. */
export const Spring = {
  press: { damping: 18, stiffness: 260, mass: 0.6 },
  pop: { damping: 16, stiffness: 220, mass: 0.7 },
  soft: { damping: 20, stiffness: 200, mass: 0.8 },
} as const;

/** How far (px) an entering section slides up while it fades in. */
export const ENTER_OFFSET = 12;
/** How far (px) a field shakes left/right when a validation error first
 * appears — two full oscillations, settling back to 0. */
export const SHAKE_OFFSET = 6;
/** One full breathe-in/breathe-out cycle for `ScreenGlow`'s idle pulse. */
export const GLOW_BREATH_MS = 6000;
/** How far the glow's opacity drifts up/down around its base value. */
export const GLOW_BREATH_RANGE = 0.15;

export const STAGGER_STEP_MS = 40;
/** Beyond this many items, every later one starts at the same capped delay
 * — a long list must never make the first paint visibly crawl in. */
export const STAGGER_MAX_ITEMS = 8;

/** `reduceMotion` collapses any duration to 0 — the value still changes,
 * just without a visible transition. Marked `worklet` (like
 * `ring-geometry.ts`'s `computeRing`/`safe-number.ts`'s `safeNumber`) so it
 * can also be called directly from a UI-thread worklet body, not just from
 * plain JS inside a `useEffect` — every current call site is plain JS, but
 * the directive is kept in case a future one isn't. */
export function resolveDuration(ms: number, reduceMotion: boolean): number {
  'worklet';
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

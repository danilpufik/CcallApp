/** Press-and-hold "+/-" stepper timing: the first tick fires immediately on
 * press, then a short pause before repeating, then a steady interval that
 * speeds up the longer the button stays held — a quick tap registers as
 * exactly one step while a long hold scrubs through a wide range quickly. */
export const REPEAT_INITIAL_DELAY_MS = 400;
export const REPEAT_FAST_INTERVAL_MS = 120;
export const REPEAT_TURBO_INTERVAL_MS = 60;
export const REPEAT_TURBO_AFTER_TICKS = 10;
export const REPEAT_HAPTIC_MIN_INTERVAL_MS = 100;

/** Delay (ms) before the next tick, given how many ticks have already fired
 * in this press-and-hold session (the tick that just fired, 1-based). */
export function nextRepeatDelayMs(ticksFired: number): number {
  return ticksFired < REPEAT_TURBO_AFTER_TICKS ? REPEAT_FAST_INTERVAL_MS : REPEAT_TURBO_INTERVAL_MS;
}

/** Whether a haptic pulse should fire for this tick, given when the last one
 * fired — throttled so a fast repeat doesn't buzz on every single tick. */
export function shouldFireHaptic(lastHapticAtMs: number, nowMs: number): boolean {
  return nowMs - lastHapticAtMs >= REPEAT_HAPTIC_MIN_INTERVAL_MS;
}

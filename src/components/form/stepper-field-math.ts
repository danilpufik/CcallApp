export type StepValueOptions = {
  step: number;
  min: number;
  max: number;
  decimals: number;
  /** Starting value when `current` is `null` (an empty field) — falls back
   * to `min` when omitted. */
  defaultStart?: number;
};

/** The next value for a stepper "+/-" tap: an empty field starts from
 * `defaultStart`/`min`, then the result is clamped to `[min, max]` and
 * rounded to `decimals` places through an integer scale factor (not
 * repeated float addition), so it never drifts the way `0.1 + 0.2` would. */
export function stepValue(current: number | null, delta: 1 | -1, options: StepValueOptions): number {
  const { step, min, max, decimals, defaultStart } = options;
  const base = current === null ? (defaultStart ?? min) : current;
  const raw = base + delta * step;
  const clamped = Math.min(max, Math.max(min, raw));
  const scale = 10 ** decimals;
  return Math.round(clamped * scale) / scale;
}

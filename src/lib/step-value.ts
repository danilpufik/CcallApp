/**
 * `value + delta`, rounded to 1 decimal place (so e.g. `0.1 + 0.2` can't
 * leave a `0.30000000000000004`-style float artifact behind) and clamped
 * to `[min, max]`. Shared by every +/- stepper in this app that steps a
 * decimal quantity (plan servings, recipe portions) — an integer stepper
 * (recipe servings count) also works fine here since rounding to 1 decimal
 * is a no-op for whole numbers.
 */
export function stepValue(value: number, delta: number, min: number, max: number): number {
  const stepped = Math.round((value + delta) * 10) / 10;
  return Math.min(max, Math.max(min, stepped));
}

/** The flame on "Сьогодні" grows with the streak: smallest on day 1, full
 * size on day 7, and it stays at full size for the rest of the streak. */
export const FLAME_MIN_SIZE = 14;
export const FLAME_MAX_SIZE = 28;
export const FLAME_FULL_SIZE_DAY = 7;

/** Flame icon size in points for a streak of `streakDays` logged days.
 * Linear from `FLAME_MIN_SIZE` (day 1) to `FLAME_MAX_SIZE` (day 7), then
 * constant. 0, negative or non-finite input gives the smallest size. */
export function flameSizeForStreak(streakDays: number): number {
  if (!Number.isFinite(streakDays) || streakDays <= 1) {
    return FLAME_MIN_SIZE;
  }
  const day = Math.min(Math.floor(streakDays), FLAME_FULL_SIZE_DAY);
  const progress = (day - 1) / (FLAME_FULL_SIZE_DAY - 1);
  return Math.round(FLAME_MIN_SIZE + (FLAME_MAX_SIZE - FLAME_MIN_SIZE) * progress);
}

/** Same day-1-to-day-7 growth as `flameSizeForStreak`, but as a 0–1 ratio
 * against `FLAME_MAX_SIZE` — for animating the growth smoothly via
 * `transform: scale` on a fixed-size icon instead of jumping the
 * `SymbolView`'s own `size` prop (which can't be interpolated). */
export function flameScaleForStreak(streakDays: number): number {
  return flameSizeForStreak(streakDays) / FLAME_MAX_SIZE;
}

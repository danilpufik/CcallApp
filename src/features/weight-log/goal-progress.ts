export interface GoalProgress {
  state: 'none' | 'reached' | 'remaining';
  valueKg: number;
}

const REACHED_TOLERANCE_KG = 0.05;

/** `null` for either value means no goal/weight to compare — `none`.
 * `reached` is a tolerance band (|current - goal| < 0.05 kg), not exact
 * equality, since weight rarely lands on the goal to the gram. Direction
 * doesn't matter — the goal can be a loss or a gain target, `valueKg` is
 * always the absolute distance either way. */
export function getGoalProgress(currentKg: number | null, goalKg: number | null): GoalProgress {
  if (currentKg === null || goalKg === null) {
    return { state: 'none', valueKg: 0 };
  }
  const diff = Math.abs(currentKg - goalKg);
  if (diff < REACHED_TOLERANCE_KG) {
    return { state: 'reached', valueKg: diff };
  }
  return { state: 'remaining', valueKg: diff };
}

/** 0..1 progress toward the goal, for the hero card's progress bar.
 * `startKg` is `profile.weight_kg` — the weight recorded at onboarding, kept
 * fixed from then on as the bar's 0% anchor (never the day-to-day
 * "current" weight). The same `(start - current) / (start - goal)` ratio
 * works for both a loss goal (start > goal) and a gain goal (start < goal)
 * without a separate mirrored formula — sign cancels out. `null`/non-finite
 * inputs, and a degenerate `start === goal` (zero denominator), all read as
 * no progress rather than throwing/NaN. */
export function getGoalFraction(startKg: number | null, currentKg: number | null, goalKg: number | null): number {
  if (startKg === null || currentKg === null || goalKg === null) {
    return 0;
  }
  if (!Number.isFinite(startKg) || !Number.isFinite(currentKg) || !Number.isFinite(goalKg)) {
    return 0;
  }
  if (getGoalProgress(currentKg, goalKg).state === 'reached') {
    return 1;
  }
  if (startKg === goalKg) {
    return 0;
  }
  return Math.max(0, Math.min(1, (startKg - currentKg) / (startKg - goalKg)));
}

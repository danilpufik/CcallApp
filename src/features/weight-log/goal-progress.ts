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

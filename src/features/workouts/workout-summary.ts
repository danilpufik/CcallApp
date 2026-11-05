import { totalBurned } from './workout-types';
import type { WorkoutLog } from './workout-types';

export interface WorkoutSummary {
  burned: number;
  first: { activityKey: string; durationMin: number } | null;
  extraCount: number;
}

/** `first` is whichever entry useWorkoutLogs returns first (created_at
 * ascending) — this never re-sorts. `extraCount` is how many more entries
 * exist beyond that one, never negative. */
export function summarizeWorkouts(logs: WorkoutLog[]): WorkoutSummary {
  const burned = totalBurned(logs);
  const [firstLog] = logs;
  const first = firstLog ? { activityKey: firstLog.activity_key, durationMin: firstLog.duration_min } : null;
  const extraCount = Math.max(0, logs.length - 1);
  return { burned, first, extraCount };
}

export interface WorkoutLog {
  id: string;
  user_id: string;
  date: string;
  activity_key: string;
  duration_min: number;
  calories_burned: number;
  weight_kg_used: number | null;
  created_at: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidDateString(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  // PostgREST can return a numeric column as a JSON string.
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Strict — like plan-types.ts's parseMealPlanRow (and unlike recipe-types.ts's
 * per-field fallback), a corrupt workout row has no sensible default to
 * substitute for its date/duration/calories, so the whole row is dropped.
 */
export function parseWorkoutRow(raw: unknown): WorkoutLog | null {
  if (!isRecord(raw)) {
    return null;
  }
  const { id, user_id, date, activity_key, duration_min, calories_burned, weight_kg_used, created_at } = raw;

  const durationMin = toNumber(duration_min);
  const caloriesBurned = toNumber(calories_burned);
  const weightKgUsed = weight_kg_used === null ? null : toNumber(weight_kg_used);

  if (
    typeof id !== 'string' ||
    typeof user_id !== 'string' ||
    typeof activity_key !== 'string' ||
    activity_key.length === 0 ||
    typeof created_at !== 'string' ||
    !isValidDateString(date) ||
    durationMin === null ||
    !Number.isInteger(durationMin) ||
    durationMin < 1 ||
    durationMin > 1440 ||
    caloriesBurned === null ||
    !Number.isInteger(caloriesBurned) ||
    caloriesBurned < 0 ||
    caloriesBurned > 10000 ||
    (weightKgUsed !== null && (weightKgUsed <= 0 || weightKgUsed >= 700))
  ) {
    return null;
  }

  return {
    id,
    user_id,
    date,
    activity_key,
    duration_min: durationMin,
    calories_burned: caloriesBurned,
    weight_kg_used: weightKgUsed,
    created_at,
  };
}

export function totalBurned(logs: WorkoutLog[]): number {
  return logs.reduce((sum, log) => sum + log.calories_burned, 0);
}

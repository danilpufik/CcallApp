// Pure types + parsing + the derived-target formula only — no AsyncStorage
// import, so this stays trivially unit-testable. See activity-settings-store.ts
// for the AsyncStorage wrapper that uses this.

export type CalorieLimitShare = 0.5 | 1;

export interface ActivitySettings {
  addBurnedToLimit: boolean;
  limitShare: CalorieLimitShare;
}

// Opt-in and conservative by default: a user's daily_calorie_target already
// assumes their usual activity level (see workout-calories.ts's comment on
// MET-1), so blindly adding 100% of every burned calorie back on top of it
// would double-count for anyone whose target already budgeted for exercise.
export const DEFAULT_ACTIVITY_SETTINGS: ActivitySettings = {
  addBurnedToLimit: false,
  limitShare: 0.5,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Garbage in storage falls back to the default for the WHOLE settings
 * object (there are only two fields and they're coupled — a "share" with
 * no "enabled" to go with it doesn't mean much on its own), mirroring
 * reminder-settings.ts's per-field safety but collapsed to the one object
 * since there's nothing meaningful to salvage field-by-field here. */
export function parseActivitySettings(raw: unknown): ActivitySettings {
  if (!isRecord(raw)) {
    return DEFAULT_ACTIVITY_SETTINGS;
  }
  const addBurnedToLimit = typeof raw.addBurnedToLimit === 'boolean' ? raw.addBurnedToLimit : DEFAULT_ACTIVITY_SETTINGS.addBurnedToLimit;
  const limitShare = raw.limitShare === 0.5 || raw.limitShare === 1 ? raw.limitShare : DEFAULT_ACTIVITY_SETTINGS.limitShare;
  return { addBurnedToLimit, limitShare };
}

/**
 * The calorie-bar target shown on "Today": unchanged when the user hasn't
 * opted in, otherwise the profile's target plus the chosen share of
 * whatever was burned, rounded ONCE at the end.
 */
export function effectiveCalorieTarget(target: number, burnedCalories: number, settings: ActivitySettings): number {
  if (!settings.addBurnedToLimit) {
    return target;
  }
  return target + Math.round(burnedCalories * settings.limitShare);
}

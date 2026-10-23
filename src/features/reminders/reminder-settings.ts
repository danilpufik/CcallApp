// Pure types + parsing only — deliberately no `expo-notifications` import,
// so this stays trivially unit-testable and reusable from reminder-plan.ts
// without ever touching a native module.

export interface TimeOfDay {
  hour: number; // 0-23
  minute: number; // 0-59
}

// OUR convention: 1 = Monday ... 7 = Sunday. expo-notifications' own
// WeeklyTriggerInput uses a DIFFERENT convention (1 = Sunday) — see
// reminder-scheduler.ts's toExpoWeekday, which is the one place that maps
// between the two.
export type ReminderWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface MealReminderSetting {
  enabled: boolean;
  time: TimeOfDay;
}

export interface WaterReminderSetting {
  enabled: boolean;
  intervalHours: 2 | 3;
  windowStart: TimeOfDay;
  windowEnd: TimeOfDay;
}

export interface WeighInReminderSetting {
  enabled: boolean;
  weekdays: ReminderWeekday[];
  time: TimeOfDay;
}

export interface WeeklySummaryReminderSetting {
  enabled: boolean;
  weekday: ReminderWeekday;
  time: TimeOfDay;
}

export interface ReminderSettings {
  version: 1;
  meals: {
    breakfast: MealReminderSetting;
    lunch: MealReminderSetting;
    dinner: MealReminderSetting;
  };
  water: WaterReminderSetting;
  weighIn: WeighInReminderSetting;
  weeklySummary: WeeklySummaryReminderSetting;
}

// Every reminder defaults to OFF — this is an opt-in feature.
export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  version: 1,
  meals: {
    breakfast: { enabled: false, time: { hour: 8, minute: 30 } },
    lunch: { enabled: false, time: { hour: 13, minute: 0 } },
    dinner: { enabled: false, time: { hour: 19, minute: 0 } },
  },
  water: {
    enabled: false,
    intervalHours: 2,
    windowStart: { hour: 10, minute: 0 },
    windowEnd: { hour: 20, minute: 0 },
  },
  weighIn: {
    enabled: false,
    weekdays: [1],
    time: { hour: 8, minute: 0 },
  },
  weeklySummary: {
    enabled: false,
    weekday: 7,
    time: { hour: 20, minute: 0 },
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidTimeOfDay(value: unknown): value is TimeOfDay {
  if (!isRecord(value)) {
    return false;
  }
  const { hour, minute } = value;
  return (
    typeof hour === 'number' &&
    Number.isInteger(hour) &&
    hour >= 0 &&
    hour <= 23 &&
    typeof minute === 'number' &&
    Number.isInteger(minute) &&
    minute >= 0 &&
    minute <= 59
  );
}

function parseTimeOfDay(raw: unknown, fallback: TimeOfDay): TimeOfDay {
  return isValidTimeOfDay(raw) ? { hour: raw.hour, minute: raw.minute } : fallback;
}

function parseBool(raw: unknown, fallback: boolean): boolean {
  return typeof raw === 'boolean' ? raw : fallback;
}

function isValidWeekday(value: unknown): value is ReminderWeekday {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 7;
}

function parseWeekday(raw: unknown, fallback: ReminderWeekday): ReminderWeekday {
  return isValidWeekday(raw) ? raw : fallback;
}

function parseWeekdays(raw: unknown, fallback: ReminderWeekday[]): ReminderWeekday[] {
  if (!Array.isArray(raw)) {
    return fallback;
  }
  const valid = raw.filter(isValidWeekday);
  return valid.length > 0 ? valid : fallback;
}

function parseIntervalHours(raw: unknown, fallback: 2 | 3): 2 | 3 {
  return raw === 2 || raw === 3 ? raw : fallback;
}

function toMinutesSinceMidnight(time: TimeOfDay): number {
  return time.hour * 60 + time.minute;
}

function parseMealSetting(raw: unknown, fallback: MealReminderSetting): MealReminderSetting {
  const obj = isRecord(raw) ? raw : {};
  return {
    enabled: parseBool(obj.enabled, fallback.enabled),
    time: parseTimeOfDay(obj.time, fallback.time),
  };
}

function parseWaterSetting(raw: unknown, fallback: WaterReminderSetting): WaterReminderSetting {
  const obj = isRecord(raw) ? raw : {};
  const windowStart = parseTimeOfDay(obj.windowStart, fallback.windowStart);
  const windowEnd = parseTimeOfDay(obj.windowEnd, fallback.windowEnd);
  // "початок < кінець" is a cross-field invariant — if it doesn't hold
  // (whether because the raw data was broken or just nonsensical), neither
  // half of the pair can be trusted alone, so both fall back together.
  const validWindow = toMinutesSinceMidnight(windowStart) < toMinutesSinceMidnight(windowEnd);
  return {
    enabled: parseBool(obj.enabled, fallback.enabled),
    intervalHours: parseIntervalHours(obj.intervalHours, fallback.intervalHours),
    windowStart: validWindow ? windowStart : fallback.windowStart,
    windowEnd: validWindow ? windowEnd : fallback.windowEnd,
  };
}

function parseWeighInSetting(raw: unknown, fallback: WeighInReminderSetting): WeighInReminderSetting {
  const obj = isRecord(raw) ? raw : {};
  return {
    enabled: parseBool(obj.enabled, fallback.enabled),
    weekdays: parseWeekdays(obj.weekdays, fallback.weekdays),
    time: parseTimeOfDay(obj.time, fallback.time),
  };
}

function parseWeeklySummarySetting(
  raw: unknown,
  fallback: WeeklySummaryReminderSetting
): WeeklySummaryReminderSetting {
  const obj = isRecord(raw) ? raw : {};
  return {
    enabled: parseBool(obj.enabled, fallback.enabled),
    weekday: parseWeekday(obj.weekday, fallback.weekday),
    time: parseTimeOfDay(obj.time, fallback.time),
  };
}

/**
 * Safely parses whatever was read back from AsyncStorage (already
 * JSON.parse()'d by the caller — see reminder-store.ts) into a valid
 * ReminderSettings. Validation is per-field: a corrupt/out-of-range value
 * anywhere falls back to that field's default WITHOUT discarding the rest
 * of the (possibly still-valid) settings object.
 */
export function parseReminderSettings(raw: unknown): ReminderSettings {
  const obj = isRecord(raw) ? raw : {};
  const meals = isRecord(obj.meals) ? obj.meals : {};
  return {
    version: 1,
    meals: {
      breakfast: parseMealSetting(meals.breakfast, DEFAULT_REMINDER_SETTINGS.meals.breakfast),
      lunch: parseMealSetting(meals.lunch, DEFAULT_REMINDER_SETTINGS.meals.lunch),
      dinner: parseMealSetting(meals.dinner, DEFAULT_REMINDER_SETTINGS.meals.dinner),
    },
    water: parseWaterSetting(obj.water, DEFAULT_REMINDER_SETTINGS.water),
    weighIn: parseWeighInSetting(obj.weighIn, DEFAULT_REMINDER_SETTINGS.weighIn),
    weeklySummary: parseWeeklySummarySetting(obj.weeklySummary, DEFAULT_REMINDER_SETTINGS.weeklySummary),
  };
}

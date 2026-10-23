import { DEFAULT_REMINDER_SETTINGS, parseReminderSettings } from './reminder-settings';

describe('parseReminderSettings', () => {
  it('returns all defaults for null/undefined/garbage input', () => {
    expect(parseReminderSettings(null)).toEqual(DEFAULT_REMINDER_SETTINGS);
    expect(parseReminderSettings(undefined)).toEqual(DEFAULT_REMINDER_SETTINGS);
    expect(parseReminderSettings('not an object')).toEqual(DEFAULT_REMINDER_SETTINGS);
    expect(parseReminderSettings(42)).toEqual(DEFAULT_REMINDER_SETTINGS);
    expect(parseReminderSettings([1, 2, 3])).toEqual(DEFAULT_REMINDER_SETTINGS);
  });

  it('round-trips a fully valid, fully-enabled settings object unchanged', () => {
    const valid = {
      version: 1,
      meals: {
        breakfast: { enabled: true, time: { hour: 7, minute: 15 } },
        lunch: { enabled: true, time: { hour: 12, minute: 45 } },
        dinner: { enabled: true, time: { hour: 18, minute: 0 } },
      },
      water: { enabled: true, intervalHours: 3, windowStart: { hour: 9, minute: 0 }, windowEnd: { hour: 21, minute: 0 } },
      weighIn: { enabled: true, weekdays: [1, 3, 5], time: { hour: 7, minute: 0 } },
      weeklySummary: { enabled: true, weekday: 7, time: { hour: 19, minute: 30 } },
    };
    expect(parseReminderSettings(valid)).toEqual(valid);
  });

  it('falls back only the broken meal time, keeping that meal enabled and the other meals untouched', () => {
    const raw = {
      meals: {
        breakfast: { enabled: true, time: { hour: 25, minute: 0 } }, // hour out of range
        lunch: { enabled: true, time: { hour: 12, minute: 61 } }, // minute out of range
        dinner: { enabled: true, time: { hour: 18, minute: 0 } }, // valid
      },
    };
    const result = parseReminderSettings(raw);
    expect(result.meals.breakfast).toEqual({ enabled: true, time: DEFAULT_REMINDER_SETTINGS.meals.breakfast.time });
    expect(result.meals.lunch).toEqual({ enabled: true, time: DEFAULT_REMINDER_SETTINGS.meals.lunch.time });
    expect(result.meals.dinner).toEqual({ enabled: true, time: { hour: 18, minute: 0 } });
  });

  it('falls back a non-boolean `enabled` field to its default while keeping a valid time', () => {
    const raw = { meals: { breakfast: { enabled: 'yes', time: { hour: 7, minute: 0 } } } };
    const result = parseReminderSettings(raw);
    expect(result.meals.breakfast).toEqual({
      enabled: DEFAULT_REMINDER_SETTINGS.meals.breakfast.enabled,
      time: { hour: 7, minute: 0 },
    });
  });

  it('falls back an interval that is not 2 or 3, keeping the rest of the water settings', () => {
    const raw = { water: { enabled: true, intervalHours: 5, windowStart: { hour: 9, minute: 0 }, windowEnd: { hour: 21, minute: 0 } } };
    const result = parseReminderSettings(raw);
    expect(result.water).toEqual({
      enabled: true,
      intervalHours: DEFAULT_REMINDER_SETTINGS.water.intervalHours,
      windowStart: { hour: 9, minute: 0 },
      windowEnd: { hour: 21, minute: 0 },
    });
  });

  it('falls back BOTH window bounds to defaults when start >= end', () => {
    const raw = { water: { enabled: true, intervalHours: 2, windowStart: { hour: 20, minute: 0 }, windowEnd: { hour: 10, minute: 0 } } };
    const result = parseReminderSettings(raw);
    expect(result.water.windowStart).toEqual(DEFAULT_REMINDER_SETTINGS.water.windowStart);
    expect(result.water.windowEnd).toEqual(DEFAULT_REMINDER_SETTINGS.water.windowEnd);
    expect(result.water.enabled).toBe(true); // unrelated field untouched
  });

  it('falls back equal window bounds (start === end) too', () => {
    const raw = { water: { windowStart: { hour: 10, minute: 0 }, windowEnd: { hour: 10, minute: 0 } } };
    const result = parseReminderSettings(raw);
    expect(result.water.windowStart).toEqual(DEFAULT_REMINDER_SETTINGS.water.windowStart);
    expect(result.water.windowEnd).toEqual(DEFAULT_REMINDER_SETTINGS.water.windowEnd);
  });

  it('falls back an empty/invalid weekdays array to the default, keeping other weighIn fields', () => {
    const raw = { weighIn: { enabled: true, weekdays: ['monday', 9, -1], time: { hour: 7, minute: 0 } } };
    const result = parseReminderSettings(raw);
    expect(result.weighIn).toEqual({
      enabled: true,
      weekdays: DEFAULT_REMINDER_SETTINGS.weighIn.weekdays,
      time: { hour: 7, minute: 0 },
    });
  });

  it('keeps a partially-valid weekdays array, dropping only the invalid entries', () => {
    const raw = { weighIn: { weekdays: [2, 'tuesday', 4, 99] } };
    const result = parseReminderSettings(raw);
    expect(result.weighIn.weekdays).toEqual([2, 4]);
  });

  it('falls back an out-of-range weeklySummary weekday', () => {
    const raw = { weeklySummary: { enabled: true, weekday: 0, time: { hour: 20, minute: 0 } } };
    const result = parseReminderSettings(raw);
    expect(result.weeklySummary).toEqual({
      enabled: true,
      weekday: DEFAULT_REMINDER_SETTINGS.weeklySummary.weekday,
      time: { hour: 20, minute: 0 },
    });
  });

  it('always forces version to 1 regardless of what was stored', () => {
    const result = parseReminderSettings({ version: 999 });
    expect(result.version).toBe(1);
  });
});

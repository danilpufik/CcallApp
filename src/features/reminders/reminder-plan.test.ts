import { buildReminderPlan, MAX_REMINDER_PLAN_ITEMS } from './reminder-plan';
import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings, type WaterReminderSetting } from './reminder-settings';

// A trivial stand-in for i18next's TFunction — tests only assert on the
// structural fields (id/kind/hour/minute/weekday); title/body just need to
// be non-empty strings, which this mock already guarantees by echoing the key.
const t = ((key: string) => key) as unknown as (key: string) => string;

function allOff(): ReminderSettings {
  return DEFAULT_REMINDER_SETTINGS;
}

describe('buildReminderPlan', () => {
  it('returns an empty plan when everything is disabled (the default)', () => {
    expect(buildReminderPlan(allOff(), t as never)).toEqual([]);
  });

  it('includes exactly one item per enabled meal, with its own hour/minute', () => {
    const settings: ReminderSettings = {
      ...allOff(),
      meals: {
        breakfast: { enabled: true, time: { hour: 7, minute: 15 } },
        lunch: { enabled: false, time: { hour: 13, minute: 0 } },
        dinner: { enabled: true, time: { hour: 19, minute: 0 } },
      },
    };
    const plan = buildReminderPlan(settings, t as never);
    expect(plan).toHaveLength(2);
    expect(plan).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'meal-breakfast', kind: 'meal', hour: 7, minute: 15 }),
        expect.objectContaining({ id: 'meal-dinner', kind: 'meal', hour: 19, minute: 0 }),
      ])
    );
  });

  it('includes one item per selected weigh-in weekday', () => {
    const settings: ReminderSettings = {
      ...allOff(),
      weighIn: { enabled: true, weekdays: [1, 3, 5], time: { hour: 8, minute: 0 } },
    };
    const plan = buildReminderPlan(settings, t as never);
    expect(plan.map((item) => item.id).sort()).toEqual(['weigh-1', 'weigh-3', 'weigh-5']);
    expect(plan.every((item) => item.kind === 'weigh-in' && item.hour === 8 && item.minute === 0)).toBe(true);
    expect(plan.map((item) => item.weekday).sort()).toEqual([1, 3, 5]);
  });

  it('includes exactly one weekly-summary item', () => {
    const settings: ReminderSettings = {
      ...allOff(),
      weeklySummary: { enabled: true, weekday: 7, time: { hour: 20, minute: 0 } },
    };
    const plan = buildReminderPlan(settings, t as never);
    expect(plan).toEqual([{ id: 'weekly', kind: 'weekly-summary', hour: 20, minute: 0, weekday: 7, title: expect.any(String), body: expect.any(String) }]);
  });

  describe('water window', () => {
    function waterSettings(overrides: Partial<WaterReminderSetting>): ReminderSettings {
      return { ...allOff(), water: { ...allOff().water, enabled: true, ...overrides } };
    }

    it('generates one reminder per 2-hour step across a 10:00-20:00 window, inclusive of both ends', () => {
      const plan = buildReminderPlan(
        waterSettings({ intervalHours: 2, windowStart: { hour: 10, minute: 0 }, windowEnd: { hour: 20, minute: 0 } }),
        t as never
      );
      // Computed independently: 10,12,14,16,18,20 -> 6 slots.
      expect(plan.map((item) => item.hour)).toEqual([10, 12, 14, 16, 18, 20]);
      expect(plan.every((item) => item.minute === 0 && item.kind === 'water')).toBe(true);
    });

    it('generates one reminder per 3-hour step across the same window', () => {
      const plan = buildReminderPlan(
        waterSettings({ intervalHours: 3, windowStart: { hour: 10, minute: 0 }, windowEnd: { hour: 20, minute: 0 } }),
        t as never
      );
      // Computed independently: 10,13,16,19 -> next would be 22, past the 20:00 end.
      expect(plan.map((item) => item.hour)).toEqual([10, 13, 16, 19]);
    });

    it('produces zero water reminders when the window start is after the end', () => {
      const plan = buildReminderPlan(
        waterSettings({ windowStart: { hour: 20, minute: 0 }, windowEnd: { hour: 10, minute: 0 } }),
        t as never
      );
      expect(plan).toEqual([]);
    });

    it('produces zero water reminders when the window start equals the end', () => {
      const plan = buildReminderPlan(
        waterSettings({ windowStart: { hour: 10, minute: 0 }, windowEnd: { hour: 10, minute: 0 } }),
        t as never
      );
      expect(plan).toEqual([]);
    });

    it('builds the exact id shown in the task spec for a 10:00 slot', () => {
      const plan = buildReminderPlan(
        waterSettings({ windowStart: { hour: 10, minute: 0 }, windowEnd: { hour: 10, minute: 0 + 1 } }),
        t as never
      );
      // A 1-minute window still yields the single 10:00 slot.
      expect(plan[0]!.id).toBe('water-1000');
    });
  });

  it('never exceeds MAX_REMINDER_PLAN_ITEMS, trimming water first', () => {
    // Deliberately unrealistic: the real settings type only allows
    // intervalHours of 2 or 3, which can never produce enough water slots
    // in a single day to approach the 60-item cap on its own (max ~11 fixed
    // items + ~13 water slots/day == nowhere near 60). This cast simulates
    // "what if the water interval were much finer" purely to exercise the
    // trimming safety net itself.
    const settings: ReminderSettings = {
      ...allOff(),
      meals: {
        breakfast: { enabled: true, time: { hour: 8, minute: 0 } },
        lunch: { enabled: true, time: { hour: 13, minute: 0 } },
        dinner: { enabled: true, time: { hour: 19, minute: 0 } },
      },
      weighIn: { enabled: true, weekdays: [1, 2, 3, 4, 5, 6, 7], time: { hour: 8, minute: 0 } },
      weeklySummary: { enabled: true, weekday: 7, time: { hour: 20, minute: 0 } },
      water: {
        enabled: true,
        intervalHours: 0.05 as unknown as 2 | 3, // ~3-minute step, 24h window
        windowStart: { hour: 0, minute: 0 },
        windowEnd: { hour: 23, minute: 59 },
      },
    };
    const plan = buildReminderPlan(settings, t as never);
    expect(plan.length).toBeLessThanOrEqual(MAX_REMINDER_PLAN_ITEMS);
    expect(plan.length).toBe(MAX_REMINDER_PLAN_ITEMS);
    // All 11 non-water items must have survived the trim untouched.
    expect(plan.filter((item) => item.kind !== 'water')).toHaveLength(11);
  });

  it('produces stable, unique ids across repeated calls with the same settings', () => {
    const settings: ReminderSettings = {
      ...allOff(),
      meals: { ...allOff().meals, breakfast: { enabled: true, time: { hour: 8, minute: 0 } } },
      weighIn: { enabled: true, weekdays: [1, 2], time: { hour: 8, minute: 0 } },
      water: { enabled: true, intervalHours: 2, windowStart: { hour: 10, minute: 0 }, windowEnd: { hour: 14, minute: 0 } },
    };
    const planA = buildReminderPlan(settings, t as never);
    const planB = buildReminderPlan(settings, t as never);
    expect(planA.map((item) => item.id)).toEqual(planB.map((item) => item.id));
    const ids = planA.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

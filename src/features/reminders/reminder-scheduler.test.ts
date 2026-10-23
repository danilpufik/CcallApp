import {
  cancelAllReminders,
  REMINDER_ID_PREFIX,
  syncReminders,
  toExpoWeekday,
  type NotificationsApi,
} from './reminder-scheduler';
import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from './reminder-settings';

// expo-notifications is mocked with an explicit factory (not jest-expo's
// implicit auto-mock) — matches this codebase's established pattern for
// every native-touching import (see e.g. '@/lib/supabase' in the
// *-mutations.test.ts files) — so this file never touches a real native
// module, and SchedulableTriggerInputTypes' values are reproduced exactly
// as confirmed in node_modules/expo-notifications/build/Notifications.types.d.ts.
// Jest hoists this call above the imports above regardless of source position.
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly' },
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

const t = ((key: string) => key) as unknown as (key: string) => string;

function mockApi(overrides: Partial<NotificationsApi> = {}): NotificationsApi {
  return {
    getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
    cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
    scheduleNotificationAsync: jest.fn().mockResolvedValue('id'),
    ...overrides,
  };
}

describe('toExpoWeekday', () => {
  // Our convention: 1=Mon..7=Sun. Expo's: 1=Sun..7=Sat (confirmed in
  // node_modules/expo-notifications/build/Notifications.types.d.ts).
  it.each([
    [1, 2], // Monday -> Expo Monday
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 6],
    [6, 7], // Saturday -> Expo Saturday
    [7, 1], // Sunday -> Expo Sunday
  ])('maps our weekday %i to expo weekday %i', (ours, expo) => {
    expect(toExpoWeekday(ours as 1 | 2 | 3 | 4 | 5 | 6 | 7)).toBe(expo);
  });
});

describe('cancelAllReminders', () => {
  it('cancels only identifiers under the ccall-reminder: prefix, leaving others untouched', async () => {
    const api = mockApi({
      getAllScheduledNotificationsAsync: jest
        .fn()
        .mockResolvedValue([{ identifier: `${REMINDER_ID_PREFIX}meal-breakfast` }, { identifier: 'some-other-plugin:xyz' }]),
    });
    await cancelAllReminders(api);
    expect(api.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(api.cancelScheduledNotificationAsync).toHaveBeenCalledWith(`${REMINDER_ID_PREFIX}meal-breakfast`);
  });

  it('cancels nothing when nothing of ours is scheduled', async () => {
    const api = mockApi({ getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([{ identifier: 'unrelated' }]) });
    await cancelAllReminders(api);
    expect(api.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });
});

describe('syncReminders', () => {
  const enabledSettings: ReminderSettings = {
    ...DEFAULT_REMINDER_SETTINGS,
    meals: { ...DEFAULT_REMINDER_SETTINGS.meals, breakfast: { enabled: true, time: { hour: 8, minute: 0 } } },
  };

  it('cancels existing reminders before scheduling the new plan', async () => {
    const callOrder: string[] = [];
    const api = mockApi({
      getAllScheduledNotificationsAsync: jest.fn().mockImplementation(async () => {
        callOrder.push('list');
        return [{ identifier: `${REMINDER_ID_PREFIX}old` }];
      }),
      cancelScheduledNotificationAsync: jest.fn().mockImplementation(async () => {
        callOrder.push('cancel');
      }),
      scheduleNotificationAsync: jest.fn().mockImplementation(async () => {
        callOrder.push('schedule');
        return 'id';
      }),
    });

    await syncReminders(enabledSettings, t as never, api);

    expect(callOrder).toEqual(['list', 'cancel', 'schedule']);
  });

  it('schedules exactly N notifications for N enabled plan items', async () => {
    const settings: ReminderSettings = {
      ...DEFAULT_REMINDER_SETTINGS,
      meals: {
        breakfast: { enabled: true, time: { hour: 8, minute: 0 } },
        lunch: { enabled: true, time: { hour: 13, minute: 0 } },
        dinner: { enabled: false, time: { hour: 19, minute: 0 } },
      },
      weighIn: { enabled: true, weekdays: [1, 2], time: { hour: 8, minute: 0 } },
    };
    const api = mockApi();
    await syncReminders(settings, t as never, api);
    // 2 meals + 2 weigh-in weekdays = 4.
    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(4);
  });

  it('builds a WEEKLY trigger (mapped weekday) for a weigh-in item, and a DAILY trigger for a meal', async () => {
    const settings: ReminderSettings = {
      ...DEFAULT_REMINDER_SETTINGS,
      meals: { ...DEFAULT_REMINDER_SETTINGS.meals, breakfast: { enabled: true, time: { hour: 8, minute: 30 } } },
      weighIn: { enabled: true, weekdays: [1], time: { hour: 7, minute: 0 } }, // our Monday
    };
    const api = mockApi();
    await syncReminders(settings, t as never, api);

    const calls = (api.scheduleNotificationAsync as jest.Mock).mock.calls.map((call) => call[0]);
    const mealCall = calls.find((call) => call.identifier === `${REMINDER_ID_PREFIX}meal-breakfast`);
    const weighCall = calls.find((call) => call.identifier === `${REMINDER_ID_PREFIX}weigh-1`);

    expect(mealCall.trigger).toEqual({ type: 'daily', channelId: 'reminders', hour: 8, minute: 30 });
    // Our Monday (1) -> Expo weekday 2.
    expect(weighCall.trigger).toEqual({ type: 'weekly', channelId: 'reminders', weekday: 2, hour: 7, minute: 0 });
  });

  it('does not throw when a single scheduleNotificationAsync call rejects, and still schedules the rest', async () => {
    const settings: ReminderSettings = {
      ...DEFAULT_REMINDER_SETTINGS,
      meals: {
        breakfast: { enabled: true, time: { hour: 8, minute: 0 } },
        lunch: { enabled: true, time: { hour: 13, minute: 0 } },
        dinner: { enabled: false, time: { hour: 19, minute: 0 } },
      },
    };
    let callCount = 0;
    const api = mockApi({
      scheduleNotificationAsync: jest.fn().mockImplementation(async () => {
        callCount += 1;
        if (callCount === 1) {
          throw new Error('boom');
        }
        return 'id';
      }),
    });

    await expect(syncReminders(settings, t as never, api)).resolves.toBeUndefined();
    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });

  it('sets the identifier under the ccall-reminder: prefix with data.source for tap-time routing', async () => {
    const api = mockApi();
    await syncReminders(enabledSettings, t as never, api);
    const call = (api.scheduleNotificationAsync as jest.Mock).mock.calls[0][0];
    expect(call.identifier.startsWith(REMINDER_ID_PREFIX)).toBe(true);
    expect(call.content.data).toEqual({ source: 'ccall-reminder', kind: 'meal' });
  });
});

describe('syncReminders serialization and channel', () => {
  const withBreakfast: ReminderSettings = {
    ...DEFAULT_REMINDER_SETTINGS,
    meals: { ...DEFAULT_REMINDER_SETTINGS.meals, breakfast: { enabled: true, time: { hour: 8, minute: 0 } } },
  };

  it('puts every trigger on the reminders Android channel', async () => {
    const api = mockApi();
    await syncReminders(withBreakfast, t as never, api);
    const request = (api.scheduleNotificationAsync as jest.Mock).mock.calls[0][0];
    expect(request.trigger.channelId).toBe('reminders');
  });

  it('never runs two syncs concurrently (the second waits for the first to finish)', async () => {
    const events: string[] = [];
    let releaseFirst: () => void = () => {};
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let listCalls = 0;
    const api = mockApi({
      getAllScheduledNotificationsAsync: jest.fn().mockImplementation(async () => {
        listCalls += 1;
        events.push(`list${listCalls}`);
        if (listCalls === 1) {
          await firstGate;
        }
        return [];
      }),
      scheduleNotificationAsync: jest.fn().mockImplementation(async () => {
        events.push(`schedule${listCalls}`);
        return 'id';
      }),
    });
    const first = syncReminders(withBreakfast, t as never, api);
    const second = syncReminders(DEFAULT_REMINDER_SETTINGS, t as never, api);
    await Promise.resolve();
    await Promise.resolve();
    // Second sync must not have started listing while the first is blocked.
    expect(events).toEqual(['list1']);
    releaseFirst();
    await Promise.all([first, second]);
    expect(events).toEqual(['list1', 'schedule1', 'list2']);
  });

  it('keeps syncing after an earlier sync rejected', async () => {
    const failing = mockApi({ getAllScheduledNotificationsAsync: jest.fn().mockRejectedValue(new Error('boom')) });
    await expect(syncReminders(withBreakfast, t as never, failing)).rejects.toThrow('boom');
    const ok = mockApi();
    await syncReminders(withBreakfast, t as never, ok);
    expect(ok.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });
});


import * as Notifications from 'expo-notifications';
import type { TFunction } from 'i18next';

import { buildReminderPlan, type ReminderPlanItem } from './reminder-plan';
import type { ReminderSettings, ReminderWeekday } from './reminder-settings';

// Every reminder we schedule gets an identifier under this prefix, purely so
// a later sync can find and cancel exactly our own notifications without
// touching anything scheduled by some other feature (see cancelAllReminders).
export const REMINDER_ID_PREFIX = 'ccall-reminder:';

// Android notification channel our reminders are posted to (created at
// startup in _layout.tsx). Without `channelId` on each trigger Android would
// silently use the fallback channel instead.
export const REMINDER_CHANNEL_ID = 'reminders';

export interface ScheduledNotificationLike {
  identifier: string;
}

export interface NotificationsApiScheduleRequest {
  identifier: string;
  content: { title: string; body: string; data: Record<string, unknown> };
  trigger: Notifications.DailyTriggerInput | Notifications.WeeklyTriggerInput;
}

// Thin, injectable interface over the handful of expo-notifications calls
// this module needs — a test passes a mock implementing this shape instead
// of the real module, so none of these tests ever touch a native module.
export interface NotificationsApi {
  getAllScheduledNotificationsAsync: () => Promise<ScheduledNotificationLike[]>;
  cancelScheduledNotificationAsync: (identifier: string) => Promise<void>;
  scheduleNotificationAsync: (request: NotificationsApiScheduleRequest) => Promise<string>;
}

export const defaultNotificationsApi: NotificationsApi = {
  getAllScheduledNotificationsAsync: () => Notifications.getAllScheduledNotificationsAsync(),
  cancelScheduledNotificationAsync: (identifier) => Notifications.cancelScheduledNotificationAsync(identifier),
  scheduleNotificationAsync: (request) => Notifications.scheduleNotificationAsync(request),
};

/**
 * OUR weekday convention (see reminder-settings.ts) is 1=Monday...7=Sunday.
 * expo-notifications' WeeklyTriggerInput uses a DIFFERENT convention —
 * confirmed in the installed package (node_modules/expo-notifications/build/
 * Notifications.types.d.ts): "Weekdays are specified with a number from 1
 * through 7, with 1 indicating Sunday." Getting this backwards would fire
 * every weekly reminder on the wrong day, silently.
 */
export function toExpoWeekday(ourWeekday: ReminderWeekday): number {
  return ourWeekday === 7 ? 1 : ourWeekday + 1;
}

function toTrigger(item: ReminderPlanItem): Notifications.DailyTriggerInput | Notifications.WeeklyTriggerInput {
  if (item.weekday !== undefined) {
    return {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      channelId: REMINDER_CHANNEL_ID,
      weekday: toExpoWeekday(item.weekday),
      hour: item.hour,
      minute: item.minute,
    };
  }
  return {
    type: Notifications.SchedulableTriggerInputTypes.DAILY,
    channelId: REMINDER_CHANNEL_ID,
    hour: item.hour,
    minute: item.minute,
  };
}

/** Cancels every notification WE previously scheduled (matched by the
 * `ccall-reminder:` identifier prefix) — anything scheduled by some other
 * feature is left untouched. */
export async function cancelAllReminders(api: NotificationsApi = defaultNotificationsApi): Promise<void> {
  const existing = await api.getAllScheduledNotificationsAsync();
  const ours = existing.filter((notification) => notification.identifier.startsWith(REMINDER_ID_PREFIX));
  await Promise.all(ours.map((notification) => api.cancelScheduledNotificationAsync(notification.identifier)));
}

/**
 * Cancels all of our previously-scheduled reminders, then schedules the
 * plan derived from the current settings, in that order. A single item
 * failing to schedule (e.g. a transient OS error) is swallowed so it never
 * blocks the rest of the plan or throws out of this function — see the
 * reminders.tsx screen for how a genuine list/cancel failure (which DOES
 * propagate) is surfaced as a soft message instead.
 */
// Syncs are serialized: every tap on a time stepper triggers one, and two
// overlapping "cancel everything, then schedule the plan" runs could
// interleave (A cancels, B cancels, A schedules, B schedules) and leave an
// item from the OLDER plan scheduled that the newer plan doesn't contain.
let syncChain: Promise<unknown> = Promise.resolve();

export function syncReminders(
  settings: ReminderSettings,
  t: TFunction,
  api: NotificationsApi = defaultNotificationsApi
): Promise<void> {
  const run = syncChain.then(() => runSync(settings, t, api));
  // The chain itself must never stay rejected, or every later sync would be
  // skipped; the caller still sees the rejection through `run`.
  syncChain = run.catch(() => {});
  return run;
}

async function runSync(settings: ReminderSettings, t: TFunction, api: NotificationsApi): Promise<void> {
  await cancelAllReminders(api);

  const plan = buildReminderPlan(settings, t);
  await Promise.all(
    plan.map((item) =>
      api
        .scheduleNotificationAsync({
          identifier: `${REMINDER_ID_PREFIX}${item.id}`,
          content: { title: item.title, body: item.body, data: { source: 'ccall-reminder', kind: item.kind } },
          trigger: toTrigger(item),
        })
        .catch(() => {})
    )
  );
}

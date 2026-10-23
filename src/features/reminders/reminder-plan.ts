import type { TFunction } from 'i18next';

import type { ReminderSettings, ReminderWeekday } from './reminder-settings';

export type ReminderKind = 'meal' | 'water' | 'weigh-in' | 'weekly-summary';

export interface ReminderPlanItem {
  // Stable and deterministic for a given settings shape — e.g. 'meal-breakfast',
  // 'water-1000' (10:00), 'weigh-2' (Tuesday, our 1=Mon..7=Sun convention), 'weekly'.
  id: string;
  kind: ReminderKind;
  hour: number;
  minute: number;
  weekday?: ReminderWeekday;
  title: string;
  body: string;
}

// iOS caps an app at 64 scheduled local notifications; this is the plan's
// own self-imposed budget, with headroom below that hard limit.
export const MAX_REMINDER_PLAN_ITEMS = 60;

const MEAL_KEYS = ['breakfast', 'lunch', 'dinner'] as const;

function buildMealItems(settings: ReminderSettings, t: TFunction): ReminderPlanItem[] {
  return MEAL_KEYS.filter((meal) => settings.meals[meal].enabled).map((meal) => ({
    id: `meal-${meal}`,
    kind: 'meal' as const,
    hour: settings.meals[meal].time.hour,
    minute: settings.meals[meal].time.minute,
    title: t(`reminders.meal.${meal}Title`),
    body: t(`reminders.meal.${meal}Body`),
  }));
}

function buildWaterItems(settings: ReminderSettings, t: TFunction): ReminderPlanItem[] {
  if (!settings.water.enabled) {
    return [];
  }
  const startMinutes = settings.water.windowStart.hour * 60 + settings.water.windowStart.minute;
  const endMinutes = settings.water.windowEnd.hour * 60 + settings.water.windowEnd.minute;
  if (startMinutes >= endMinutes) {
    // Misconfigured window ("start >= end") — no water reminders rather
    // than guessing what was meant.
    return [];
  }
  const stepMinutes = settings.water.intervalHours * 60;
  const title = t('reminders.water.title');
  const body = t('reminders.water.body');
  const items: ReminderPlanItem[] = [];
  for (let minutes = startMinutes; minutes <= endMinutes; minutes += stepMinutes) {
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;
    items.push({ id: `water-${hour}${String(minute).padStart(2, '0')}`, kind: 'water', hour, minute, title, body });
  }
  return items;
}

function buildWeighInItems(settings: ReminderSettings, t: TFunction): ReminderPlanItem[] {
  if (!settings.weighIn.enabled) {
    return [];
  }
  const title = t('reminders.weighIn.title');
  const body = t('reminders.weighIn.body');
  // Dedupe defensively — settings read from disk could (in theory) contain
  // repeated weekdays; duplicate ids would otherwise collide when scheduling.
  const uniqueWeekdays = [...new Set(settings.weighIn.weekdays)];
  return uniqueWeekdays.map((weekday) => ({
    id: `weigh-${weekday}`,
    kind: 'weigh-in' as const,
    hour: settings.weighIn.time.hour,
    minute: settings.weighIn.time.minute,
    weekday,
    title,
    body,
  }));
}

function buildWeeklySummaryItem(settings: ReminderSettings, t: TFunction): ReminderPlanItem[] {
  if (!settings.weeklySummary.enabled) {
    return [];
  }
  return [
    {
      id: 'weekly',
      kind: 'weekly-summary',
      hour: settings.weeklySummary.time.hour,
      minute: settings.weeklySummary.time.minute,
      weekday: settings.weeklySummary.weekday,
      // Static text (no background computation) — see task point 1.
      title: t('reminders.weeklySummary.title'),
      body: t('reminders.weeklySummary.body'),
    },
  ];
}

/**
 * Turns the user's reminder settings into a flat, deterministic list of
 * notifications to schedule. Water generates one item per hour-slot inside
 * its window (inclusive of both ends); everything else is at most one item
 * per enabled toggle (weigh-in: one per selected weekday).
 */
export function buildReminderPlan(settings: ReminderSettings, t: TFunction): ReminderPlanItem[] {
  const nonWater = [
    ...buildMealItems(settings, t),
    ...buildWeighInItems(settings, t),
    ...buildWeeklySummaryItem(settings, t),
  ];
  const water = buildWaterItems(settings, t);

  const total = nonWater.length + water.length;
  if (total <= MAX_REMINDER_PLAN_ITEMS) {
    return [...nonWater, ...water];
  }

  // Over budget: trim water first (the most numerous, least individually
  // critical category) before ever dropping a meal/weigh-in/summary reminder.
  const waterBudget = Math.max(0, MAX_REMINDER_PLAN_ITEMS - nonWater.length);
  return [...nonWater, ...water.slice(0, waterBudget)];
}

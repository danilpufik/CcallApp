import { getWeekStart, weekDates } from '@/features/meal-plan/week';

/** The 7 dates (Mon..Sun) of the week containing `date` — thin wrapper so
 * call sites don't have to chain `weekDates(getWeekStart(date))` themselves,
 * built entirely on meal-plan/week's Monday-start math (not duplicated). */
export function weekDays(date: string): string[] {
  return weekDates(getWeekStart(date));
}

/** Which of `dates` have at least one food-log entry, from a single
 * already-fetched batch of `{ date }` rows (one query for the whole week,
 * not one per day). */
export function hasRecordsByDay(logs: { date: string }[], dates: string[]): Record<string, boolean> {
  const present = new Set(logs.map((log) => log.date));
  const result: Record<string, boolean> = {};
  for (const date of dates) {
    result[date] = present.has(date);
  }
  return result;
}

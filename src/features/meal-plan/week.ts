import { addDays, getLocalDateString } from '@/lib/date';

// Built entirely on getLocalDateString/addDays' local-Date arithmetic (no
// toISOString/UTC math) — a date-only calendar computation, so it's immune
// to both timezone offset and DST: JS Date.setDate() rolls the calendar day
// forward/back correctly across a DST boundary since we only ever read the
// resulting year/month/day back out, never a wall-clock time.

/** Monday of the week containing dateString, as YYYY-MM-DD. */
export function getWeekStart(dateString: string): string {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year!, month! - 1, day);
  const weekday = date.getDay(); // 0=Sun..6=Sat
  const offsetToMonday = weekday === 0 ? -6 : 1 - weekday;
  date.setDate(date.getDate() + offsetToMonday);
  return getLocalDateString(date);
}

/** The 7 dates of the week starting at weekStart (itself a Monday), Mon..Sun. */
export function weekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

/** weekStart shifted by deltaWeeks whole weeks (negative = earlier). */
export function shiftWeek(weekStart: string, deltaWeeks: number): string {
  return addDays(weekStart, deltaWeeks * 7);
}

/** "DD.MM–DD.MM" — shared between meal-plan.tsx and shopping-list.tsx so
 * the week range reads identically on both screens. No Intl/new deps. */
export function formatRangeLabel(weekStart: string, weekEnd: string): string {
  const [, startMonth, startDay] = weekStart.split('-');
  const [, endMonth, endDay] = weekEnd.split('-');
  return `${startDay}.${startMonth}–${endDay}.${endMonth}`;
}

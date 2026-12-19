import { daysSinceEpoch } from '@/features/adaptive/adaptive-target';
import { addDays } from '@/lib/date';

export type StreakState = 'none' | 'active-logged' | 'active-pending';

export interface StreakResult {
  /** Days actually logged in the current, still-alive streak. A forgiven
   * grace day does not add to this count. */
  current: number;
  /** The longest such streak anywhere in the history given. */
  longest: number;
  loggedToday: boolean;
  state: StreakState;
  /** The most recent forgiven day in the current streak, or `null`. */
  graceUsedOn: string | null;
  /** Whether one more missed day, starting from tomorrow, would still be
   * forgiven (no grace day already used in the trailing 7-day window). */
  graceAvailable: boolean;
}

const GRACE_WINDOW_DAYS = 7;

const VALID_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Rejects anything that isn't a real calendar date in 'YYYY-MM-DD' form
 * (matches `parseDisplayDate`'s round-trip-check idiom in `lib/date.ts`) and
 * dedupes, so a caller's raw query rows never need to be pre-cleaned. */
function sanitizeDates(dates: readonly string[]): string[] {
  const seen = new Set<string>();
  for (const raw of dates) {
    if (!VALID_DATE.test(raw)) {
      continue;
    }
    const [year, month, day] = raw.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      continue;
    }
    seen.add(raw);
  }
  return [...seen];
}

/**
 * A tracker-for-food's streak: a day counts the moment it has at least one
 * food log, regardless of how much or how little was eaten. See the D25
 * "Філософія" note this implements — no rewards tied to weight, calories, or
 * "perfect" days, only to the habit of writing something down.
 *
 * Grace day: a single missed day is forgiven (doesn't break the streak, but
 * isn't counted in `current` either) when the day before it was logged, the
 * day after it was logged (or is today and still pending), and no other
 * grace day already fell in the trailing 7-day window ending on it. Two
 * missed days in a row are never forgiven.
 *
 * All day arithmetic goes through `daysSinceEpoch` (integer day numbers),
 * never raw `Date` ± 24h — the latter silently miscounts across a DST
 * transition, this doesn't (verified against the actual Europe/Kyiv 2026
 * transitions in this module's test file).
 */
export function computeStreak(loggedDates: readonly string[], today: string): StreakResult {
  const clean = sanitizeDates(loggedDates);
  const todayDay = daysSinceEpoch(today);
  const loggedDays = new Set(clean.map(daysSinceEpoch));
  const loggedToday = loggedDays.has(todayDay);

  if (loggedDays.size === 0) {
    return { current: 0, longest: 0, loggedToday: false, state: 'none', graceUsedOn: null, graceAvailable: false };
  }

  const minDay = Math.min(...loggedDays);

  let longest = 0;
  let runCount = 0;
  let forgivenInRun: number[] = [];

  for (let day = minDay; day <= todayDay; day++) {
    if (loggedDays.has(day)) {
      runCount += 1;
      continue;
    }
    if (day === todayDay) {
      // Today isn't logged yet, but the day isn't over — this doesn't
      // break anything, it just means the run can't grow any further today.
      break;
    }
    const prevLogged = loggedDays.has(day - 1);
    const nextLogged = loggedDays.has(day + 1) || (day + 1 === todayDay && !loggedToday);
    const windowClear = !forgivenInRun.some((forgivenDay) => forgivenDay >= day - (GRACE_WINDOW_DAYS - 1));
    if (prevLogged && nextLogged && windowClear) {
      forgivenInRun.push(day);
      continue;
    }
    longest = Math.max(longest, runCount);
    runCount = 0;
    forgivenInRun = [];
  }
  longest = Math.max(longest, runCount);

  const state: StreakState = runCount === 0 ? 'none' : loggedToday ? 'active-logged' : 'active-pending';
  const lastGraceDay = forgivenInRun.length > 0 ? forgivenInRun[forgivenInRun.length - 1]! : null;
  // Converts an epoch-day integer back to a date string anchored on the
  // known-correct (today, todayDay) pair via `addDays` — `daysSinceEpoch`'s
  // integer is derived from a local-midnight instant, so reading UTC
  // calendar fields back off of it directly is off by a day in most
  // timezones (confirmed empirically here); `addDays` uses the same
  // local-Date-field idiom `daysSinceEpoch` does, so the two stay consistent.
  const graceUsedOn = state === 'none' || lastGraceDay === null ? null : addDays(today, lastGraceDay - todayDay);
  const graceAvailable = state !== 'none' && !forgivenInRun.some((forgivenDay) => forgivenDay >= todayDay - (GRACE_WINDOW_DAYS - 1));

  return { current: runCount, longest, loggedToday, state, graceUsedOn, graceAvailable };
}

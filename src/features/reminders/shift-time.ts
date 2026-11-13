import type { TimeOfDay } from './reminder-settings';

const MINUTES_PER_DAY = 24 * 60;

/** Circular time-of-day arithmetic — wraps around midnight in both
 * directions (23:50 + 15 -> 00:05, 00:05 - 15 -> 23:50). The double modulo
 * handles any magnitude of `deltaMinutes`, including more than a full day,
 * without a loop. */
export function shiftTime(time: TimeOfDay, deltaMinutes: number): TimeOfDay {
  const current = time.hour * 60 + time.minute;
  const next = (((current + deltaMinutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return { hour: Math.floor(next / 60), minute: next % 60 };
}

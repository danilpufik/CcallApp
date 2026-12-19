import { useMemo } from 'react';

import { useFoodLogs } from '@/features/food-log/use-today-food-logs';
import { getLocalDateString } from '@/lib/date';

import { computeStreak, type StreakResult } from './streak';
import { useLoggedDates } from './use-logged-dates';

export interface StreakQuery extends StreakResult {
  isLoading: boolean;
  /** First launch offline, nothing cached yet — same convention as the
   * "Сьогодні" screen's own `isPausedWithoutData`. */
  isPausedWithoutData: boolean;
}

/** `useLoggedDates` only refetches when online, so right after adding
 * today's first entry while offline it wouldn't know yet that today
 * qualifies. `useFoodLogs(today)` is the same query the "add food" button
 * already updates optimistically (see food-log-mutations.ts), so merging
 * its cached entries in here makes the streak flip to "logged" instantly,
 * offline included, without waiting on a network round-trip. */
export function useStreak(): StreakQuery {
  const today = getLocalDateString();
  const loggedDatesQuery = useLoggedDates();
  const todayFoodLogs = useFoodLogs(today);

  const isPausedWithoutData = loggedDatesQuery.fetchStatus === 'paused' && loggedDatesQuery.data === undefined;

  const mergedDates = useMemo(() => {
    const base = loggedDatesQuery.data ?? [];
    const hasTodayEntry = (todayFoodLogs.data ?? []).length > 0;
    if (hasTodayEntry && !base.includes(today)) {
      return [...base, today];
    }
    return base;
  }, [loggedDatesQuery.data, todayFoodLogs.data, today]);

  const streak = useMemo(() => computeStreak(mergedDates, today), [mergedDates, today]);

  return { ...streak, isLoading: loggedDatesQuery.isLoading, isPausedWithoutData };
}

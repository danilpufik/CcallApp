import { useMemo } from 'react';

import { useDailyTotals } from '@/features/food-log/use-daily-totals';
import { resolveMacroTargets } from '@/features/profile/macro-targets';
import { useProfile } from '@/features/profile/use-profile';
import { useWeightLogs } from '@/features/weight-log/use-weight-logs';
import { addDays, getLocalDateString } from '@/lib/date';

import {
  classifyWeeklyReviewDay,
  computeWeeklyReview,
  type WeeklyReviewDay,
  type WeeklyReviewDayStatus,
  type WeeklyReviewResult,
} from './weekly-review';

const REVIEW_WINDOW_DAYS = 7;
const WEIGHT_TREND_WINDOW_DAYS = 28;

export interface WeeklyReviewQuery {
  isLoading: boolean;
  isUnavailable: boolean;
  result: WeeklyReviewResult | null;
  /** One entry per reviewed day, same order as `result` was computed from —
   * for the card's 7-dot indicator, so it never has to re-derive the
   * on-target/off-target/unlogged rules itself. */
  dayStatuses: WeeklyReviewDayStatus[];
  /** The 7-day window's bounds (oldest..yesterday), for the card's header. */
  rangeStart: string;
  rangeEnd: string;
}

/** Composes existing queries (daily_nutrition_totals RPC via useDailyTotals,
 * weight_logs via useWeightLogs, profile) into the weekly review — no new
 * Supabase queries. Both underlying queries persist to the offline cache
 * already (see query-client.ts's PERSISTABLE_QUERY_KEYS), so this works from
 * cache while offline like every other progress card. */
export function useWeeklyReview(): WeeklyReviewQuery {
  const profileQuery = useProfile();
  // +1 day: daily_nutrition_totals is always "the last N days including
  // today" — fetching 8 and dropping today's (incomplete) entry below avoids
  // a second query just to shift the window back by one day.
  const dailyTotalsQuery = useDailyTotals(REVIEW_WINDOW_DAYS + 1);
  const weightLogsQuery = useWeightLogs(WEIGHT_TREND_WINDOW_DAYS);

  const isLoading = profileQuery.isLoading || dailyTotalsQuery.isLoading || weightLogsQuery.isLoading;
  const isUnavailable = !!profileQuery.error || !!dailyTotalsQuery.error || !!weightLogsQuery.error;

  const today = getLocalDateString();
  const rangeStart = addDays(today, -REVIEW_WINDOW_DAYS);
  const rangeEnd = addDays(today, -1);

  const weightLogs = weightLogsQuery.data;
  const latestWeightKg = weightLogs && weightLogs.length > 0 ? weightLogs[weightLogs.length - 1].weight_kg : null;
  const dailyTotals = dailyTotalsQuery.data;
  const profile = profileQuery.data;

  const days: WeeklyReviewDay[] = useMemo(() => {
    if (!dailyTotals) {
      return [];
    }
    const totalsByDate = new Map(dailyTotals.map((entry) => [entry.date, entry]));
    const window: WeeklyReviewDay[] = [];
    for (let offset = REVIEW_WINDOW_DAYS; offset >= 1; offset--) {
      const date = addDays(today, -offset);
      const entry = totalsByDate.get(date);
      window.push({
        date,
        kcal: entry?.calories ?? 0,
        proteinG: entry?.protein_g ?? 0,
        logged: entry !== undefined,
      });
    }
    return window;
  }, [dailyTotals, today]);

  const result = useMemo(() => {
    if (!profile || !dailyTotals || !weightLogs) {
      return null;
    }
    const macroTargets = resolveMacroTargets(profile);
    return computeWeeklyReview({
      days,
      calorieTarget: profile.daily_calorie_target,
      proteinTargetG: macroTargets.proteinG,
      weights: weightLogs.map((log) => ({ date: log.date, weightKg: log.weight_kg })),
      goalWeightKg: profile.goal_weight_kg,
      currentWeightKg: latestWeightKg ?? profile.weight_kg,
    });
  }, [profile, dailyTotals, weightLogs, days, latestWeightKg]);

  const dayStatuses = useMemo(
    () => (profile ? days.map((day) => classifyWeeklyReviewDay(day, profile.daily_calorie_target)) : []),
    [days, profile]
  );

  return { isLoading, isUnavailable, result, dayStatuses, rangeStart, rangeEnd };
}

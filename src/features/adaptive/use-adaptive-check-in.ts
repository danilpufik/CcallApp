import { useMemo } from 'react';

import { useDailyTotals } from '@/features/food-log/use-daily-totals';
import { useProfile, type Profile } from '@/features/profile/use-profile';
import { useWeightLogs } from '@/features/weight-log/use-weight-logs';
import { getLocalDateString } from '@/lib/date';

import { ADAPTIVE_WINDOW_DAYS, computeAdaptiveCheckIn, type AdaptiveCheckInResult } from './adaptive-target';

export interface AdaptiveCheckInQuery {
  isLoading: boolean;
  isUnavailable: boolean;
  result: AdaptiveCheckInResult | null;
  profile: Profile | null;
  /** The weight the adaptive module itself resolved as "current" (the latest
   * entry within its window) — reused by the Apply action as the macro-split
   * reference weight, same `min(latest weight, goal weight)` rule
   * `calculateCalorieTargets` uses, so it's not recomputed differently here. */
  latestWeightKg: number | null;
}

/** Composes the existing weight-log/food-log/profile queries (no new DB
 * queries) into the free, MacroFactor-style weekly check-in — see
 * features/adaptive/adaptive-target.ts for the pure calculation. */
export function useAdaptiveCheckIn(): AdaptiveCheckInQuery {
  const profileQuery = useProfile();
  const weightLogsQuery = useWeightLogs(ADAPTIVE_WINDOW_DAYS);
  const dailyTotalsQuery = useDailyTotals(ADAPTIVE_WINDOW_DAYS);

  const isLoading = profileQuery.isLoading || weightLogsQuery.isLoading || dailyTotalsQuery.isLoading;
  const isUnavailable = !!profileQuery.error || !!weightLogsQuery.error || !!dailyTotalsQuery.error;

  const weightLogs = weightLogsQuery.data;
  const latestWeightKg = weightLogs && weightLogs.length > 0 ? weightLogs[weightLogs.length - 1].weight_kg : null;

  const result = useMemo(() => {
    const profile = profileQuery.data;
    const dailyTotals = dailyTotalsQuery.data;
    if (!profile || !weightLogs || !dailyTotals) {
      return null;
    }
    return computeAdaptiveCheckIn({
      weights: weightLogs.map((log) => ({ date: log.date, weightKg: log.weight_kg })),
      intake: dailyTotals.map((entry) => ({ date: entry.date, calories: entry.calories })),
      currentCalorieTarget: profile.daily_calorie_target,
      goalWeightKg: profile.goal_weight_kg,
      timeframeWeeks: profile.timeframe_weeks,
      sex: profile.sex,
      today: getLocalDateString(),
    });
  }, [profileQuery.data, weightLogs, dailyTotalsQuery.data]);

  return { isLoading, isUnavailable, result, profile: profileQuery.data ?? null, latestWeightKg };
}

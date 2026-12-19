import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { useStreak } from '@/features/streak/use-streak';
import { supabase } from '@/lib/supabase';

import { evaluateAchievements, type AchievementCountKey, type AchievementProgress, type AchievementStats } from './achievements';

const COUNT_TABLES: Record<AchievementCountKey, string> = {
  foodLogs: 'food_logs',
  weightLogs: 'weight_logs',
  waterLogs: 'water_logs',
  workoutLogs: 'workout_logs',
  bodyMeasurements: 'body_measurements',
  savedFoods: 'saved_foods',
  recipes: 'recipes',
  mealTemplates: 'meal_templates',
  mealPlanEntries: 'meal_plan_entries',
};

const ZERO_COUNTS: Record<AchievementCountKey, number> = {
  foodLogs: 0,
  weightLogs: 0,
  waterLogs: 0,
  workoutLogs: 0,
  bodyMeasurements: 0,
  savedFoods: 0,
  recipes: 0,
  mealTemplates: 0,
  mealPlanEntries: 0,
};

/** A single table's count failing (timeout, RLS hiccup, etc.) falls back to
 * 0 for that table alone rather than failing the whole query — per D25's
 * "не ламати екран: показати те, що вдалось". A table that happens to fail
 * can under-report an achievement as locked until the next successful
 * fetch; it never crashes the screen or hides every other achievement. */
async function fetchCount(table: string, userId: string): Promise<number> {
  const { count, error } = await supabase.from(table).select('id', { count: 'exact', head: true }).eq('user_id', userId);
  if (error) {
    return 0;
  }
  return count ?? 0;
}

export interface AchievementStatsQuery {
  achievements: AchievementProgress[];
  stats: AchievementStats;
  isLoading: boolean;
  isPausedWithoutData: boolean;
}

/** Counts are only fetched while `enabled` (the achievements screen is
 * open) — nothing here runs in the background on every app launch. */
export function useAchievementStats(enabled: boolean): AchievementStatsQuery {
  const { session } = useAuth();
  const userId = session?.user.id;
  const streak = useStreak();

  const countsQuery = useQuery({
    queryKey: ['achievement-counts', userId],
    queryFn: async (): Promise<Record<AchievementCountKey, number>> => {
      const keys = Object.keys(COUNT_TABLES) as AchievementCountKey[];
      const values = await Promise.all(keys.map((key) => fetchCount(COUNT_TABLES[key], userId!)));
      const counts = { ...ZERO_COUNTS };
      keys.forEach((key, index) => {
        counts[key] = values[index]!;
      });
      return counts;
    },
    enabled: enabled && !!userId,
  });

  const isPausedWithoutData = countsQuery.fetchStatus === 'paused' && countsQuery.data === undefined;

  const stats: AchievementStats = {
    longestStreak: streak.longest,
    counts: countsQuery.data ?? ZERO_COUNTS,
  };

  return {
    achievements: evaluateAchievements(stats),
    stats,
    isLoading: enabled && (streak.isLoading || countsQuery.isLoading),
    isPausedWithoutData,
  };
}

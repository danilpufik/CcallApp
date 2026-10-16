import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { addDays, getLocalDateString } from '@/lib/date';
import { supabase } from '@/lib/supabase';

import type { DailyTotal } from './nutrition-stats';

export type { DailyTotal };

interface DailyNutritionTotalsRow {
  date: string;
  // PostgREST serializes `bigint` columns as JSON strings (to avoid JS
  // number-precision loss on large values), so these arrive as strings, not
  // numbers, even though the SQL function declares them `bigint`.
  calories: string;
  protein_g: string;
  carbs_g: string;
  fat_g: string;
  entries: number;
}

/**
 * One row per day (days with zero entries are simply absent — never a
 * zero-filled row) for the last `days` days, summed server-side via the
 * `daily_nutrition_totals` RPC (see supabase/migrations/20261016100000_*.sql)
 * instead of fetching raw food_logs — PostgREST caps a single response at
 * 1000 rows, which a year of logged meals can easily exceed.
 */
export function useDailyTotals(days: number) {
  const { session } = useAuth();
  const userId = session?.user.id;

  return useQuery({
    queryKey: ['daily-totals', userId, days],
    queryFn: async (): Promise<DailyTotal[]> => {
      const fromDate = addDays(getLocalDateString(), -(days - 1));
      const { data, error } = await supabase.rpc('daily_nutrition_totals', { p_from: fromDate });
      if (error) {
        throw error;
      }
      return ((data ?? []) as DailyNutritionTotalsRow[]).map((row) => ({
        date: row.date,
        calories: Number(row.calories),
        protein_g: Number(row.protein_g),
        carbs_g: Number(row.carbs_g),
        fat_g: Number(row.fat_g),
        entries: row.entries,
      }));
    },
    enabled: !!userId,
  });
}

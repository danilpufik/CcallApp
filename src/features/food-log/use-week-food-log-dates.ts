import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { weekDates } from '@/features/meal-plan/week';
import { supabase } from '@/lib/supabase';

/** One query for the whole week (not one per day) — just the `date` column,
 * for the week-strip's "has entries" dot under each day. */
export function useWeekFoodLogDates(weekStart: string) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const weekEnd = weekDates(weekStart)[6]!;

  return useQuery({
    queryKey: ['food-log-week-dates', userId, weekStart],
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase
        .from('food_logs')
        .select('date')
        .eq('user_id', userId!)
        .gte('date', weekStart)
        .lte('date', weekEnd);
      if (error) {
        throw error;
      }
      return data.map((row) => row.date);
    },
    enabled: !!userId,
  });
}

import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { addDays, getLocalDateString } from '@/lib/date';
import { supabase } from '@/lib/supabase';

const LOOKBACK_DAYS = 400;
const PAGE_SIZE = 1000;

/** Every distinct `food_logs.date` for this user in the last ~400 days —
 * enough history for even the `streak_100` achievement, fetched as a plain
 * column (not the `daily_nutrition_totals` RPC) so a day with any entry at
 * all counts, regardless of what was eaten. Paginated the same way
 * `use-data-export.ts` reads a whole table: `.range()` in 1000-row pages
 * until a short page comes back. */
export function useLoggedDates() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const from = addDays(getLocalDateString(), -(LOOKBACK_DAYS - 1));

  return useQuery({
    queryKey: ['logged-dates', userId],
    queryFn: async (): Promise<string[]> => {
      const dates: string[] = [];
      for (let start = 0; ; start += PAGE_SIZE) {
        const { data, error } = await supabase
          .from('food_logs')
          .select('date')
          .eq('user_id', userId!)
          .gte('date', from)
          .order('date', { ascending: true })
          .range(start, start + PAGE_SIZE - 1);
        if (error) {
          throw error;
        }
        dates.push(...data.map((row) => row.date));
        if (data.length < PAGE_SIZE) {
          break;
        }
      }
      return dates;
    },
    enabled: !!userId,
  });
}

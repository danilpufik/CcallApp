import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { supabase } from '@/lib/supabase';

import { dedupeRecentFoods } from './recent-foods';
import type { FoodLog } from './use-today-food-logs';

const RECENTS_FETCH_LIMIT = 300;
const RECENTS_DISPLAY_LIMIT = 20;

export function useRecentFoods() {
  const { session } = useAuth();
  const userId = session?.user.id;

  return useQuery({
    queryKey: ['food-recents', userId],
    queryFn: async (): Promise<FoodLog[]> => {
      const { data, error } = await supabase
        .from('food_logs')
        .select('*')
        .eq('user_id', userId!)
        .order('created_at', { ascending: false })
        .limit(RECENTS_FETCH_LIMIT);
      if (error) {
        throw error;
      }
      return dedupeRecentFoods(data, RECENTS_DISPLAY_LIMIT);
    },
    enabled: !!userId,
  });
}

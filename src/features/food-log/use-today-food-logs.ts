import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { getLocalDateString } from '@/lib/date';
import { supabase } from '@/lib/supabase';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodLog {
  id: string;
  user_id: string;
  date: string;
  meal_type: MealType;
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  created_at: string;
}

export interface NewFoodLog {
  meal_type: MealType;
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export function useTodayFoodLogs() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const today = getLocalDateString();
  const queryClient = useQueryClient();
  const queryKey = ['food-logs', userId, today];

  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<FoodLog[]> => {
      const { data, error } = await supabase
        .from('food_logs')
        .select('*')
        .eq('user_id', userId!)
        .eq('date', today)
        .order('created_at', { ascending: true });
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!userId,
  });

  const addFoodLog = useMutation({
    mutationFn: async (entry: NewFoodLog) => {
      if (!userId) {
        throw new Error('Не вдалося визначити користувача');
      }
      const { error } = await supabase.from('food_logs').insert({ ...entry, user_id: userId, date: today });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const updateFoodLog = useMutation({
    mutationFn: async ({ id, ...entry }: NewFoodLog & { id: string }) => {
      const { error } = await supabase.from('food_logs').update(entry).eq('id', id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const deleteFoodLog = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('food_logs').delete().eq('id', id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  return { ...query, addFoodLog, updateFoodLog, deleteFoodLog };
}

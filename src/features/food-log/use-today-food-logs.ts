import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { AppError } from '@/lib/app-error';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import {
  FOOD_LOG_ADD_KEY,
  FOOD_LOG_DELETE_KEY,
  FOOD_LOG_UPDATE_KEY,
  foodLogScopeId,
  type AddFoodLogVariables,
  type DeleteFoodLogVariables,
  type UpdateFoodLogVariables,
} from './food-log-mutations';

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

export function useFoodLogs(date: string) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryKey = ['food-logs', userId, date];
  const scope = { id: foodLogScopeId(userId ?? '', date) };

  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<FoodLog[]> => {
      const { data, error } = await supabase
        .from('food_logs')
        .select('*')
        .eq('user_id', userId!)
        .eq('date', date)
        .order('created_at', { ascending: true });
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!userId,
  });

  // mutationFn/onMutate/onSettled are registered once by mutationKey in
  // registerFoodLogMutationDefaults (see query-client.ts) — this hook only
  // builds the self-contained `variables` a queued mutation needs to
  // survive a restart, at the exact moment mutate() is called below.
  const addFoodLogMutation = useMutation<void, unknown, AddFoodLogVariables>({ mutationKey: FOOD_LOG_ADD_KEY, scope });
  const updateFoodLogMutation = useMutation<void, unknown, UpdateFoodLogVariables>({
    mutationKey: FOOD_LOG_UPDATE_KEY,
    scope,
  });
  const deleteFoodLogMutation = useMutation<void, unknown, DeleteFoodLogVariables>({
    mutationKey: FOOD_LOG_DELETE_KEY,
    scope,
  });

  const addFoodLog = {
    ...addFoodLogMutation,
    mutate: (entry: NewFoodLog, options?: Parameters<typeof addFoodLogMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return addFoodLogMutation.mutate({ userId, date, id: generateUuid(), entry }, options);
    },
  };

  const updateFoodLog = {
    ...updateFoodLogMutation,
    mutate: (
      { id, ...entry }: NewFoodLog & { id: string },
      options?: Parameters<typeof updateFoodLogMutation.mutate>[1]
    ) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return updateFoodLogMutation.mutate({ userId, date, id, entry }, options);
    },
  };

  const deleteFoodLog = {
    ...deleteFoodLogMutation,
    mutate: (id: string, options?: Parameters<typeof deleteFoodLogMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return deleteFoodLogMutation.mutate({ userId, date, id }, options);
    },
  };

  return { ...query, addFoodLog, updateFoodLog, deleteFoodLog };
}

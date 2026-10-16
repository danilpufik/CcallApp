import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { AppError } from '@/lib/app-error';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import {
  SAVED_FOOD_ADD_KEY,
  SAVED_FOOD_DELETE_KEY,
  SAVED_FOOD_UPDATE_KEY,
  savedFoodScopeId,
  type AddSavedFoodVariables,
  type DeleteSavedFoodVariables,
  type NewSavedFood,
  type SavedFoodPatch,
  type UpdateSavedFoodVariables,
} from './saved-food-mutations';

export interface SavedFood {
  id: string;
  user_id: string;
  name: string;
  brand: string | null;
  barcode: string | null;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  is_custom: boolean;
  created_at: string;
}

export function useSavedFoods() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryKey = ['saved-foods', userId];
  const scope = { id: savedFoodScopeId(userId ?? '') };

  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<SavedFood[]> => {
      const { data, error } = await supabase
        .from('saved_foods')
        .select('*')
        .eq('user_id', userId!)
        .order('created_at', { ascending: false });
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!userId,
  });

  // mutationFn/onMutate/onSettled are registered once in
  // registerSavedFoodMutationDefaults (see query-client.ts).
  const addMutation = useMutation<void, unknown, AddSavedFoodVariables>({ mutationKey: SAVED_FOOD_ADD_KEY, scope });
  const updateMutation = useMutation<void, unknown, UpdateSavedFoodVariables>({
    mutationKey: SAVED_FOOD_UPDATE_KEY,
    scope,
  });
  const deleteMutation = useMutation<void, unknown, DeleteSavedFoodVariables>({
    mutationKey: SAVED_FOOD_DELETE_KEY,
    scope,
  });

  const addSavedFood = {
    ...addMutation,
    mutate: (entry: NewSavedFood, options?: Parameters<typeof addMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return addMutation.mutate({ userId, id: generateUuid(), entry }, options);
    },
  };

  const updateSavedFood = {
    ...updateMutation,
    mutate: (
      { id, ...entry }: SavedFoodPatch & { id: string },
      options?: Parameters<typeof updateMutation.mutate>[1]
    ) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return updateMutation.mutate({ userId, id, entry }, options);
    },
  };

  const deleteSavedFood = {
    ...deleteMutation,
    mutate: (id: string, options?: Parameters<typeof deleteMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return deleteMutation.mutate({ userId, id }, options);
    },
  };

  return { ...query, addSavedFood, updateSavedFood, deleteSavedFood };
}

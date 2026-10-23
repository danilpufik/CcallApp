import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { AppError } from '@/lib/app-error';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import type { RecipePayload } from './recipe-form';
import {
  RECIPE_ADD_KEY,
  RECIPE_DELETE_KEY,
  RECIPE_UPDATE_KEY,
  recipeScopeId,
  type AddRecipeVariables,
  type DeleteRecipeVariables,
  type UpdateRecipeVariables,
} from './recipe-mutations';
import { parseRecipeRow, type Recipe } from './recipe-types';

export type { Recipe } from './recipe-types';

export function useRecipes() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryKey = ['recipes', userId];
  const scope = { id: recipeScopeId(userId ?? '') };

  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<Recipe[]> => {
      const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .eq('user_id', userId!)
        .order('created_at', { ascending: false });
      if (error) {
        throw error;
      }
      // A single malformed row (parseRecipeRow returns null) is dropped
      // rather than crashing the whole list — see recipe-types.ts.
      return data.map(parseRecipeRow).filter((row): row is Recipe => row !== null);
    },
    enabled: !!userId,
  });

  // mutationFn/onMutate/onSettled are registered once in
  // registerRecipeMutationDefaults (see query-client.ts).
  const addMutation = useMutation<void, unknown, AddRecipeVariables>({ mutationKey: RECIPE_ADD_KEY, scope });
  const updateMutation = useMutation<void, unknown, UpdateRecipeVariables>({ mutationKey: RECIPE_UPDATE_KEY, scope });
  const deleteMutation = useMutation<void, unknown, DeleteRecipeVariables>({ mutationKey: RECIPE_DELETE_KEY, scope });

  const addRecipe = {
    ...addMutation,
    mutate: (entry: RecipePayload, options?: Parameters<typeof addMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return addMutation.mutate({ userId, id: generateUuid(), entry }, options);
    },
  };

  const updateRecipe = {
    ...updateMutation,
    mutate: ({ id, ...entry }: RecipePayload & { id: string }, options?: Parameters<typeof updateMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return updateMutation.mutate({ userId, id, entry, updatedAt: new Date().toISOString() }, options);
    },
  };

  const deleteRecipe = {
    ...deleteMutation,
    mutate: (id: string, options?: Parameters<typeof deleteMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return deleteMutation.mutate({ userId, id }, options);
    },
  };

  return { ...query, addRecipe, updateRecipe, deleteRecipe };
}

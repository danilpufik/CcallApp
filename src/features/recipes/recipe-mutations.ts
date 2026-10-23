import type { QueryClient } from '@tanstack/react-query';

import type { MealPlanEntry } from '@/features/meal-plan/plan-types';
import { isOnlyPendingMutationForScope, mutationRetryDelay, shouldRetryMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';

import type { Recipe } from './recipe-types';
import type { RecipePayload } from './recipe-form';

export const RECIPE_ADD_KEY = ['recipe-add'];
export const RECIPE_UPDATE_KEY = ['recipe-update'];
export const RECIPE_DELETE_KEY = ['recipe-delete'];

export function recipeScopeId(userId: string): string {
  return `recipes:${userId}`;
}

export interface AddRecipeVariables {
  userId: string;
  id: string;
  entry: RecipePayload;
}

export interface UpdateRecipeVariables {
  userId: string;
  id: string;
  entry: RecipePayload;
  updatedAt: string;
}

export interface DeleteRecipeVariables {
  userId: string;
  id: string;
}

function recipesQueryKey(userId: string) {
  return ['recipes', userId] as const;
}

// Pure — exported for unit testing without a QueryClient. Newest first,
// matching the server's order('created_at', { ascending: false }).
export function applyRecipeAdd(list: Recipe[], entry: Recipe): Recipe[] {
  return [entry, ...list];
}

export function applyRecipeUpdate(list: Recipe[], id: string, entry: RecipePayload, updatedAt: string): Recipe[] {
  return list.map((item) => (item.id === id ? { ...item, ...entry, updated_at: updatedAt } : item));
}

export function applyRecipeDelete(list: Recipe[], id: string): Recipe[] {
  return list.filter((item) => item.id !== id);
}

/**
 * Registers the mutationFn + optimistic-update callbacks for all three
 * recipe mutations by mutationKey — mirrors registerSavedFoodMutationDefaults
 * exactly (see saved-food-mutations.ts for the full rationale). Must run
 * before PersistQueryClientProvider restores the cache (see query-client.ts).
 */
export function registerRecipeMutationDefaults(client: QueryClient): void {
  client.setMutationDefaults(RECIPE_ADD_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: AddRecipeVariables) => {
      const { error } = await supabase.from('recipes').insert({ id: vars.id, user_id: vars.userId, ...vars.entry });
      // 23505 = duplicate primary key — a previous unconfirmed attempt
      // already landed (recipes has no other unique index). Success.
      if (error && error.code !== '23505') {
        throw error;
      }
    },
    onMutate: async (vars: AddRecipeVariables) => {
      const queryKey = recipesQueryKey(vars.userId);
      await client.cancelQueries({ queryKey });
      const now = new Date().toISOString();
      const optimisticEntry: Recipe = { id: vars.id, user_id: vars.userId, created_at: now, updated_at: now, ...vars.entry };
      client.setQueryData<Recipe[]>(queryKey, (old) => applyRecipeAdd(old ?? [], optimisticEntry));
    },
    onSettled: (_data, _error, vars: AddRecipeVariables) => {
      if (isOnlyPendingMutationForScope(client, recipeScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: recipesQueryKey(vars.userId) });
      }
    },
  });

  client.setMutationDefaults(RECIPE_UPDATE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: UpdateRecipeVariables) => {
      const { error } = await supabase
        .from('recipes')
        .update({ ...vars.entry, updated_at: vars.updatedAt })
        .eq('id', vars.id);
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: UpdateRecipeVariables) => {
      const queryKey = recipesQueryKey(vars.userId);
      await client.cancelQueries({ queryKey });
      client.setQueryData<Recipe[]>(queryKey, (old) => applyRecipeUpdate(old ?? [], vars.id, vars.entry, vars.updatedAt));
    },
    onSettled: (_data, _error, vars: UpdateRecipeVariables) => {
      if (isOnlyPendingMutationForScope(client, recipeScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: recipesQueryKey(vars.userId) });
      }
    },
  });

  client.setMutationDefaults(RECIPE_DELETE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: DeleteRecipeVariables) => {
      const { error } = await supabase.from('recipes').delete().eq('id', vars.id);
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: DeleteRecipeVariables) => {
      const queryKey = recipesQueryKey(vars.userId);
      await client.cancelQueries({ queryKey });
      client.setQueryData<Recipe[]>(queryKey, (old) => applyRecipeDelete(old ?? [], vars.id));
      // The server cascades this delete onto meal_plan_entries (on delete
      // cascade), but any already-cached week would otherwise keep showing
      // a "ghost" entry pointing at a recipe that no longer exists until
      // that week's query happens to be invalidated on its own. Purge it
      // from every cached week right away — a prefix match over
      // ['meal-plan', userId] (no weekStart) finds all of them, regardless
      // of which weeks are currently loaded.
      client.getQueryCache().findAll({ queryKey: ['meal-plan', vars.userId] }).forEach((query) => {
        client.setQueryData<MealPlanEntry[]>(
          query.queryKey as readonly unknown[],
          (old) => old?.filter((entry) => entry.recipe_id !== vars.id)
        );
      });
    },
    onSettled: (_data, _error, vars: DeleteRecipeVariables) => {
      if (isOnlyPendingMutationForScope(client, recipeScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: recipesQueryKey(vars.userId) });
        client.invalidateQueries({ queryKey: ['meal-plan', vars.userId] });
      }
    },
  });
}

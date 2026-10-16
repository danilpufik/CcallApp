import type { QueryClient } from '@tanstack/react-query';

import { isOnlyPendingMutationForScope, mutationRetryDelay, shouldRetryMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';

import type { SavedFood } from './use-saved-foods';

export const SAVED_FOOD_ADD_KEY = ['saved-food-add'];
export const SAVED_FOOD_UPDATE_KEY = ['saved-food-update'];
export const SAVED_FOOD_DELETE_KEY = ['saved-food-delete'];

export function savedFoodScopeId(userId: string): string {
  return `saved-foods:${userId}`;
}

export interface NewSavedFood {
  name: string;
  brand: string | null;
  barcode: string | null;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  is_custom: boolean;
}

// What custom-food.tsx can edit after creation — brand/barcode/is_custom are
// fixed at creation time (editing is only reachable for is_custom rows, which
// never have a brand/barcode in the first place).
export interface SavedFoodPatch {
  name: string;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
}

export interface AddSavedFoodVariables {
  userId: string;
  id: string;
  entry: NewSavedFood;
}

export interface UpdateSavedFoodVariables {
  userId: string;
  id: string;
  entry: SavedFoodPatch;
}

export interface DeleteSavedFoodVariables {
  userId: string;
  id: string;
}

function savedFoodsQueryKey(userId: string) {
  return ['saved-foods', userId] as const;
}

// Pure — exported for unit testing without a QueryClient. Newest first,
// matching the server's order('created_at', { ascending: false }).
export function applySavedFoodAdd(list: SavedFood[], entry: SavedFood): SavedFood[] {
  return [entry, ...list];
}

export function applySavedFoodUpdate(list: SavedFood[], id: string, patch: SavedFoodPatch): SavedFood[] {
  return list.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function applySavedFoodDelete(list: SavedFood[], id: string): SavedFood[] {
  return list.filter((item) => item.id !== id);
}

/**
 * Registers the mutationFn + optimistic-update callbacks for all three saved-food
 * mutations by mutationKey — mirrors registerFoodLogMutationDefaults exactly
 * (see food-log-mutations.ts for the full rationale). Must run before
 * PersistQueryClientProvider restores the cache (see query-client.ts).
 */
export function registerSavedFoodMutationDefaults(client: QueryClient): void {
  client.setMutationDefaults(SAVED_FOOD_ADD_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: AddSavedFoodVariables) => {
      const { error } = await supabase.from('saved_foods').insert({ id: vars.id, user_id: vars.userId, ...vars.entry });
      // 23505 = duplicate primary key OR the unique (user_id, barcode) index —
      // either way, a previous unconfirmed attempt already landed. Success.
      if (error && error.code !== '23505') {
        throw error;
      }
    },
    onMutate: async (vars: AddSavedFoodVariables) => {
      const queryKey = savedFoodsQueryKey(vars.userId);
      await client.cancelQueries({ queryKey });
      const optimisticEntry: SavedFood = {
        id: vars.id,
        user_id: vars.userId,
        created_at: new Date().toISOString(),
        ...vars.entry,
      };
      client.setQueryData<SavedFood[]>(queryKey, (old) => applySavedFoodAdd(old ?? [], optimisticEntry));
    },
    onSettled: (_data, _error, vars: AddSavedFoodVariables) => {
      if (isOnlyPendingMutationForScope(client, savedFoodScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: savedFoodsQueryKey(vars.userId) });
      }
    },
  });

  client.setMutationDefaults(SAVED_FOOD_UPDATE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: UpdateSavedFoodVariables) => {
      const { error } = await supabase.from('saved_foods').update(vars.entry).eq('id', vars.id);
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: UpdateSavedFoodVariables) => {
      const queryKey = savedFoodsQueryKey(vars.userId);
      await client.cancelQueries({ queryKey });
      client.setQueryData<SavedFood[]>(queryKey, (old) => applySavedFoodUpdate(old ?? [], vars.id, vars.entry));
    },
    onSettled: (_data, _error, vars: UpdateSavedFoodVariables) => {
      if (isOnlyPendingMutationForScope(client, savedFoodScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: savedFoodsQueryKey(vars.userId) });
      }
    },
  });

  client.setMutationDefaults(SAVED_FOOD_DELETE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: DeleteSavedFoodVariables) => {
      const { error } = await supabase.from('saved_foods').delete().eq('id', vars.id);
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: DeleteSavedFoodVariables) => {
      const queryKey = savedFoodsQueryKey(vars.userId);
      await client.cancelQueries({ queryKey });
      client.setQueryData<SavedFood[]>(queryKey, (old) => applySavedFoodDelete(old ?? [], vars.id));
    },
    onSettled: (_data, _error, vars: DeleteSavedFoodVariables) => {
      if (isOnlyPendingMutationForScope(client, savedFoodScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: savedFoodsQueryKey(vars.userId) });
      }
    },
  });
}

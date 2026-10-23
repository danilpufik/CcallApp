import type { QueryClient } from '@tanstack/react-query';

import { recipeScopeId } from '@/features/recipes/recipe-mutations';
import { isOnlyPendingMutationForScope, mutationRetryDelay, shouldRetryMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';

import type { MealType } from '@/features/food-log/use-today-food-logs';

import type { MealPlanEntry } from './plan-types';

export const PLAN_ADD_KEY = ['plan-add'];
export const PLAN_UPDATE_KEY = ['plan-update'];
export const PLAN_DELETE_KEY = ['plan-delete'];

// Deliberately the SAME scope as recipes (recipes:<userId>), not a plan-only
// scope — see the report for the full rationale. Short version: a plan
// entry has a hard FK on recipe_id. If a recipe is created offline and a
// plan entry pointing at it is queued right behind it, the two mutations
// MUST execute in that order against the server, or the plan insert hits a
// 23503 (foreign key violation) because the recipe doesn't exist yet.
// TanStack's mutation scope serializes everything sharing one scope.id into
// strict FIFO execution order, so reusing recipes' scope id guarantees the
// recipe mutation (queued first, since the user had to create the recipe
// before picking it for the plan) always runs before any plan mutation that
// was queued after it — regardless of which mutation's own retry/backoff
// timing would otherwise have let it race ahead.
export function planScopeId(userId: string): string {
  return recipeScopeId(userId);
}

export interface NewPlanEntry {
  recipe_id: string;
  date: string;
  meal_type: MealType;
  servings: number;
}

export interface PlanEntryPatch {
  servings: number;
  meal_type: MealType;
}

export interface AddPlanEntryVariables {
  userId: string;
  id: string;
  weekStart: string;
  entry: NewPlanEntry;
}

export interface UpdatePlanEntryVariables {
  userId: string;
  id: string;
  weekStart: string;
  entry: PlanEntryPatch;
}

export interface DeletePlanEntryVariables {
  userId: string;
  id: string;
  weekStart: string;
}

export function planQueryKey(userId: string, weekStart: string) {
  return ['meal-plan', userId, weekStart] as const;
}

function sortEntries(list: MealPlanEntry[]): MealPlanEntry[] {
  return [...list].sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at));
}

export function applyPlanAdd(list: MealPlanEntry[], entry: MealPlanEntry): MealPlanEntry[] {
  return sortEntries([...list, entry]);
}

export function applyPlanUpdate(list: MealPlanEntry[], id: string, patch: PlanEntryPatch): MealPlanEntry[] {
  return list.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function applyPlanDelete(list: MealPlanEntry[], id: string): MealPlanEntry[] {
  return list.filter((item) => item.id !== id);
}

/**
 * Registers mutationFn + optimistic update/rollback for the three plan
 * mutations. Unlike recipes/saved-foods (which rely on invalidateQueries
 * after settling to reconcile an optimistic update), this explicitly
 * snapshots and restores the previous cache value in onMutate/onError —
 * the task specifically calls for a true rollback here, since a plan
 * entry's optimistic add can be rejected for a reason the user can act on
 * immediately (FK violation from a deleted/not-yet-synced recipe), and
 * leaving a now-known-wrong entry on screen until the next invalidated
 * refetch would be confusing.
 */
export function registerPlanMutationDefaults(client: QueryClient): void {
  client.setMutationDefaults(PLAN_ADD_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: AddPlanEntryVariables) => {
      const { error } = await supabase.from('meal_plan_entries').insert({ id: vars.id, user_id: vars.userId, ...vars.entry });
      // 23505 = duplicate client-generated PK from a previous unconfirmed
      // attempt — success, same convention as recipes/saved-foods.
      if (error && error.code !== '23505') {
        throw error;
      }
    },
    onMutate: async (vars: AddPlanEntryVariables) => {
      const queryKey = planQueryKey(vars.userId, vars.weekStart);
      await client.cancelQueries({ queryKey });
      const optimisticEntry: MealPlanEntry = {
        id: vars.id,
        user_id: vars.userId,
        created_at: new Date().toISOString(),
        recipe_id: vars.entry.recipe_id,
        date: vars.entry.date,
        meal_type: vars.entry.meal_type,
        servings: vars.entry.servings,
      };
      client.setQueryData<MealPlanEntry[]>(queryKey, (old) => applyPlanAdd(old ?? [], optimisticEntry));
      return { queryKey };
    },
    // Targeted rollback (remove just this entry) rather than restoring a
    // whole-list snapshot: with several queued mutations, a snapshot taken
    // earlier would also wipe out optimistic entries added after it.
    onError: (_error, vars: AddPlanEntryVariables, context) => {
      if (context) {
        client.setQueryData<MealPlanEntry[]>(context.queryKey, (old) => (old ? applyPlanDelete(old, vars.id) : old));
      }
    },
    onSettled: (_data, _error, vars: AddPlanEntryVariables) => {
      if (isOnlyPendingMutationForScope(client, planScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: planQueryKey(vars.userId, vars.weekStart) });
      }
    },
  });

  client.setMutationDefaults(PLAN_UPDATE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: UpdatePlanEntryVariables) => {
      const { error } = await supabase.from('meal_plan_entries').update(vars.entry).eq('id', vars.id);
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: UpdatePlanEntryVariables) => {
      const queryKey = planQueryKey(vars.userId, vars.weekStart);
      await client.cancelQueries({ queryKey });
      const previousEntry = client.getQueryData<MealPlanEntry[]>(queryKey)?.find((item) => item.id === vars.id);
      client.setQueryData<MealPlanEntry[]>(queryKey, (old) =>
        applyPlanUpdate(old ?? [], vars.id, { servings: vars.entry.servings, meal_type: vars.entry.meal_type })
      );
      return { queryKey, previousEntry };
    },
    onError: (_error, vars: UpdatePlanEntryVariables, context) => {
      if (context?.previousEntry) {
        const { servings, meal_type } = context.previousEntry;
        client.setQueryData<MealPlanEntry[]>(context.queryKey, (old) =>
          old ? applyPlanUpdate(old, vars.id, { servings, meal_type }) : old
        );
      }
    },
    onSettled: (_data, _error, vars: UpdatePlanEntryVariables) => {
      if (isOnlyPendingMutationForScope(client, planScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: planQueryKey(vars.userId, vars.weekStart) });
      }
    },
  });

  client.setMutationDefaults(PLAN_DELETE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: DeletePlanEntryVariables) => {
      const { error } = await supabase.from('meal_plan_entries').delete().eq('id', vars.id);
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: DeletePlanEntryVariables) => {
      const queryKey = planQueryKey(vars.userId, vars.weekStart);
      await client.cancelQueries({ queryKey });
      const previousEntry = client.getQueryData<MealPlanEntry[]>(queryKey)?.find((item) => item.id === vars.id);
      client.setQueryData<MealPlanEntry[]>(queryKey, (old) => applyPlanDelete(old ?? [], vars.id));
      return { queryKey, previousEntry };
    },
    onError: (_error, _vars, context) => {
      if (context?.previousEntry) {
        const restored = context.previousEntry;
        client.setQueryData<MealPlanEntry[]>(context.queryKey, (old) => (old ? applyPlanAdd(old, restored) : old));
      }
    },
    onSettled: (_data, _error, vars: DeletePlanEntryVariables) => {
      if (isOnlyPendingMutationForScope(client, planScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: planQueryKey(vars.userId, vars.weekStart) });
      }
    },
  });
}

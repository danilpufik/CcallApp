import type { QueryClient } from '@tanstack/react-query';

import { isOnlyPendingMutationForScope, mutationRetryDelay, shouldRetryMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';

import type { MealTemplate, MealTemplateDraft } from './meal-template';

export const MEAL_TEMPLATE_ADD_KEY = ['meal-template-add'];
export const MEAL_TEMPLATE_DELETE_KEY = ['meal-template-delete'];

export function mealTemplateScopeId(userId: string): string {
  return `meal-templates:${userId}`;
}

export interface AddMealTemplateVariables {
  userId: string;
  id: string;
  entry: MealTemplateDraft;
}

export interface DeleteMealTemplateVariables {
  userId: string;
  id: string;
}

function mealTemplatesQueryKey(userId: string) {
  return ['meal-templates', userId] as const;
}

// Pure — exported for unit testing without a QueryClient. Newest first,
// matching the server's order('created_at', { ascending: false }).
export function applyMealTemplateAdd(list: MealTemplate[], entry: MealTemplate): MealTemplate[] {
  return [entry, ...list];
}

export function applyMealTemplateDelete(list: MealTemplate[], id: string): MealTemplate[] {
  return list.filter((item) => item.id !== id);
}

/**
 * Registers the mutationFn + optimistic-update callbacks for both meal
 * template mutations by mutationKey — mirrors registerRecipeMutationDefaults
 * exactly (see recipe-mutations.ts for the full rationale). Must run before
 * PersistQueryClientProvider restores the cache (see query-client.ts).
 */
export function registerMealTemplateMutationDefaults(client: QueryClient): void {
  client.setMutationDefaults(MEAL_TEMPLATE_ADD_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: AddMealTemplateVariables) => {
      const { error } = await supabase.from('meal_templates').insert({ id: vars.id, user_id: vars.userId, ...vars.entry });
      // 23505 = duplicate primary key — a previous unconfirmed attempt
      // already landed (meal_templates has no other unique index). Success.
      if (error && error.code !== '23505') {
        throw error;
      }
    },
    onMutate: async (vars: AddMealTemplateVariables) => {
      const queryKey = mealTemplatesQueryKey(vars.userId);
      await client.cancelQueries({ queryKey });
      const optimisticEntry: MealTemplate = { id: vars.id, createdAt: new Date().toISOString(), ...vars.entry };
      client.setQueryData<MealTemplate[]>(queryKey, (old) => applyMealTemplateAdd(old ?? [], optimisticEntry));
    },
    onSettled: (_data, _error, vars: AddMealTemplateVariables) => {
      if (isOnlyPendingMutationForScope(client, mealTemplateScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: mealTemplatesQueryKey(vars.userId) });
      }
    },
  });

  client.setMutationDefaults(MEAL_TEMPLATE_DELETE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: DeleteMealTemplateVariables) => {
      const { error } = await supabase.from('meal_templates').delete().eq('id', vars.id);
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: DeleteMealTemplateVariables) => {
      const queryKey = mealTemplatesQueryKey(vars.userId);
      await client.cancelQueries({ queryKey });
      client.setQueryData<MealTemplate[]>(queryKey, (old) => applyMealTemplateDelete(old ?? [], vars.id));
    },
    onSettled: (_data, _error, vars: DeleteMealTemplateVariables) => {
      if (isOnlyPendingMutationForScope(client, mealTemplateScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: mealTemplatesQueryKey(vars.userId) });
      }
    },
  });
}

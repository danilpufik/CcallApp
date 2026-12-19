import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { useAuth } from '@/features/auth/auth-context';
import type { MealType } from '@/features/food-log/use-today-food-logs';
import { useFoodLogs } from '@/features/food-log/use-today-food-logs';
import { AppError } from '@/lib/app-error';
import { useIsOnline } from '@/lib/network';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import {
  MEAL_TEMPLATE_ADD_KEY,
  MEAL_TEMPLATE_DELETE_KEY,
  mealTemplateScopeId,
  type AddMealTemplateVariables,
  type DeleteMealTemplateVariables,
} from './meal-template-mutations';
import { itemsToLogInputs, parseMealTemplateRow, type MealTemplate, type MealTemplateDraft, type MealTemplateItem } from './meal-template';

export function useMealTemplates() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryKey = ['meal-templates', userId];
  const scope = { id: mealTemplateScopeId(userId ?? '') };

  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<MealTemplate[]> => {
      const { data, error } = await supabase
        .from('meal_templates')
        .select('*')
        .eq('user_id', userId!)
        .order('created_at', { ascending: false });
      if (error) {
        throw error;
      }
      // A single malformed row (parseMealTemplateRow returns null) is
      // dropped rather than crashing the whole list — see meal-template.ts.
      return data.map(parseMealTemplateRow).filter((row): row is MealTemplate => row !== null);
    },
    enabled: !!userId,
  });

  const addMutation = useMutation<void, unknown, AddMealTemplateVariables>({ mutationKey: MEAL_TEMPLATE_ADD_KEY, scope });
  const deleteMutation = useMutation<void, unknown, DeleteMealTemplateVariables>({ mutationKey: MEAL_TEMPLATE_DELETE_KEY, scope });

  const addMealTemplate = {
    ...addMutation,
    mutate: (entry: MealTemplateDraft, options?: Parameters<typeof addMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return addMutation.mutate({ userId, id: generateUuid(), entry }, options);
    },
  };

  const deleteMealTemplate = {
    ...deleteMutation,
    mutate: (id: string, options?: Parameters<typeof deleteMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return deleteMutation.mutate({ userId, id }, options);
    },
  };

  return { ...query, addMealTemplate, deleteMealTemplate };
}

/**
 * Adds every item of a template to `date`'s food log under `mealType`,
 * reusing the EXISTING food-log add mutation (`useFoodLogs(date).addFoodLog`
 * — see food-log-mutations.ts) for every single insert, so there is no
 * second insert path to keep in sync with it. Online: awaits every insert
 * so a partial failure (some items saved, some rejected) surfaces as an
 * error instead of silently appearing to succeed. Offline: fire-and-forget
 * — each insert is queued and resolved later on reconnect, same convention
 * as every other one-shot save flow in this app (a rejection there still
 * surfaces later through the existing food-log-add sync notice).
 *
 * `isAdding` guards against a double-tap firing two overlapping batches
 * (each would mint its own fresh ids via addFoodLog's own generateUuid() —
 * there's no cross-batch idempotency key, same as copy-previous-day's own
 * loop) — it does not protect against the user deliberately retrying after
 * a failed batch, which can re-add whatever succeeded the first time.
 */
export function useAddMealTemplate(date: string) {
  const { addFoodLog } = useFoodLogs(date);
  const isOnline = useIsOnline();
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<unknown>(null);

  // `addFoodLog.mutate` (not `.mutateAsync`, which bypasses the userId/
  // date/id wrapping `useFoodLogs` builds around the raw mutation — see
  // use-today-food-logs.ts) wrapped in a Promise via its own onSuccess/
  // onError options, the same options channel add-food-log.tsx itself uses.
  function addFoodLogAsync(entry: ReturnType<typeof itemsToLogInputs>[number]): Promise<void> {
    return new Promise((resolve, reject) => {
      addFoodLog.mutate(entry, { onSuccess: () => resolve(), onError: (e) => reject(e) });
    });
  }

  async function addTemplate(items: MealTemplateItem[], mealType: MealType): Promise<boolean> {
    if (isAdding) {
      return false;
    }
    setIsAdding(true);
    setError(null);
    const inputs = itemsToLogInputs(items, mealType);
    try {
      if (isOnline) {
        await Promise.all(inputs.map((entry) => addFoodLogAsync(entry)));
      } else {
        inputs.forEach((entry) => addFoodLog.mutate(entry));
      }
      return true;
    } catch (e) {
      setError(e);
      return false;
    } finally {
      setIsAdding(false);
    }
  }

  return { addTemplate, isAdding, error };
}

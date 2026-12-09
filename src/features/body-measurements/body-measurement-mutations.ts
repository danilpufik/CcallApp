import type { QueryClient } from '@tanstack/react-query';

import { isOnlyPendingMutationForScope, mutationRetryDelay, shouldRetryMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';

import type { BodyMeasurement } from './use-body-measurements';

export const BODY_MEASUREMENT_UPSERT_KEY = ['body-measurement-upsert'];
export const BODY_MEASUREMENT_DELETE_KEY = ['body-measurement-delete'];

export function bodyMeasurementScopeId(userId: string): string {
  return `body-measurements:${userId}`;
}

export interface BodyMeasurementVariables {
  userId: string;
  date: string;
  waistCm: number | null;
  hipsCm: number | null;
  chestCm: number | null;
}

export interface DeleteBodyMeasurementVariables {
  userId: string;
  id: string;
}

// Pure — exported for unit testing without a QueryClient. Same upsert-by-
// date shape as applyWeightUpsert in weight-log-mutations.ts.
export function applyBodyMeasurementUpsert(
  list: BodyMeasurement[],
  userId: string,
  date: string,
  waistCm: number | null,
  hipsCm: number | null,
  chestCm: number | null
): BodyMeasurement[] {
  const existingIndex = list.findIndex((entry) => entry.date === date);
  const optimisticEntry: BodyMeasurement = {
    id: existingIndex >= 0 ? list[existingIndex].id : `optimistic:${date}`,
    user_id: userId,
    date,
    waist_cm: waistCm,
    hips_cm: hipsCm,
    chest_cm: chestCm,
    created_at: existingIndex >= 0 ? list[existingIndex].created_at : new Date().toISOString(),
  };
  if (existingIndex >= 0) {
    const next = [...list];
    next[existingIndex] = optimisticEntry;
    return next;
  }
  return [...list, optimisticEntry].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function applyBodyMeasurementDelete(list: BodyMeasurement[], id: string): BodyMeasurement[] {
  return list.filter((entry) => entry.id !== id);
}

/** See food-log-mutations.ts's registerFoodLogMutationDefaults for why this
 * must run before PersistQueryClientProvider restores the cache. */
export function registerBodyMeasurementMutationDefaults(client: QueryClient): void {
  client.setMutationDefaults(BODY_MEASUREMENT_UPSERT_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: BodyMeasurementVariables) => {
      const { error } = await supabase
        .from('body_measurements')
        .upsert(
          { user_id: vars.userId, date: vars.date, waist_cm: vars.waistCm, hips_cm: vars.hipsCm, chest_cm: vars.chestCm },
          { onConflict: 'user_id,date' }
        );
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: BodyMeasurementVariables) => {
      const queryKey = ['body-measurements', vars.userId];
      await client.cancelQueries({ queryKey, exact: false });
      client.setQueriesData<BodyMeasurement[]>({ queryKey, exact: false }, (old) =>
        applyBodyMeasurementUpsert(old ?? [], vars.userId, vars.date, vars.waistCm, vars.hipsCm, vars.chestCm)
      );
    },
    onSettled: (_data, _error, vars: BodyMeasurementVariables) => {
      if (isOnlyPendingMutationForScope(client, bodyMeasurementScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: ['body-measurements', vars.userId], exact: false });
      }
    },
  });

  client.setMutationDefaults(BODY_MEASUREMENT_DELETE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: DeleteBodyMeasurementVariables) => {
      const { error } = await supabase.from('body_measurements').delete().eq('id', vars.id);
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: DeleteBodyMeasurementVariables) => {
      const queryKey = ['body-measurements', vars.userId];
      await client.cancelQueries({ queryKey, exact: false });
      client.setQueriesData<BodyMeasurement[]>({ queryKey, exact: false }, (old) => applyBodyMeasurementDelete(old ?? [], vars.id));
    },
    onSettled: (_data, _error, vars: DeleteBodyMeasurementVariables) => {
      if (isOnlyPendingMutationForScope(client, bodyMeasurementScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: ['body-measurements', vars.userId], exact: false });
      }
    },
  });
}

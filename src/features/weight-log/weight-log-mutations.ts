import type { QueryClient } from '@tanstack/react-query';

import { getLocalDateString } from '@/lib/date';
import { isOnlyPendingMutationForScope, mutationRetryDelay, shouldRetryMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';

import type { WeightLog } from './use-weight-logs';

export const WEIGHT_LOG_KEY = ['weight-log'];

export function weightScopeId(userId: string): string {
  return `weight:${userId}`;
}

export interface WeightLogVariables {
  userId: string;
  date: string;
  weightKg: number;
}

// Pure (aside from reading the current date) — exported so the "date must be
// fixed at click time, not when the queued mutation finally sends" guarantee
// is independently testable: calling this NOW and executing the resulting
// mutationFn much later (next day, once back online) must still send today's
// (i.e. click-time's) date, unless the caller explicitly logged for an
// earlier date (see resolveWeightLogDate) — that explicit choice is never
// overridden by whatever "now" happens to be when this finally runs.
export function buildWeightLogVariables(userId: string, weightKg: number, date: string = getLocalDateString()): WeightLogVariables {
  return { userId, date, weightKg };
}

// Pure — exported for unit testing without a QueryClient. Replaces the entry
// for `date` if one exists, otherwise inserts it keeping ascending date order
// (the chart and the "latest entry" logic in explore.tsx both assume that).
export function applyWeightUpsert(list: WeightLog[], userId: string, date: string, weightKg: number): WeightLog[] {
  const existingIndex = list.findIndex((log) => log.date === date);
  const optimisticEntry: WeightLog = {
    id: existingIndex >= 0 ? list[existingIndex].id : `optimistic:${date}`,
    user_id: userId,
    date,
    weight_kg: weightKg,
    created_at: existingIndex >= 0 ? list[existingIndex].created_at : new Date().toISOString(),
  };
  if (existingIndex >= 0) {
    const next = [...list];
    next[existingIndex] = optimisticEntry;
    return next;
  }
  return [...list, optimisticEntry].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** See food-log-mutations.ts's registerFoodLogMutationDefaults for why this
 * must run before PersistQueryClientProvider restores the cache. */
export function registerWeightLogMutationDefaults(client: QueryClient): void {
  client.setMutationDefaults(WEIGHT_LOG_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: WeightLogVariables) => {
      const { error } = await supabase
        .from('weight_logs')
        .upsert({ user_id: vars.userId, date: vars.date, weight_kg: vars.weightKg }, { onConflict: 'user_id,date' });
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: WeightLogVariables) => {
      const queryKey = ['weight-logs', vars.userId];
      await client.cancelQueries({ queryKey, exact: false });
      client.setQueriesData<WeightLog[]>({ queryKey, exact: false }, (old) =>
        applyWeightUpsert(old ?? [], vars.userId, vars.date, vars.weightKg)
      );
    },
    onSettled: (_data, _error, vars: WeightLogVariables) => {
      if (isOnlyPendingMutationForScope(client, weightScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: ['weight-logs', vars.userId], exact: false });
      }
    },
  });
}

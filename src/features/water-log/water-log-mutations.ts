import { useMutationState, type QueryClient } from '@tanstack/react-query';

import { isOnlyPendingMutationForScope, mutationRetryDelay, shouldRetryMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';

import type { WaterLog } from './use-water-logs';

export const WATER_LOG_ADD_KEY = ['water-add'];
export const WATER_LOG_DELETE_KEY = ['water-delete'];

export function waterScopeId(userId: string, date: string): string {
  return `water:${userId}:${date}`;
}

export interface AddWaterLogVariables {
  userId: string;
  date: string;
  id: string;
  amountMl: number;
}

export interface DeleteWaterLogVariables {
  userId: string;
  date: string;
  id: string;
}

// Pure — exported for unit testing without a QueryClient.
export function applyWaterLogAdd(list: WaterLog[], entry: WaterLog): WaterLog[] {
  return [...list, entry];
}

export function applyWaterLogDelete(list: WaterLog[], id: string): WaterLog[] {
  return list.filter((item) => item.id !== id);
}

function waterLogsQueryKey(userId: string, date: string) {
  return ['water-logs', userId, date] as const;
}

/**
 * Registers the mutationFn + optimistic-update callbacks for both water log
 * mutations by mutationKey, so a mutation rebuilt by hydrate() after an app
 * restart (which only carries mutationKey/variables/state, never the function
 * — see mutation-sync.ts) gets its mutationFn reattached the same way a fresh
 * one does. Must run before PersistQueryClientProvider restores the cache
 * (see query-client.ts). Mirrors registerFoodLogMutationDefaults exactly.
 */
export function registerWaterMutationDefaults(client: QueryClient): void {
  client.setMutationDefaults(WATER_LOG_ADD_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: AddWaterLogVariables) => {
      const { error } = await supabase
        .from('water_logs')
        .insert({ id: vars.id, user_id: vars.userId, date: vars.date, amount_ml: vars.amountMl });
      // 23505 = duplicate primary key: a previous, unconfirmed attempt already landed. Success.
      if (error && error.code !== '23505') {
        throw error;
      }
    },
    onMutate: async (vars: AddWaterLogVariables) => {
      const queryKey = waterLogsQueryKey(vars.userId, vars.date);
      await client.cancelQueries({ queryKey });
      const optimisticEntry: WaterLog = {
        id: vars.id,
        user_id: vars.userId,
        date: vars.date,
        amount_ml: vars.amountMl,
        created_at: new Date().toISOString(),
      };
      client.setQueryData<WaterLog[]>(queryKey, (old) => applyWaterLogAdd(old ?? [], optimisticEntry));
    },
    onSettled: (_data, _error, vars: AddWaterLogVariables) => {
      if (isOnlyPendingMutationForScope(client, waterScopeId(vars.userId, vars.date))) {
        client.invalidateQueries({ queryKey: waterLogsQueryKey(vars.userId, vars.date) });
      }
    },
  });

  client.setMutationDefaults(WATER_LOG_DELETE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: DeleteWaterLogVariables) => {
      const { error } = await supabase.from('water_logs').delete().eq('id', vars.id);
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: DeleteWaterLogVariables) => {
      const queryKey = waterLogsQueryKey(vars.userId, vars.date);
      await client.cancelQueries({ queryKey });
      client.setQueryData<WaterLog[]>(queryKey, (old) => applyWaterLogDelete(old ?? [], vars.id));
    },
    onSettled: (_data, _error, vars: DeleteWaterLogVariables) => {
      if (isOnlyPendingMutationForScope(client, waterScopeId(vars.userId, vars.date))) {
        client.invalidateQueries({ queryKey: waterLogsQueryKey(vars.userId, vars.date) });
      }
    },
  });
}

/** For the water card's single "not synced" marker — true while an add or
 * delete mutation for this date's water log is still queued (matched by
 * scope, since either mutation type should surface the same indicator). */
export function useIsWaterLogSyncing(userId: string, date: string): boolean {
  const scopeId = waterScopeId(userId, date);
  const pendingCount = useMutationState({
    filters: {
      status: 'pending',
      predicate: (mutation) => mutation.options.scope?.id === scopeId,
    },
  }).length;
  return pendingCount > 0;
}

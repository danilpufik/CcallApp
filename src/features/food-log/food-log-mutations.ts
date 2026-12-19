import { useMutationState, type QueryClient } from '@tanstack/react-query';

import { isOnlyPendingMutationForScope, mutationRetryDelay, shouldRetryMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';

import type { FoodLog, NewFoodLog } from './use-today-food-logs';

export const FOOD_LOG_ADD_KEY = ['food-log-add'];
export const FOOD_LOG_UPDATE_KEY = ['food-log-update'];
export const FOOD_LOG_DELETE_KEY = ['food-log-delete'];

export function foodLogScopeId(userId: string, date: string): string {
  return `food-logs:${userId}:${date}`;
}

export interface AddFoodLogVariables {
  userId: string;
  date: string;
  id: string;
  entry: NewFoodLog;
}

export interface UpdateFoodLogVariables {
  userId: string;
  date: string;
  id: string;
  entry: NewFoodLog;
}

export interface DeleteFoodLogVariables {
  userId: string;
  date: string;
  id: string;
}

// Pure — exported for unit testing without a QueryClient.
export function applyFoodLogAdd(list: FoodLog[], entry: FoodLog): FoodLog[] {
  return [...list, entry];
}

export function applyFoodLogUpdate(list: FoodLog[], id: string, patch: NewFoodLog): FoodLog[] {
  return list.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function applyFoodLogDelete(list: FoodLog[], id: string): FoodLog[] {
  return list.filter((item) => item.id !== id);
}

function foodLogsQueryKey(userId: string, date: string) {
  return ['food-logs', userId, date] as const;
}

// Shared by all three onSettled handlers below: whenever food-logs for a day
// are invalidated, the per-day totals behind the Progress screen's analytics
// (useDailyTotals) are stale too. Not touched optimistically in onMutate —
// only invalidated here, same as food-logs itself — since the RPC sums
// server-side and there's no cheap way to patch it locally.
function invalidateDailyTotals(client: QueryClient, userId: string): void {
  client.invalidateQueries({ queryKey: ['daily-totals', userId], exact: false });
  // The Today week strip's "has entries" dots (use-week-food-log-dates).
  client.invalidateQueries({ queryKey: ['food-log-week-dates', userId], exact: false });
  // The streak badge's day list (use-logged-dates) — `useStreak` also merges
  // in today's own food-logs query directly for an instant offline update,
  // so this invalidation mainly keeps older days (and a same-day delete
  // that empties the day back out) accurate once back online.
  client.invalidateQueries({ queryKey: ['logged-dates', userId], exact: false });
}

/**
 * Registers the mutationFn + optimistic-update callbacks for all three food
 * log mutations by mutationKey, so a mutation rebuilt by hydrate() after an
 * app restart (which only carries mutationKey/variables/state, never the
 * function — see mutation-sync.ts) gets its mutationFn reattached the same
 * way a fresh one does. Must run before PersistQueryClientProvider restores
 * the cache (see query-client.ts).
 */
export function registerFoodLogMutationDefaults(client: QueryClient): void {
  client.setMutationDefaults(FOOD_LOG_ADD_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: AddFoodLogVariables) => {
      const { error } = await supabase
        .from('food_logs')
        .insert({ id: vars.id, user_id: vars.userId, date: vars.date, ...vars.entry });
      // 23505 = duplicate primary key: a previous, unconfirmed attempt already landed. Success.
      if (error && error.code !== '23505') {
        throw error;
      }
    },
    onMutate: async (vars: AddFoodLogVariables) => {
      const queryKey = foodLogsQueryKey(vars.userId, vars.date);
      await client.cancelQueries({ queryKey });
      const optimisticEntry: FoodLog = {
        id: vars.id,
        user_id: vars.userId,
        date: vars.date,
        created_at: new Date().toISOString(),
        ...vars.entry,
      };
      client.setQueryData<FoodLog[]>(queryKey, (old) => applyFoodLogAdd(old ?? [], optimisticEntry));
    },
    onSettled: (_data, _error, vars: AddFoodLogVariables) => {
      if (isOnlyPendingMutationForScope(client, foodLogScopeId(vars.userId, vars.date))) {
        client.invalidateQueries({ queryKey: foodLogsQueryKey(vars.userId, vars.date) });
        invalidateDailyTotals(client, vars.userId);
      }
    },
  });

  client.setMutationDefaults(FOOD_LOG_UPDATE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: UpdateFoodLogVariables) => {
      const { error } = await supabase.from('food_logs').update(vars.entry).eq('id', vars.id);
      // 0 rows affected without an error is still success (last-write-wins).
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: UpdateFoodLogVariables) => {
      const queryKey = foodLogsQueryKey(vars.userId, vars.date);
      await client.cancelQueries({ queryKey });
      client.setQueryData<FoodLog[]>(queryKey, (old) => applyFoodLogUpdate(old ?? [], vars.id, vars.entry));
    },
    onSettled: (_data, _error, vars: UpdateFoodLogVariables) => {
      if (isOnlyPendingMutationForScope(client, foodLogScopeId(vars.userId, vars.date))) {
        client.invalidateQueries({ queryKey: foodLogsQueryKey(vars.userId, vars.date) });
        invalidateDailyTotals(client, vars.userId);
      }
    },
  });

  client.setMutationDefaults(FOOD_LOG_DELETE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: DeleteFoodLogVariables) => {
      const { error } = await supabase.from('food_logs').delete().eq('id', vars.id);
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: DeleteFoodLogVariables) => {
      const queryKey = foodLogsQueryKey(vars.userId, vars.date);
      await client.cancelQueries({ queryKey });
      client.setQueryData<FoodLog[]>(queryKey, (old) => applyFoodLogDelete(old ?? [], vars.id));
    },
    onSettled: (_data, _error, vars: DeleteFoodLogVariables) => {
      if (isOnlyPendingMutationForScope(client, foodLogScopeId(vars.userId, vars.date))) {
        client.invalidateQueries({ queryKey: foodLogsQueryKey(vars.userId, vars.date) });
        invalidateDailyTotals(client, vars.userId);
      }
    },
  });
}

/** For FoodLogRow's unobtrusive "not synced" marker — true while an
 * add/update/delete mutation for this specific row's id is still queued. */
export function useIsFoodLogSyncing(id: string): boolean {
  const pendingCount = useMutationState({
    filters: {
      status: 'pending',
      predicate: (mutation) => (mutation.state.variables as { id?: string } | undefined)?.id === id,
    },
  }).length;
  return pendingCount > 0;
}

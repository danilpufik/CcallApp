import { useMutationState, type QueryClient } from '@tanstack/react-query';

import { isOnlyPendingMutationForScope, mutationRetryDelay, shouldRetryMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';

import type { WorkoutLog } from './workout-types';

export const WORKOUT_ADD_KEY = ['workout-add'];
export const WORKOUT_DELETE_KEY = ['workout-delete'];

export function workoutScopeId(userId: string, date: string): string {
  return `workouts:${userId}:${date}`;
}

export interface AddWorkoutVariables {
  userId: string;
  date: string;
  id: string;
  activityKey: string;
  durationMin: number;
  caloriesBurned: number;
  weightKgUsed: number | null;
}

export interface DeleteWorkoutVariables {
  userId: string;
  date: string;
  id: string;
}

// Pure — exported for unit testing without a QueryClient.
export function applyWorkoutAdd(list: WorkoutLog[], entry: WorkoutLog): WorkoutLog[] {
  return [...list, entry];
}

export function applyWorkoutDelete(list: WorkoutLog[], id: string): WorkoutLog[] {
  return list.filter((item) => item.id !== id);
}

function workoutLogsQueryKey(userId: string, date: string) {
  return ['workout-logs', userId, date] as const;
}

/**
 * Registers the mutationFn + optimistic-update callbacks for both workout
 * mutations by mutationKey — mirrors registerWaterMutationDefaults exactly
 * (see water-log-mutations.ts for the full rationale). Must run before
 * PersistQueryClientProvider restores the cache (see query-client.ts).
 */
export function registerWorkoutMutationDefaults(client: QueryClient): void {
  client.setMutationDefaults(WORKOUT_ADD_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: AddWorkoutVariables) => {
      const { error } = await supabase.from('workout_logs').insert({
        id: vars.id,
        user_id: vars.userId,
        date: vars.date,
        activity_key: vars.activityKey,
        duration_min: vars.durationMin,
        calories_burned: vars.caloriesBurned,
        weight_kg_used: vars.weightKgUsed,
      });
      // 23505 = duplicate primary key: a previous, unconfirmed attempt
      // already landed. Success.
      if (error && error.code !== '23505') {
        throw error;
      }
    },
    onMutate: async (vars: AddWorkoutVariables) => {
      const queryKey = workoutLogsQueryKey(vars.userId, vars.date);
      await client.cancelQueries({ queryKey });
      const optimisticEntry: WorkoutLog = {
        id: vars.id,
        user_id: vars.userId,
        date: vars.date,
        activity_key: vars.activityKey,
        duration_min: vars.durationMin,
        calories_burned: vars.caloriesBurned,
        weight_kg_used: vars.weightKgUsed,
        created_at: new Date().toISOString(),
      };
      client.setQueryData<WorkoutLog[]>(queryKey, (old) => applyWorkoutAdd(old ?? [], optimisticEntry));
    },
    onSettled: (_data, _error, vars: AddWorkoutVariables) => {
      if (isOnlyPendingMutationForScope(client, workoutScopeId(vars.userId, vars.date))) {
        client.invalidateQueries({ queryKey: workoutLogsQueryKey(vars.userId, vars.date) });
      }
    },
  });

  client.setMutationDefaults(WORKOUT_DELETE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: DeleteWorkoutVariables) => {
      const { error } = await supabase.from('workout_logs').delete().eq('id', vars.id);
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: DeleteWorkoutVariables) => {
      const queryKey = workoutLogsQueryKey(vars.userId, vars.date);
      await client.cancelQueries({ queryKey });
      client.setQueryData<WorkoutLog[]>(queryKey, (old) => applyWorkoutDelete(old ?? [], vars.id));
    },
    onSettled: (_data, _error, vars: DeleteWorkoutVariables) => {
      if (isOnlyPendingMutationForScope(client, workoutScopeId(vars.userId, vars.date))) {
        client.invalidateQueries({ queryKey: workoutLogsQueryKey(vars.userId, vars.date) });
      }
    },
  });
}

/** For the workout card's "not synced" marker — true while an add or
 * delete mutation for this date's workout log is still queued. */
export function useIsWorkoutLogSyncing(userId: string, date: string): boolean {
  const scopeId = workoutScopeId(userId, date);
  const pendingCount = useMutationState({
    filters: {
      status: 'pending',
      predicate: (mutation) => mutation.options.scope?.id === scopeId,
    },
  }).length;
  return pendingCount > 0;
}

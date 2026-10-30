import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { AppError } from '@/lib/app-error';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import {
  WORKOUT_ADD_KEY,
  WORKOUT_DELETE_KEY,
  workoutScopeId,
  type AddWorkoutVariables,
  type DeleteWorkoutVariables,
} from './workout-mutations';
import { parseWorkoutRow, type WorkoutLog } from './workout-types';

export type { WorkoutLog } from './workout-types';

export interface NewWorkoutLog {
  activityKey: string;
  durationMin: number;
  caloriesBurned: number;
  weightKgUsed: number | null;
}

export function useWorkoutLogs(date: string) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryKey = ['workout-logs', userId, date];
  const scope = { id: workoutScopeId(userId ?? '', date) };

  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<WorkoutLog[]> => {
      const { data, error } = await supabase
        .from('workout_logs')
        .select('*')
        .eq('user_id', userId!)
        .eq('date', date)
        .order('created_at', { ascending: true });
      if (error) {
        throw error;
      }
      // A single malformed row is dropped rather than crashing the whole
      // card — see workout-types.ts's parseWorkoutRow.
      return data.map(parseWorkoutRow).filter((row): row is WorkoutLog => row !== null);
    },
    enabled: !!userId,
  });

  // mutationFn/onMutate/onSettled are registered once in
  // registerWorkoutMutationDefaults (see query-client.ts).
  const addMutation = useMutation<void, unknown, AddWorkoutVariables>({ mutationKey: WORKOUT_ADD_KEY, scope });
  const deleteMutation = useMutation<void, unknown, DeleteWorkoutVariables>({ mutationKey: WORKOUT_DELETE_KEY, scope });

  const addWorkoutLog = {
    ...addMutation,
    mutate: (entry: NewWorkoutLog, options?: Parameters<typeof addMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return addMutation.mutate(
        {
          userId,
          date,
          id: generateUuid(),
          activityKey: entry.activityKey,
          durationMin: entry.durationMin,
          caloriesBurned: entry.caloriesBurned,
          weightKgUsed: entry.weightKgUsed,
        },
        options
      );
    },
  };

  const deleteWorkoutLog = {
    ...deleteMutation,
    mutate: (id: string, options?: Parameters<typeof deleteMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return deleteMutation.mutate({ userId, date, id }, options);
    },
  };

  return { ...query, addWorkoutLog, deleteWorkoutLog };
}

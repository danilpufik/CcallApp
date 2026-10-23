import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { AppError } from '@/lib/app-error';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import {
  PLAN_ADD_KEY,
  PLAN_DELETE_KEY,
  PLAN_UPDATE_KEY,
  planScopeId,
  type AddPlanEntryVariables,
  type DeletePlanEntryVariables,
  type NewPlanEntry,
  type PlanEntryPatch,
  type UpdatePlanEntryVariables,
} from './plan-mutations';
import { parseMealPlanRow, type MealPlanEntry } from './plan-types';
import { weekDates } from './week';

export type { MealPlanEntry } from './plan-types';

export function useMealPlan(weekStart: string) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const weekEnd = weekDates(weekStart)[6]!;
  const queryKey = ['meal-plan', userId, weekStart];
  const scope = { id: planScopeId(userId ?? '') };

  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<MealPlanEntry[]> => {
      const { data, error } = await supabase
        .from('meal_plan_entries')
        .select('*')
        .eq('user_id', userId!)
        .gte('date', weekStart)
        .lte('date', weekEnd)
        .order('date', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) {
        throw error;
      }
      // A single malformed row is dropped rather than crashing the whole
      // week — see plan-types.ts's parseMealPlanRow.
      return data.map(parseMealPlanRow).filter((row): row is MealPlanEntry => row !== null);
    },
    enabled: !!userId,
  });

  // mutationFn/onMutate/onSettled are registered once in
  // registerPlanMutationDefaults (see query-client.ts).
  const addMutation = useMutation<void, unknown, AddPlanEntryVariables>({ mutationKey: PLAN_ADD_KEY, scope });
  const updateMutation = useMutation<void, unknown, UpdatePlanEntryVariables>({ mutationKey: PLAN_UPDATE_KEY, scope });
  const deleteMutation = useMutation<void, unknown, DeletePlanEntryVariables>({ mutationKey: PLAN_DELETE_KEY, scope });

  const addEntry = {
    ...addMutation,
    mutate: (entry: NewPlanEntry, options?: Parameters<typeof addMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return addMutation.mutate({ userId, id: generateUuid(), weekStart, entry }, options);
    },
  };

  const updateEntry = {
    ...updateMutation,
    mutate: ({ id, ...entry }: PlanEntryPatch & { id: string }, options?: Parameters<typeof updateMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return updateMutation.mutate({ userId, id, weekStart, entry }, options);
    },
  };

  const deleteEntry = {
    ...deleteMutation,
    mutate: (id: string, options?: Parameters<typeof deleteMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return deleteMutation.mutate({ userId, id, weekStart }, options);
    },
  };

  return { ...query, addEntry, updateEntry, deleteEntry };
}

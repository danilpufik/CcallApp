import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { AppError } from '@/lib/app-error';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import {
  WATER_LOG_ADD_KEY,
  WATER_LOG_DELETE_KEY,
  waterScopeId,
  type AddWaterLogVariables,
  type DeleteWaterLogVariables,
} from './water-log-mutations';

export interface WaterLog {
  id: string;
  user_id: string;
  date: string;
  amount_ml: number;
  created_at: string;
}

export function useWaterLogs(date: string) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryKey = ['water-logs', userId, date];
  const scope = { id: waterScopeId(userId ?? '', date) };

  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<WaterLog[]> => {
      const { data, error } = await supabase
        .from('water_logs')
        .select('*')
        .eq('user_id', userId!)
        .eq('date', date)
        .order('created_at', { ascending: true });
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!userId,
  });

  // mutationFn/onMutate/onSettled are registered once by mutationKey in
  // registerWaterMutationDefaults (see query-client.ts) — this hook only
  // builds the self-contained `variables` a queued mutation needs to
  // survive a restart, at the exact moment mutate() is called below.
  const addWaterLogMutation = useMutation<void, unknown, AddWaterLogVariables>({ mutationKey: WATER_LOG_ADD_KEY, scope });
  const deleteWaterLogMutation = useMutation<void, unknown, DeleteWaterLogVariables>({
    mutationKey: WATER_LOG_DELETE_KEY,
    scope,
  });

  const addWaterLog = {
    ...addWaterLogMutation,
    mutate: (amountMl: number, options?: Parameters<typeof addWaterLogMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return addWaterLogMutation.mutate({ userId, date, id: generateUuid(), amountMl }, options);
    },
  };

  const deleteWaterLog = {
    ...deleteWaterLogMutation,
    mutate: (id: string, options?: Parameters<typeof deleteWaterLogMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return deleteWaterLogMutation.mutate({ userId, date, id }, options);
    },
  };

  // Deletes the most recently added entry for this date (by created_at) —
  // the "undo last" button on the water card. A no-op (returns null) with
  // no entries yet. Returns the deleted entry so the caller can offer its
  // own undo-toast "undo the undo" on top of this.
  function deleteLatest(): WaterLog | null {
    const entries = query.data ?? [];
    if (entries.length === 0) {
      return null;
    }
    const latest = entries.reduce((a, b) => (a.created_at > b.created_at ? a : b));
    deleteWaterLog.mutate(latest.id);
    return latest;
  }

  return { ...query, addWaterLog, deleteWaterLog, deleteLatest };
}

import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { supabase } from '@/lib/supabase';

import { WEIGHT_LOG_KEY, buildWeightLogVariables, weightScopeId, type WeightLogVariables } from './weight-log-mutations';

export interface WeightLog {
  id: string;
  user_id: string;
  date: string;
  weight_kg: number;
  created_at: string;
}

function daysAgoDateString(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return getLocalDateString(date);
}

export function useWeightLogs(days = 90) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryKey = ['weight-logs', userId, days];

  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<WeightLog[]> => {
      const { data, error } = await supabase
        .from('weight_logs')
        .select('*')
        .eq('user_id', userId!)
        .gte('date', daysAgoDateString(days))
        .order('date', { ascending: true });
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!userId,
  });

  // mutationFn/onMutate/onSettled are registered once in
  // registerWeightLogMutationDefaults (see query-client.ts).
  const weightLogMutation = useMutation<void, unknown, WeightLogVariables>({
    mutationKey: WEIGHT_LOG_KEY,
    scope: { id: weightScopeId(userId ?? '') },
  });

  const addOrUpdateWeightLog = {
    ...weightLogMutation,
    mutate: (weightKg: number, date?: string, options?: Parameters<typeof weightLogMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      // buildWeightLogVariables reads the date HERE (defaulting to "today"
      // when the caller doesn't pass one explicitly) at the moment of the
      // tap — not inside the mutationFn, which may only run much later
      // (queued offline, or retried after a restart). A record saved at
      // 23:59 must still land on today's date even if it finally reaches
      // the server after midnight.
      return weightLogMutation.mutate(buildWeightLogVariables(userId, weightKg, date), options);
    },
  };

  return { ...query, addOrUpdateWeightLog };
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { getLocalDateString } from '@/lib/date';
import { supabase } from '@/lib/supabase';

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
  const queryClient = useQueryClient();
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

  const addOrUpdateWeightLog = useMutation({
    mutationFn: async (weightKg: number) => {
      if (!userId) {
        throw new Error('Не вдалося визначити користувача');
      }
      const { error } = await supabase
        .from('weight_logs')
        .upsert({ user_id: userId, date: getLocalDateString(), weight_kg: weightKg }, { onConflict: 'user_id,date' });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  return { ...query, addOrUpdateWeightLog };
}

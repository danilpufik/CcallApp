import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { supabase } from '@/lib/supabase';

import {
  BODY_MEASUREMENT_DELETE_KEY,
  BODY_MEASUREMENT_UPSERT_KEY,
  bodyMeasurementScopeId,
  type BodyMeasurementVariables,
  type DeleteBodyMeasurementVariables,
} from './body-measurement-mutations';

export interface BodyMeasurement {
  id: string;
  user_id: string;
  date: string;
  waist_cm: number | null;
  hips_cm: number | null;
  chest_cm: number | null;
  created_at: string;
}

function daysAgoDateString(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return getLocalDateString(date);
}

export function useBodyMeasurements(days = 90) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryKey = ['body-measurements', userId, days];

  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<BodyMeasurement[]> => {
      const { data, error } = await supabase
        .from('body_measurements')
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
  // registerBodyMeasurementMutationDefaults (see query-client.ts).
  const upsertMutation = useMutation<void, unknown, BodyMeasurementVariables>({
    mutationKey: BODY_MEASUREMENT_UPSERT_KEY,
    scope: { id: bodyMeasurementScopeId(userId ?? '') },
  });

  const deleteMutation = useMutation<void, unknown, DeleteBodyMeasurementVariables>({
    mutationKey: BODY_MEASUREMENT_DELETE_KEY,
    scope: { id: bodyMeasurementScopeId(userId ?? '') },
  });

  const upsertBodyMeasurement = {
    ...upsertMutation,
    mutate: (
      values: { waistCm: number | null; hipsCm: number | null; chestCm: number | null },
      date: string,
      options?: Parameters<typeof upsertMutation.mutate>[1]
    ) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return upsertMutation.mutate({ userId, date, ...values }, options);
    },
  };

  const deleteBodyMeasurement = {
    ...deleteMutation,
    mutate: (id: string, options?: Parameters<typeof deleteMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return deleteMutation.mutate({ userId, id }, options);
    },
  };

  return { ...query, upsertBodyMeasurement, deleteBodyMeasurement };
}

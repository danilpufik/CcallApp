import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import type { ProfileInsert } from '@/features/onboarding/onboarding-context';
import { AppError } from '@/lib/app-error';
import { supabase } from '@/lib/supabase';

import { PROFILE_UPDATE_KEY, profileScopeId, type ProfilePatch, type ProfileUpdateVariables } from './profile-mutations';

export interface Profile extends ProfileInsert {
  created_at: string;
}

export function useProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;

  return useQuery({
    queryKey: ['profile', userId],
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId!).single();
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!userId,
  });
}

export function useUpdateProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;

  // mutationFn/onMutate/onSettled are registered once in
  // registerProfileMutationDefaults (see query-client.ts).
  const updateProfileMutation = useMutation<void, unknown, ProfileUpdateVariables>({
    mutationKey: PROFILE_UPDATE_KEY,
    scope: { id: profileScopeId(userId ?? '') },
  });

  return {
    ...updateProfileMutation,
    mutate: (patch: ProfilePatch, options?: Parameters<typeof updateProfileMutation.mutate>[1]) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return updateProfileMutation.mutate({ userId, patch }, options);
    },
    mutateAsync: (patch: ProfilePatch) => {
      if (!userId) {
        throw new AppError('errors.userNotFound');
      }
      return updateProfileMutation.mutateAsync({ userId, patch });
    },
  };
}

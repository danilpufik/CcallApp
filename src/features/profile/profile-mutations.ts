import { useMutationState, type QueryClient } from '@tanstack/react-query';

import { isOnlyPendingMutationForScope, mutationRetryDelay, shouldRetryMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';

import type { ProfileInsert } from '../onboarding/onboarding-context';
import type { Profile } from './use-profile';

export const PROFILE_UPDATE_KEY = ['profile-update'];

export function profileScopeId(userId: string): string {
  return `profile:${userId}`;
}

export type ProfilePatch = Partial<Omit<ProfileInsert, 'id'>>;

export interface ProfileUpdateVariables {
  userId: string;
  patch: ProfilePatch;
}

// Pure — exported for unit testing without a QueryClient.
export function mergeProfilePatch(old: Profile | undefined, patch: ProfilePatch): Profile | undefined {
  if (!old) {
    return old;
  }
  return { ...old, ...patch };
}

/** See food-log-mutations.ts's registerFoodLogMutationDefaults for why this
 * must run before PersistQueryClientProvider restores the cache. */
export function registerProfileMutationDefaults(client: QueryClient): void {
  client.setMutationDefaults(PROFILE_UPDATE_KEY, {
    retry: shouldRetryMutation,
    retryDelay: mutationRetryDelay,
    mutationFn: async (vars: ProfileUpdateVariables) => {
      const { error } = await supabase.from('profiles').update(vars.patch).eq('id', vars.userId);
      if (error) {
        throw error;
      }
    },
    onMutate: async (vars: ProfileUpdateVariables) => {
      const queryKey = ['profile', vars.userId];
      await client.cancelQueries({ queryKey });
      client.setQueryData<Profile>(queryKey, (old) => mergeProfilePatch(old, vars.patch));
    },
    onSettled: (_data, _error, vars: ProfileUpdateVariables) => {
      if (isOnlyPendingMutationForScope(client, profileScopeId(vars.userId))) {
        client.invalidateQueries({ queryKey: ['profile', vars.userId] });
      }
    },
  });
}

/** For settings.tsx's "pending sync" badge next to the saved plan. */
export function useIsProfileSyncPending(): boolean {
  const pendingCount = useMutationState({
    filters: { mutationKey: PROFILE_UPDATE_KEY, status: 'pending' },
  }).length;
  return pendingCount > 0;
}

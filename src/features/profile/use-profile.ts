import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import type { ProfileInsert } from '@/features/onboarding/onboarding-context';
import { supabase } from '@/lib/supabase';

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

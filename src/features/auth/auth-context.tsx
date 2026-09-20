import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from 'react';

import { supabase } from '@/lib/supabase';

export type AuthStatus = 'loading' | 'signed-out' | 'needs-onboarding' | 'ready';

interface AuthContextValue {
  session: Session | null;
  status: AuthStatus;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function hasProfile(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('profiles').select('id').eq('id', userId).maybeSingle();
  if (error) {
    throw error;
  }
  return data !== null;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  const evaluateSession = useCallback(async (nextSession: Session | null) => {
    setSession(nextSession);
    if (!nextSession) {
      setStatus('signed-out');
      return;
    }
    try {
      const profileExists = await hasProfile(nextSession.user.id);
      setStatus(profileExists ? 'ready' : 'needs-onboarding');
    } catch {
      // Leave the previous status as-is rather than guessing; the next
      // auth event (e.g. token refresh) will retry this check.
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => evaluateSession(data.session));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      evaluateSession(nextSession);
    });

    return () => subscription.unsubscribe();
  }, [evaluateSession]);

  const refreshProfile = useCallback(async () => {
    await evaluateSession(session);
  }, [session, evaluateSession]);

  return (
    <AuthContext.Provider value={{ session, status, refreshProfile }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

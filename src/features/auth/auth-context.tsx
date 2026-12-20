import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';

import { clearAdaptiveDismissed } from '@/features/adaptive/adaptive-dismissed-store';
import { clearSeenAchievements } from '@/features/achievements/seen-achievements-store';
import { clearFastingState } from '@/features/fasting/fasting-store';
import { cancelAllReminders } from '@/features/reminders/reminder-scheduler';
import { clearReminderSettings } from '@/features/reminders/reminder-store';
import { clearShoppingChecked } from '@/features/shopping-list/checked-store';
import { clearActivitySettings } from '@/features/workouts/activity-settings-store';
import { useIsOnline } from '@/lib/network';
import { clearPersistedCache } from '@/lib/query-client';
import { supabase } from '@/lib/supabase';

export type AuthStatus = 'loading' | 'signed-out' | 'needs-onboarding' | 'ready' | 'unverified';

interface AuthContextValue {
  session: Session | null;
  status: AuthStatus;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PROFILE_EXISTS_PREFIX = 'profile-exists:';

async function hasProfile(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('profiles').select('id').eq('id', userId).maybeSingle();
  if (error) {
    throw error;
  }
  return data !== null;
}

// Every step is isolated: one failing cleanup (e.g. the notification module
// on a simulator / Expo Go) must never stop the others or surface as an
// unhandled rejection after sign-out.
function wipeLocalUserState(previousUserId: string | null): void {
  const steps: (() => unknown)[] = [
    () => (previousUserId ? AsyncStorage.removeItem(PROFILE_EXISTS_PREFIX + previousUserId) : undefined),
    () => clearPersistedCache(),
    // Reminders are a device property, not an account property (see
    // reminder-store.ts), but leaving them scheduled against a
    // no-longer-signed-in device would be confusing. Guarded for web —
    // scheduling calls throw UnavailabilityError there (no native module).
    () => (Platform.OS !== 'web' ? cancelAllReminders() : undefined),
    () => clearReminderSettings(),
    () => clearShoppingChecked(),
    () => clearActivitySettings(),
    () => clearFastingState(),
    () => clearAdaptiveDismissed(),
    () => clearSeenAchievements(),
  ];
  for (const step of steps) {
    try {
      const result = step();
      if (result instanceof Promise) {
        result.catch(() => {});
      }
    } catch {
      // ignored on purpose — see comment above
    }
  }
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const isOnline = useIsOnline();
  // Tracked so the SIGNED_OUT handler can clean up the *previous* user's
  // `profile-exists:<userId>` flag — by the time that event fires, `session`
  // (and thus the userId we'd otherwise read) is already null.
  const lastUserIdRef = useRef<string | null>(null);

  const evaluateSession = useCallback(async (nextSession: Session | null) => {
    setSession(nextSession);
    if (!nextSession) {
      setStatus('signed-out');
      return;
    }
    const userId = nextSession.user.id;
    try {
      const profileExists = await hasProfile(userId);
      if (profileExists) {
        await AsyncStorage.setItem(PROFILE_EXISTS_PREFIX + userId, '1');
      }
      setStatus(profileExists ? 'ready' : 'needs-onboarding');
    } catch {
      // hasProfile() needs the network; it just failed (offline, or Supabase
      // is unreachable). Fall back to the last known answer instead of
      // getting stuck on 'loading' forever: if we've confirmed this user has
      // a profile before, let them into the app with cached data; otherwise
      // we genuinely don't know, so ask them to reconnect (ConnectionRequired).
      const cachedProfileExists = await AsyncStorage.getItem(PROFILE_EXISTS_PREFIX + userId);
      setStatus(cachedProfileExists !== null ? 'ready' : 'unverified');
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => evaluateSession(data.session));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      // SIGNED_OUT is the one event fired exclusively by an explicit
      // supabase.auth.signOut() call (both the Settings sign-out button and
      // the delete-account flow end in signOut()) — a deliberate, user-
      // initiated transition, so it's the right place to wipe the on-disk
      // cache. We deliberately do NOT clear on INITIAL_SESSION even though
      // it can also carry a null session: on a cold start offline,
      // getSession() only reads AsyncStorage (no network call), so treating
      // "no session found at startup" the same as "user signed out" would
      // risk wiping a valid offline cache on nothing more than a startup
      // race, instead of only on a real, explicit sign-out.
      if (event === 'SIGNED_OUT') {
        const previousUserId = lastUserIdRef.current;
        // Flip the UI to the signed-out stack FIRST so every screen that
        // still observes the query cache / local stores unmounts, and only
        // then wipe that state. Wiping it under mounted screens made them
        // refetch against a dead session while the modal was closing.
        evaluateSession(nextSession);
        setTimeout(() => wipeLocalUserState(previousUserId), 250);
        return;
      }
      evaluateSession(nextSession);
    });

    return () => subscription.unsubscribe();
  }, [evaluateSession]);

  useEffect(() => {
    lastUserIdRef.current = session?.user.id ?? null;
  }, [session]);

  // The ConnectionRequired screen (shown for 'unverified') has its own
  // manual retry button via refreshProfile(), but also retry automatically
  // as soon as connectivity comes back, so the user isn't stuck there if
  // they just forget to tap it.
  useEffect(() => {
    if (isOnline && status === 'unverified') {
      // evaluateSession's first statement is a synchronous setSession() —
      // deferring the call itself (not just its state updates) to a
      // microtask keeps this consistent with its other two call sites
      // (a promise .then() and an auth-event callback), neither of which
      // invokes it directly from a synchronous effect/render body either.
      Promise.resolve().then(() => evaluateSession(session));
    }
  }, [isOnline, status, session, evaluateSession]);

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

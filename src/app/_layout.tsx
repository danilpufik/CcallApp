import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { ConnectionRequired } from '@/components/connection-required';
import { ErrorFallback } from '@/components/error-fallback';
import { OfflineBanner } from '@/components/offline-banner';
import { SyncNoticeBanner } from '@/components/sync-notice-banner';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';
import { useEffectiveColorScheme } from '@/hooks/use-effective-color-scheme';
import { initI18n } from '@/i18n';
import { initNetworkMonitoring } from '@/lib/network';
import { loadThemePreference } from '@/lib/theme-store';
import {
  PERSIST_BUSTER,
  PERSIST_MAX_AGE,
  persister,
  queryClient,
  resumeMutationsAfterRestore,
  shouldDehydrateMutation,
  shouldPersistQuery,
} from '@/lib/query-client';

// Caught by expo-router's Try wrapper around the whole root layout, so this
// renders OUTSIDE QueryClientProvider/AuthProvider/ThemeProvider below —
// ErrorFallback must not depend on any of them (see its own comments).
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <ErrorFallback error={error} onRetry={retry} />;
}

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { status, refreshProfile } = useAuth();
  const { t } = useTranslation();

  return (
    <>
      <OfflineBanner />
      <SyncNoticeBanner />
      {status === 'unverified' ? (
        <ConnectionRequired onRetry={refreshProfile} />
      ) : (
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={status === 'signed-out'}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Protected guard={status === 'needs-onboarding'}>
            <Stack.Screen name="(onboarding)" />
          </Stack.Protected>
          <Stack.Protected guard={status === 'ready'}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="food-search"
              options={{ presentation: 'modal', headerShown: true, title: t('modals.foodSearch') }}
            />
            <Stack.Screen
              name="barcode-scanner"
              options={{ presentation: 'modal', headerShown: true, title: t('modals.barcodeScanner') }}
            />
            <Stack.Screen
              name="add-food-log"
              options={{ presentation: 'modal', headerShown: true, title: t('modals.addFood') }}
            />
            <Stack.Screen
              name="custom-food"
              options={{ presentation: 'modal', headerShown: true, title: t('savedFoods.createTitle') }}
            />
            <Stack.Screen
              name="settings"
              options={{ presentation: 'modal', headerShown: true, title: t('modals.settings') }}
            />
          </Stack.Protected>
        </Stack>
      )}
      <AnimatedSplashOverlay ready={status !== 'loading'} />
    </>
  );
}

export default function RootLayout() {
  const colorScheme = useEffectiveColorScheme();
  const [startupReady, setStartupReady] = useState(false);

  useEffect(() => {
    initNetworkMonitoring();
    // Both must resolve before the first render, so the app never flashes
    // the wrong language or the wrong theme and then corrects itself.
    Promise.all([initI18n(), loadThemePreference()]).then(() => setStartupReady(true));
  }, []);

  if (!startupReady) {
    return null;
  }

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: PERSIST_MAX_AGE,
        buster: PERSIST_BUSTER,
        dehydrateOptions: {
          shouldDehydrateQuery: shouldPersistQuery,
          shouldDehydrateMutation,
        },
      }}
      onSuccess={() => resumeMutationsAfterRestore(queryClient)}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </PersistQueryClientProvider>
  );
}

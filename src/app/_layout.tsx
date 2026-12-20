// Each weight is imported from its own subpath (not the package root) so
// Metro only bundles the 3 TTFs actually used, not all 18 weight/style
// variants the root barrel file re-exports.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter, type ErrorBoundaryProps, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, View, useWindowDimensions } from 'react-native';

import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { ConnectionRequired } from '@/components/connection-required';
import { ErrorFallback } from '@/components/error-fallback';
import { NumericKeyboardAccessory } from '@/components/form/numeric-keyboard-accessory';
import { OfflineBanner } from '@/components/offline-banner';
import { SyncNoticeBanner } from '@/components/sync-notice-banner';
import { ThemedText } from '@/components/themed-text';
import { ConfirmDialogProvider, UndoToastProvider } from '@/components/ui';
import { Colors, Layout, MaxContentWidth } from '@/constants/theme';
import { loadAdaptiveDismissed } from '@/features/adaptive/adaptive-dismissed-store';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';
import { loadFastingState } from '@/features/fasting/fasting-store';
import { getReminderSettings, loadReminderSettings } from '@/features/reminders/reminder-store';
import { REMINDER_CHANNEL_ID, syncReminders } from '@/features/reminders/reminder-scheduler';
import { loadActivitySettings } from '@/features/workouts/activity-settings-store';
import { useEffectiveColorScheme } from '@/hooks/use-effective-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import i18nInstance, { initI18n } from '@/i18n';
import { loadHapticsPreference } from '@/lib/haptics-store';
import { goBackOr } from '@/lib/navigation';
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

// Built from DefaultTheme/DarkTheme (keeping their `fonts` — system font,
// unchanged in D1) but with `colors` remapped onto our own tokens, so
// anything that reads the navigation theme (the Stack header defaults,
// native-stack's own chrome) picks up the redesign instead of React
// Navigation's stock blue/white.
const LightNavigationTheme: Theme = {
  ...DefaultTheme,
  dark: false,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.light.primary,
    background: Colors.light.background,
    card: Colors.light.backgroundElement,
    text: Colors.light.text,
    border: Colors.light.border,
    notification: Colors.light.danger,
  },
};
const DarkNavigationTheme: Theme = {
  ...DarkTheme,
  dark: true,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.dark.primary,
    background: Colors.dark.background,
    card: Colors.dark.backgroundElement,
    text: Colors.dark.text,
    border: Colors.dark.border,
    notification: Colors.dark.danger,
  },
};

// Caught by expo-router's Try wrapper around the whole root layout, so this
// renders OUTSIDE QueryClientProvider/AuthProvider/ThemeProvider below —
// ErrorFallback must not depend on any of them (see its own comments).
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <ErrorFallback error={error} onRetry={retry} />;
}

SplashScreen.preventAutoHideAsync();

// Registered once at module scope, not per-render. Safe on web too (it only
// registers a JS-side event listener — confirmed in the installed package,
// NotificationsHandler.js — it never touches a native module directly).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

// A tap on a meal/water reminder goes to "Today"; a weigh-in or weekly
// summary reminder goes to "Progress" — matches each reminder's own content.
function navigateForReminderKind(router: ReturnType<typeof useRouter>, kind: unknown): void {
  if (kind === 'weigh-in' || kind === 'weekly-summary') {
    router.push('/explore');
  } else if (kind === 'meal' || kind === 'water') {
    router.push('/');
  }
}

// Web only: native-stack's header spans the full window width while the
// screen's own body is capped to MaxContentWidth and centered
// (CenteredColumn) — left flush with the window edge, the default title
// would sit well left of the content below it on a wide window. Shifting it
// right by the same centering inset (plus the screen's own left padding)
// lines the two up. This is a close approximation, not pixel-exact — it
// doesn't account for the back button's own (small, fairly constant) width.
function ScreenHeaderTitle({ children }: { children?: string }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const leftInset = Math.max(0, (width - MaxContentWidth) / 2) + Layout.screenPadding;

  return (
    <View style={{ marginLeft: leftInset }}>
      <ThemedText type="headline" numberOfLines={1} style={{ color: theme.text }}>
        {children}
      </ThemedText>
    </View>
  );
}

// Shared `headerRight` for every `presentation: 'modal'` screen — a swipe
// down closes a modal, but iOS 26's Liquid Glass header gives no other
// visual cue that one can. `goBackOr` (not a bare `router.back()`) so a
// modal opened via a deep link still has somewhere to go.
function ModalCloseButton() {
  const router = useRouter();
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Pressable
      onPress={() => goBackOr(router)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={t('common.close')}>
      <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} size={20} tintColor={theme.text} />
    </Pressable>
  );
}

const MODAL_SCREEN_OPTIONS = {
  presentation: 'modal' as const,
  headerShown: true,
  headerRight: () => <ModalCloseButton />,
};

function RootNavigator() {
  const { status, refreshProfile } = useAuth();
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const handledColdStartRef = useRef(false);

  useEffect(() => {
    // Nothing is ever scheduled on web (see reminder-permissions.ts), so a
    // tap can never happen there either — skip subscribing entirely.
    // Also wait for a signed-in, onboarded user: before that the target tab
    // routes aren't mounted yet (Stack.Protected), so a push would be lost.
    if (Platform.OS === 'web' || status !== 'ready') {
      return;
    }

    if (!handledColdStartRef.current) {
      handledColdStartRef.current = true;
      // The `Async` variant is deprecated in favor of this synchronous one
      // in the installed package (node_modules/expo-notifications/build/
      // NotificationsEmitter.d.ts) — contrary to what the public docs page
      // states; they're otherwise identical (the async one just wraps this).
      const response = Notifications.getLastNotificationResponse();
      if (response) {
        navigateForReminderKind(router, response.notification.request.content.data?.kind);
      }
    }

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      navigateForReminderKind(router, response.notification.request.content.data?.kind);
    });
    return () => subscription.remove();
  }, [router, status]);

  return (
    <>
      <OfflineBanner />
      <SyncNoticeBanner />
      {status === 'loading' ? null : status === 'unverified' ? (
        <ConnectionRequired onRetry={refreshProfile} />
      ) : (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.background },
            headerStyle: { backgroundColor: theme.backgroundElement },
            headerTintColor: theme.primary,
            headerTitleStyle: { color: theme.text },
            headerShadowVisible: false,
            headerTitle: Platform.OS === 'web' ? ({ children }) => <ScreenHeaderTitle>{children}</ScreenHeaderTitle> : undefined,
          }}>
          <Stack.Protected guard={status === 'signed-out'}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Protected guard={status === 'needs-onboarding'}>
            <Stack.Screen name="(onboarding)" />
          </Stack.Protected>
          <Stack.Protected guard={status === 'ready'}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="achievements"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('achievements.screenTitle') }}
            />
            <Stack.Screen
              name="food-search"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('modals.addFood') }}
            />
            <Stack.Screen
              name="barcode-scanner"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('modals.barcodeScanner') }}
            />
            <Stack.Screen
              name="add-food-log"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('modals.addFood') }}
            />
            <Stack.Screen
              name="custom-food"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('savedFoods.createTitle') }}
            />
            {/* Push screens, not modals: each renders its own in-content
                `ScreenHeader` (BackButton + title) instead of a native
                header, so `headerShown: false` here (the `Stack`'s own
                default) is correct as-is — matches `(auth)`/`(onboarding)`. */}
            <Stack.Screen name="settings" />
            <Stack.Screen name="settings-plan" />
            <Stack.Screen name="settings-macros" />
            <Stack.Screen name="settings-water" />
            <Stack.Screen name="settings-activity" />
            <Stack.Screen name="settings-account" />
            <Stack.Screen name="reminders" />
            <Stack.Screen
              name="recipes"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('recipes.title') }}
            />
            <Stack.Screen
              name="recipe-edit"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('recipes.createTitle') }}
            />
            <Stack.Screen
              name="recipe-ingredient"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('recipes.ingredientTitle') }}
            />
            <Stack.Screen
              name="meal-plan"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('mealPlan.title') }}
            />
            <Stack.Screen
              name="plan-pick-recipe"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('mealPlan.pickRecipeTitle') }}
            />
            <Stack.Screen
              name="shopping-list"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('shoppingList.title') }}
            />
            <Stack.Screen name="export-data" />
            <Stack.Screen
              name="meal-template-save"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('mealTemplates.saveScreenTitle') }}
            />
            <Stack.Screen
              name="meal-templates"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('mealTemplates.title') }}
            />
            <Stack.Screen
              name="workout-add"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('workouts.addTitle') }}
            />
            <Stack.Screen
              name="water-add"
              options={{ ...MODAL_SCREEN_OPTIONS, title: t('water.title') }}
            />
          </Stack.Protected>
        </Stack>
      )}
      <AnimatedSplashOverlay ready={status !== 'loading'} />
    </>
  );
}

// Guards every reminder-scheduling call: confirmed in the installed package
// (NotificationScheduler has no web implementation) that
// getAllScheduledNotificationsAsync/scheduleNotificationAsync throw
// UnavailabilityError on web, so syncReminders would always reject there.
async function syncRemindersIfSupported(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: 'Reminders',
    importance: AndroidImportance.DEFAULT,
  });
  await syncReminders(getReminderSettings(), i18nInstance.t).catch(() => {});
}

export default function RootLayout() {
  const colorScheme = useEffectiveColorScheme();
  const [startupReady, setStartupReady] = useState(false);
  // Cyrillic-complete, unlike the system font on some Android builds — see
  // `InterFontFamily` in constants/theme.ts for the weight map this feeds.
  const [fontsLoaded, fontsError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold });

  useEffect(() => {
    initNetworkMonitoring();
    // Both must resolve before the first render, so the app never flashes
    // the wrong language or the wrong theme and then corrects itself.
    Promise.all([
      initI18n(),
      loadThemePreference(),
      loadReminderSettings(),
      loadActivitySettings(),
      loadHapticsPreference(),
      loadFastingState(),
      loadAdaptiveDismissed(),
    ]).then(() => {
      setStartupReady(true);
      syncRemindersIfSupported();
    });

    // Reminder texts are localized at the moment they're scheduled, not
    // read dynamically when they fire — so a language change must
    // re-schedule everything with freshly-translated text.
    const handleLanguageChanged = () => {
      syncRemindersIfSupported();
    };
    i18nInstance.on('languageChanged', handleLanguageChanged);
    return () => {
      i18nInstance.off('languageChanged', handleLanguageChanged);
    };
  }, []);

  if (!startupReady || (!fontsLoaded && !fontsError)) {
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
      <ThemeProvider value={colorScheme === 'dark' ? DarkNavigationTheme : LightNavigationTheme}>
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
        <AuthProvider>
          <ConfirmDialogProvider>
            <UndoToastProvider>
              <RootNavigator />
              <NumericKeyboardAccessory />
            </UndoToastProvider>
          </ConfirmDialogProvider>
        </AuthProvider>
      </ThemeProvider>
    </PersistQueryClientProvider>
  );
}

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootNavigator() {
  const { status } = useAuth();

  return (
    <>
      <AnimatedSplashOverlay ready={status !== 'loading'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={status === 'signed-out'}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'needs-onboarding'}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'ready'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="food-search" options={{ presentation: 'modal', headerShown: true, title: 'Знайти продукт' }} />
          <Stack.Screen name="barcode-scanner" options={{ presentation: 'modal', headerShown: true, title: 'Сканування' }} />
          <Stack.Screen name="add-food-log" options={{ presentation: 'modal', headerShown: true, title: 'Додати їжу' }} />
          <Stack.Screen name="settings" options={{ presentation: 'modal', headerShown: true, title: 'Налаштування' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

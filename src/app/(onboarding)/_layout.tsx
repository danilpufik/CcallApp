import { Stack } from 'expo-router';

import { OnboardingProvider } from '@/features/onboarding/onboarding-context';

export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="step-1" options={{ title: 'Крок 1 з 4' }} />
        <Stack.Screen name="step-2" options={{ title: 'Крок 2 з 4' }} />
        <Stack.Screen name="step-3" options={{ title: 'Крок 3 з 4' }} />
        <Stack.Screen name="step-4" options={{ title: 'Крок 4 з 4' }} />
        <Stack.Screen name="step-5" options={{ title: 'Створити акаунт' }} />
      </Stack>
    </OnboardingProvider>
  );
}

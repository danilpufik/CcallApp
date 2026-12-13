import { Stack } from 'expo-router';

import { OnboardingProvider } from '@/features/onboarding/onboarding-context';

// iOS 26's Liquid Glass header blurs rather than fully hides what's under
// it, so the screen's own title ends up unreadable beneath it. The step
// indicator and title are rendered inside each screen's content instead
// (see OnboardingStepHeader) — the header is off for all of onboarding.
export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="step-1" />
        <Stack.Screen name="step-2" />
        <Stack.Screen name="step-3" />
        <Stack.Screen name="step-4" />
        <Stack.Screen name="step-5" />
      </Stack>
    </OnboardingProvider>
  );
}

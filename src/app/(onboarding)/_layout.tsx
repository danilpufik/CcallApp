import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { OnboardingProvider } from '@/features/onboarding/onboarding-context';

export default function OnboardingLayout() {
  const { t } = useTranslation();

  return (
    <OnboardingProvider>
      <Stack>
        <Stack.Screen name="index" options={{ title: t('common.stepProgress', { step: 1, totalSteps: 4 }) }} />
        <Stack.Screen name="step-1" options={{ title: t('common.stepProgress', { step: 1, totalSteps: 4 }) }} />
        <Stack.Screen name="step-2" options={{ title: t('common.stepProgress', { step: 2, totalSteps: 4 }) }} />
        <Stack.Screen name="step-3" options={{ title: t('common.stepProgress', { step: 3, totalSteps: 4 }) }} />
        <Stack.Screen name="step-4" options={{ title: t('common.stepProgress', { step: 4, totalSteps: 4 }) }} />
        <Stack.Screen name="step-5" options={{ title: t('onboarding.step5.title') }} />
      </Stack>
    </OnboardingProvider>
  );
}

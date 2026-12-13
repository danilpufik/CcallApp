import { useTranslation } from 'react-i18next';

import { ThemedText } from '@/components/themed-text';

type OnboardingStepHeaderProps = {
  step: number;
  totalSteps: number;
};

// Onboarding's own Stack screens render with `headerShown: false` (see
// (onboarding)/_layout.tsx) — iOS 26's Liquid Glass header blurs rather than
// hides what's beneath it, so a native title there would be unreadable.
// This renders the step indicator inline, above each screen's own title.
export function OnboardingStepHeader({ step, totalSteps }: OnboardingStepHeaderProps) {
  const { t } = useTranslation();

  return (
    <ThemedText type="caption" themeColor="textSecondary">
      {t('common.stepProgress', { step, totalSteps })}
    </ThemedText>
  );
}

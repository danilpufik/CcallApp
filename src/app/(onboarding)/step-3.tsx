import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ActivityCard } from '@/components/onboarding/activity-card';
import { OnboardingFooter } from '@/components/onboarding/onboarding-footer';
import { ThemedText } from '@/components/themed-text';
import { BackButton, FormScreen, StepProgress } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getActivityLevelOptions } from '@/features/onboarding/activity-levels';
import { ONBOARDING_TOTAL_STEPS, useOnboarding } from '@/features/onboarding/onboarding-context';
import type { ActivityLevel } from '@/lib/calorieMath';
import { goBackOr } from '@/lib/navigation';

export default function OnboardingStep3() {
  const { t } = useTranslation();
  const router = useRouter();
  const { state, updateOnboarding } = useOnboarding();
  const [activityLevel, setActivityLevel] = useState<ActivityLevel | null>(state.activityLevel);
  const activityLevelOptions = useMemo(() => getActivityLevelOptions(t), [t]);

  function handleNext() {
    if (activityLevel === null) {
      return;
    }
    updateOnboarding({ activityLevel });
    router.push('/(onboarding)/step-4');
  }

  return (
    <FormScreen footer={<OnboardingFooter onNext={handleNext} nextDisabled={activityLevel === null} />}>
      <View style={styles.headerRow}>
        <BackButton onPress={() => goBackOr(router)} />
        <StepProgress current={3} total={ONBOARDING_TOTAL_STEPS} />
      </View>

      <ThemedText type="title">{t('settings.activityLevelLabel')}</ThemedText>
      <ThemedText type="default" themeColor="textSecondary">
        {t('onboarding.step3.subtitle')}
      </ThemedText>

      <View accessibilityRole="radiogroup" style={styles.list}>
        {activityLevelOptions.map((option, index) => (
          <ActivityCard
            key={option.value}
            levelIndex={index}
            title={option.label}
            description={option.description}
            selected={option.value === activityLevel}
            onPress={() => setActivityLevel(option.value)}
          />
        ))}
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  list: {
    gap: Spacing.two,
  },
});

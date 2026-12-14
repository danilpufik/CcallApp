import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OnboardingFooter } from '@/components/onboarding/onboarding-footer';
import { OnboardingStepHeader } from '@/components/onboarding/onboarding-step-header';
import { OptionList } from '@/components/onboarding/option-list';
import { ThemedText } from '@/components/themed-text';
import { CenteredColumn } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { getActivityLevelOptions } from '@/features/onboarding/activity-levels';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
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
    <SafeAreaView style={styles.safeArea}>
      <CenteredColumn>
        <ScrollView contentContainerStyle={styles.content}>
          <OnboardingStepHeader step={3} totalSteps={4} />
          <ThemedText type="title">{t('settings.activityLevelLabel')}</ThemedText>
          <ThemedText type="default" themeColor="textSecondary">
            {t('onboarding.step3.subtitle')}
          </ThemedText>

          <OptionList options={activityLevelOptions} value={activityLevel} onChange={setActivityLevel} />
        </ScrollView>

        <View style={styles.footer}>
          <OnboardingFooter
            step={3}
            totalSteps={4}
            onBack={() => goBackOr(router)}
            onNext={handleNext}
            nextDisabled={activityLevel === null}
          />
        </View>
      </CenteredColumn>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: Layout.screenPadding,
    gap: Layout.cardGap,
  },
  footer: {
    paddingHorizontal: Layout.screenPadding,
    paddingBottom: Spacing.three,
  },
});

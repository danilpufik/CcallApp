import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NumberField } from '@/components/form/number-field';
import { OnboardingFooter } from '@/components/onboarding/onboarding-footer';
import { OnboardingStepHeader } from '@/components/onboarding/onboarding-step-header';
import { ThemedText } from '@/components/themed-text';
import { Card, CenteredColumn } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { goBackOr } from '@/lib/navigation';
import { kgToLb, lbToKg } from '@/lib/units';

const MIN_WEIGHT_KG = 30;
const MAX_WEIGHT_KG = 300;
const MIN_TIMEFRAME_WEEKS = 1;
const MAX_TIMEFRAME_WEEKS = 104;

export default function OnboardingStep2() {
  const { t } = useTranslation();
  const router = useRouter();
  const { state, updateOnboarding } = useOnboarding();
  const isImperial = state.unitsPreference === 'imperial';

  const [goalWeightKg, setGoalWeightKg] = useState<number | null>(state.goalWeightKg);
  const [goalWeightText, setGoalWeightText] = useState(
    state.goalWeightKg !== null
      ? isImperial
        ? kgToLb(state.goalWeightKg).toFixed(1)
        : String(state.goalWeightKg)
      : ''
  );
  const [timeframeText, setTimeframeText] = useState(
    state.timeframeWeeks !== null ? String(state.timeframeWeeks) : ''
  );

  function handleGoalWeightChange(text: string) {
    setGoalWeightText(text);
    const parsed = parseFloat(text.replace(',', '.'));
    if (!Number.isFinite(parsed)) {
      setGoalWeightKg(null);
      return;
    }
    setGoalWeightKg(isImperial ? lbToKg(parsed) : parsed);
  }

  const timeframeWeeks = parseInt(timeframeText, 10);
  const isGoalWeightValid =
    goalWeightKg !== null && goalWeightKg >= MIN_WEIGHT_KG && goalWeightKg <= MAX_WEIGHT_KG;
  const isTimeframeValid =
    Number.isInteger(timeframeWeeks) &&
    timeframeWeeks >= MIN_TIMEFRAME_WEEKS &&
    timeframeWeeks <= MAX_TIMEFRAME_WEEKS;
  const isValid = isGoalWeightValid && isTimeframeValid;

  function handleNext() {
    if (!isValid || goalWeightKg === null) {
      return;
    }
    updateOnboarding({ goalWeightKg, timeframeWeeks });
    router.push('/(onboarding)/step-3');
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <CenteredColumn>
      <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        <OnboardingStepHeader step={2} totalSteps={4} />
        <ThemedText type="title">{t('onboarding.step2.title')}</ThemedText>
        <ThemedText type="default" themeColor="textSecondary">
          {t('onboarding.step2.subtitle')}
        </ThemedText>

        <Card padded="large" style={styles.card}>
          <NumberField
            label={t('settings.goalWeightLabel')}
            value={goalWeightText}
            onChangeText={handleGoalWeightChange}
            suffix={isImperial ? 'lb' : t('common.kg')}
            error={goalWeightText.length > 0 && !isGoalWeightValid ? t('settings.invalidWeight') : undefined}
          />

          <NumberField
            label={t('settings.timeframeLabel')}
            value={timeframeText}
            onChangeText={setTimeframeText}
            suffix={t('settings.weeksSuffix')}
            keyboardType="number-pad"
            error={
              timeframeText.length > 0 && !isTimeframeValid
                ? t('settings.invalidTimeframe', { min: MIN_TIMEFRAME_WEEKS, max: MAX_TIMEFRAME_WEEKS })
                : undefined
            }
          />
        </Card>
      </ScrollView>

      <View style={styles.footer}>
        <OnboardingFooter step={2} totalSteps={4} onBack={() => goBackOr(router)} onNext={handleNext} nextDisabled={!isValid} />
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
  card: {
    gap: Spacing.four,
  },
  footer: {
    paddingHorizontal: Layout.screenPadding,
    paddingBottom: Spacing.three,
  },
});

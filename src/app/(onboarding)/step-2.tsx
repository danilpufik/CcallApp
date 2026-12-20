import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { StepperField } from '@/components/form/stepper-field';
import { stepValue } from '@/components/form/stepper-field-math';
import { OnboardingFooter } from '@/components/onboarding/onboarding-footer';
import { PaceCard } from '@/components/onboarding/pace-card';
import { ThemedText } from '@/components/themed-text';
import { BackButton, FormScreen, StepProgress } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { ONBOARDING_TOTAL_STEPS, useOnboarding } from '@/features/onboarding/onboarding-context';
import { goBackOr } from '@/lib/navigation';
import { kgToLb, lbToKg } from '@/lib/units';

const MIN_WEIGHT_KG = 30;
const MAX_WEIGHT_KG = 300;
const MIN_TIMEFRAME_WEEKS = 1;
const MAX_TIMEFRAME_WEEKS = 104;
// Stepper defaults for an empty field — not validation bounds, just a
// reasonable place to land on the very first "+"/"-" tap.
const DEFAULT_TIMEFRAME_WEEKS = 12;
const DEFAULT_WEIGHT_KG = 70;

export default function OnboardingStep2() {
  const { t, i18n } = useTranslation();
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

  function parseDisplayNumber(text: string): number | null {
    const parsed = parseFloat(text.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : null;
  }

  function handleGoalWeightChange(text: string) {
    setGoalWeightText(text);
    const parsed = parseDisplayNumber(text);
    setGoalWeightKg(parsed === null ? null : isImperial ? lbToKg(parsed) : parsed);
  }

  function handleGoalWeightStep(delta: 1 | -1) {
    const current = parseDisplayNumber(goalWeightText);
    const defaultStartKg = state.weightKg ?? DEFAULT_WEIGHT_KG;
    const next = stepValue(current, delta, {
      step: 1,
      min: isImperial ? kgToLb(MIN_WEIGHT_KG) : MIN_WEIGHT_KG,
      max: isImperial ? kgToLb(MAX_WEIGHT_KG) : MAX_WEIGHT_KG,
      decimals: 1,
      defaultStart: isImperial ? kgToLb(defaultStartKg) : defaultStartKg,
    });
    handleGoalWeightChange(next.toFixed(1));
  }

  function handleTimeframeStep(delta: 1 | -1) {
    const current = parseInt(timeframeText, 10);
    const next = stepValue(Number.isFinite(current) ? current : null, delta, {
      step: 1,
      min: MIN_TIMEFRAME_WEEKS,
      max: MAX_TIMEFRAME_WEEKS,
      decimals: 0,
      defaultStart: DEFAULT_TIMEFRAME_WEEKS,
    });
    setTimeframeText(String(next));
  }

  const goalWeightMinDisplay = isImperial ? kgToLb(MIN_WEIGHT_KG) : MIN_WEIGHT_KG;
  const goalWeightMaxDisplay = isImperial ? kgToLb(MAX_WEIGHT_KG) : MAX_WEIGHT_KG;
  const goalWeightDisplay = parseDisplayNumber(goalWeightText);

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
    <FormScreen footer={<OnboardingFooter onNext={handleNext} nextDisabled={!isValid} />}>
      <View style={styles.headerRow}>
        <BackButton onPress={() => goBackOr(router)} />
        <StepProgress current={2} total={ONBOARDING_TOTAL_STEPS} />
      </View>

      <ThemedText type="title">{t('onboarding.step2.title')}</ThemedText>
      <ThemedText type="default" themeColor="textSecondary">
        {t('onboarding.step2.subtitle')}
      </ThemedText>

      <StepperField
        layout="row"
        label={t('settings.goalWeightLabel')}
        value={goalWeightText}
        onChangeText={handleGoalWeightChange}
        onStep={handleGoalWeightStep}
        suffix={isImperial ? 'lb' : t('common.kg')}
        error={goalWeightText.length > 0 && !isGoalWeightValid ? t('settings.invalidWeight') : undefined}
        decrementDisabled={goalWeightDisplay !== null && goalWeightDisplay <= goalWeightMinDisplay}
        incrementDisabled={goalWeightDisplay !== null && goalWeightDisplay >= goalWeightMaxDisplay}
      />

      <StepperField
        layout="row"
        label={t('settings.timeframeLabel')}
        value={timeframeText}
        onChangeText={setTimeframeText}
        onStep={handleTimeframeStep}
        suffix={t('settings.weeksSuffix')}
        keyboardType="number-pad"
        error={
          timeframeText.length > 0 && !isTimeframeValid
            ? t('settings.invalidTimeframe', { min: MIN_TIMEFRAME_WEEKS, max: MAX_TIMEFRAME_WEEKS })
            : undefined
        }
        decrementDisabled={Number.isFinite(timeframeWeeks) && timeframeWeeks <= MIN_TIMEFRAME_WEEKS}
        incrementDisabled={Number.isFinite(timeframeWeeks) && timeframeWeeks >= MAX_TIMEFRAME_WEEKS}
      />

      <PaceCard
        weightKg={state.weightKg}
        goalWeightKg={goalWeightKg}
        timeframeWeeks={Number.isInteger(timeframeWeeks) ? timeframeWeeks : null}
        isImperial={isImperial}
        language={i18n.language}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
});

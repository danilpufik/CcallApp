import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NumberField } from '@/components/form/number-field';
import { SegmentedControl } from '@/components/form/segmented-control';
import { OnboardingFooter } from '@/components/onboarding/onboarding-footer';
import { OnboardingStepHeader } from '@/components/onboarding/onboarding-step-header';
import { ThemedText } from '@/components/themed-text';
import { Card, CenteredColumn } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import type { Sex } from '@/lib/calorieMath';
import { cmToFeetInches, feetInchesToCm, kgToLb, lbToKg, type UnitsPreference } from '@/lib/units';

const MIN_AGE = 13;
const MAX_AGE = 100;
const MIN_HEIGHT_CM = 100;
const MAX_HEIGHT_CM = 250;
const MIN_WEIGHT_KG = 30;
const MAX_WEIGHT_KG = 300;

export default function OnboardingStep1() {
  const { t } = useTranslation();
  const router = useRouter();
  const { state, updateOnboarding } = useOnboarding();

  const SEX_OPTIONS: { value: Sex; label: string }[] = [
    { value: 'female', label: t('onboarding.step1.sexFemale') },
    { value: 'male', label: t('onboarding.step1.sexMale') },
  ];

  const UNITS_OPTIONS: { value: UnitsPreference; label: string }[] = [
    { value: 'metric', label: t('settings.unitsMetric') },
    { value: 'imperial', label: t('settings.unitsImperial') },
  ];

  const [ageText, setAgeText] = useState(state.age !== null ? String(state.age) : '');
  const [sex, setSex] = useState<Sex | null>(state.sex);
  const [unitsPreference, setUnitsPreference] = useState<UnitsPreference>(state.unitsPreference);

  const [heightCm, setHeightCm] = useState<number | null>(state.heightCm);
  const initialFeetInches = state.heightCm !== null ? cmToFeetInches(state.heightCm) : null;
  const [heightCmText, setHeightCmText] = useState(state.heightCm !== null ? String(state.heightCm) : '');
  const [heightFeetText, setHeightFeetText] = useState(
    initialFeetInches ? String(initialFeetInches.feet) : ''
  );
  const [heightInchesText, setHeightInchesText] = useState(
    initialFeetInches ? String(initialFeetInches.inches) : ''
  );

  const [weightKg, setWeightKg] = useState<number | null>(state.weightKg);
  const [weightText, setWeightText] = useState(
    state.weightKg !== null
      ? unitsPreference === 'imperial'
        ? kgToLb(state.weightKg).toFixed(1)
        : String(state.weightKg)
      : ''
  );

  function parseNumber(text: string): number | null {
    const parsed = parseFloat(text.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : null;
  }

  function handleAgeChange(text: string) {
    setAgeText(text);
  }

  function handleHeightCmChange(text: string) {
    setHeightCmText(text);
    setHeightCm(parseNumber(text));
  }

  function handleFeetChange(text: string) {
    setHeightFeetText(text);
    const feet = parseInt(text, 10);
    const inches = parseInt(heightInchesText, 10) || 0;
    setHeightCm(Number.isFinite(feet) ? feetInchesToCm(feet, inches) : null);
  }

  function handleInchesChange(text: string) {
    setHeightInchesText(text);
    const feet = parseInt(heightFeetText, 10) || 0;
    const inches = parseInt(text, 10);
    setHeightCm(Number.isFinite(inches) ? feetInchesToCm(feet, inches) : null);
  }

  function handleWeightChange(text: string) {
    setWeightText(text);
    const parsed = parseNumber(text);
    setWeightKg(parsed === null ? null : unitsPreference === 'imperial' ? lbToKg(parsed) : parsed);
  }

  function handleUnitsChange(next: UnitsPreference) {
    setUnitsPreference(next);
    if (heightCm !== null) {
      if (next === 'imperial') {
        const { feet, inches } = cmToFeetInches(heightCm);
        setHeightFeetText(String(feet));
        setHeightInchesText(String(inches));
      } else {
        setHeightCmText(heightCm.toFixed(1));
      }
    }
    if (weightKg !== null) {
      setWeightText(next === 'imperial' ? kgToLb(weightKg).toFixed(1) : weightKg.toFixed(1));
    }
  }

  const age = parseInt(ageText, 10);
  const isAgeValid = Number.isInteger(age) && age >= MIN_AGE && age <= MAX_AGE;
  const isHeightValid = heightCm !== null && heightCm >= MIN_HEIGHT_CM && heightCm <= MAX_HEIGHT_CM;
  const isWeightValid = weightKg !== null && weightKg >= MIN_WEIGHT_KG && weightKg <= MAX_WEIGHT_KG;
  const isValid = isAgeValid && sex !== null && isHeightValid && isWeightValid;

  function handleNext() {
    if (!isValid || sex === null || heightCm === null || weightKg === null) {
      return;
    }
    updateOnboarding({ age, sex, heightCm, weightKg, unitsPreference });
    router.push('/(onboarding)/step-2');
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <CenteredColumn>
      <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        <OnboardingStepHeader step={1} totalSteps={4} />
        <ThemedText type="title">{t('onboarding.step1.title')}</ThemedText>
        <ThemedText type="default" themeColor="textSecondary">
          {t('onboarding.step1.subtitle')}
        </ThemedText>

        <SegmentedControl options={UNITS_OPTIONS} value={unitsPreference} onChange={handleUnitsChange} />

        <Card padded="large" style={styles.card}>
          <NumberField
            label={t('onboarding.step1.ageLabel')}
            value={ageText}
            onChangeText={handleAgeChange}
            suffix={t('onboarding.step1.ageSuffix')}
            keyboardType="number-pad"
            error={
              ageText.length > 0 && !isAgeValid
                ? t('onboarding.step1.ageError', { min: MIN_AGE, max: MAX_AGE })
                : undefined
            }
          />

          <View style={styles.field}>
            <ThemedText type="caption" themeColor="textSecondary">
              {t('onboarding.step1.sexLabel')}
            </ThemedText>
            <SegmentedControl options={SEX_OPTIONS} value={sex} onChange={setSex} />
          </View>

          {unitsPreference === 'metric' ? (
            <NumberField
              label={t('onboarding.step1.heightLabel')}
              value={heightCmText}
              onChangeText={handleHeightCmChange}
              suffix={t('onboarding.step1.heightSuffix')}
              error={heightCmText.length > 0 && !isHeightValid ? t('onboarding.step1.heightError') : undefined}
            />
          ) : (
            <View style={styles.row}>
              <NumberField
                label={t('onboarding.step1.heightFeetLabel')}
                value={heightFeetText}
                onChangeText={handleFeetChange}
                suffix="ft"
                keyboardType="number-pad"
                style={styles.rowField}
              />
              <NumberField
                label={t('onboarding.step1.heightInchesLabel')}
                value={heightInchesText}
                onChangeText={handleInchesChange}
                suffix="in"
                keyboardType="number-pad"
                style={styles.rowField}
              />
            </View>
          )}
          {unitsPreference === 'imperial' && heightFeetText.length > 0 && !isHeightValid ? (
            <ThemedText type="small" themeColor="danger">
              {t('onboarding.step1.heightError')}
            </ThemedText>
          ) : null}

          <NumberField
            label={t('onboarding.step1.currentWeightLabel')}
            value={weightText}
            onChangeText={handleWeightChange}
            suffix={unitsPreference === 'metric' ? t('common.kg') : 'lb'}
            error={weightText.length > 0 && !isWeightValid ? t('settings.invalidWeight') : undefined}
          />
        </Card>
      </ScrollView>

      <View style={styles.footer}>
        <OnboardingFooter step={1} totalSteps={4} onNext={handleNext} nextDisabled={!isValid} />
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
  field: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  rowField: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: Layout.screenPadding,
    paddingBottom: Spacing.three,
  },
});

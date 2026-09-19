import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NumberField } from '@/components/onboarding/number-field';
import { OnboardingFooter } from '@/components/onboarding/onboarding-footer';
import { SegmentedControl } from '@/components/onboarding/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import type { Sex } from '@/lib/calorieMath';
import { cmToFeetInches, feetInchesToCm, kgToLb, lbToKg, type UnitsPreference } from '@/lib/units';

const SEX_OPTIONS: { value: Sex; label: string }[] = [
  { value: 'female', label: 'Жіноча' },
  { value: 'male', label: 'Чоловіча' },
];

const UNITS_OPTIONS: { value: UnitsPreference; label: string }[] = [
  { value: 'metric', label: 'Кг / см' },
  { value: 'imperial', label: 'Фунти / фути' },
];

const MIN_AGE = 13;
const MAX_AGE = 100;
const MIN_HEIGHT_CM = 100;
const MAX_HEIGHT_CM = 250;
const MIN_WEIGHT_KG = 30;
const MAX_WEIGHT_KG = 300;

export default function OnboardingStep1() {
  const router = useRouter();
  const { state, updateOnboarding } = useOnboarding();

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
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle">Про вас</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Ці дані потрібні для розрахунку добової норми калорій.
        </ThemedText>

        <View style={styles.field}>
          <ThemedText type="small" themeColor="textSecondary">
            Одиниці виміру
          </ThemedText>
          <SegmentedControl options={UNITS_OPTIONS} value={unitsPreference} onChange={handleUnitsChange} />
        </View>

        <NumberField
          label="Вік"
          value={ageText}
          onChangeText={handleAgeChange}
          placeholder="25"
          suffix="років"
          keyboardType="number-pad"
          error={ageText.length > 0 && !isAgeValid ? `Вкажіть вік від ${MIN_AGE} до ${MAX_AGE}` : undefined}
        />

        <View style={styles.field}>
          <ThemedText type="small" themeColor="textSecondary">
            Стать
          </ThemedText>
          <SegmentedControl options={SEX_OPTIONS} value={sex} onChange={setSex} />
        </View>

        {unitsPreference === 'metric' ? (
          <NumberField
            label="Зріст"
            value={heightCmText}
            onChangeText={handleHeightCmChange}
            placeholder="170"
            suffix="см"
            error={heightCmText.length > 0 && !isHeightValid ? 'Вкажіть коректний зріст' : undefined}
          />
        ) : (
          <View style={styles.row}>
            <NumberField
              label="Зріст (фути)"
              value={heightFeetText}
              onChangeText={handleFeetChange}
              placeholder="5"
              suffix="ft"
              keyboardType="number-pad"
              style={styles.rowField}
            />
            <NumberField
              label="Зріст (дюйми)"
              value={heightInchesText}
              onChangeText={handleInchesChange}
              placeholder="7"
              suffix="in"
              keyboardType="number-pad"
              style={styles.rowField}
            />
          </View>
        )}
        {unitsPreference === 'imperial' && heightFeetText.length > 0 && !isHeightValid ? (
          <ThemedText type="small" style={styles.error}>
            Вкажіть коректний зріст
          </ThemedText>
        ) : null}

        <NumberField
          label="Поточна вага"
          value={weightText}
          onChangeText={handleWeightChange}
          placeholder={unitsPreference === 'metric' ? '70' : '154'}
          suffix={unitsPreference === 'metric' ? 'кг' : 'lb'}
          error={weightText.length > 0 && !isWeightValid ? 'Вкажіть коректну вагу' : undefined}
        />
      </ScrollView>

      <View style={styles.footer}>
        <OnboardingFooter step={1} totalSteps={4} onNext={handleNext} nextDisabled={!isValid} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: Spacing.four,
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
  error: {
    color: '#E5484D',
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
});

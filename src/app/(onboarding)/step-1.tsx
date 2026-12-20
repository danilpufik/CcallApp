import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';

import { StepperField } from '@/components/form/stepper-field';
import { stepValue } from '@/components/form/stepper-field-math';
import { BmiCard } from '@/components/onboarding/bmi-card';
import { OnboardingFooter } from '@/components/onboarding/onboarding-footer';
import { ThemedText } from '@/components/themed-text';
import { FormScreen, PillTabs, StepProgress } from '@/components/ui';
import { Spring } from '@/constants/motion';
import { Layout, Radius, Spacing, interFont } from '@/constants/theme';
import { ONBOARDING_TOTAL_STEPS, useOnboarding } from '@/features/onboarding/onboarding-context';
import { useFieldErrorVisibility } from '@/hooks/use-field-error-visibility';
import { useTheme } from '@/hooks/use-theme';
import type { Sex } from '@/lib/calorieMath';
import { haptic } from '@/lib/haptics';
import { cmToFeetInches, feetInchesToCm, kgToLb, lbToKg, type UnitsPreference } from '@/lib/units';

const SEX_ICON_SIZE = 44;

type SexButtonProps = {
  label: string;
  symbol: string;
  selected: boolean;
  onPress: () => void;
};

/** One of the two "Стать" choices — a bordered card (icon circle + label),
 * not a plain text button, per the D37 mockup. Scoped to this screen only:
 * the rest of the app has no equivalent control. */
function SexButton({ label, symbol, selected, onPress }: SexButtonProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);

  function handlePress() {
    if (selected) {
      return;
    }
    haptic.selection();
    if (!reduceMotion) {
      scale.set(withSequence(withSpring(1.05, Spring.pop), withSpring(1, Spring.pop)));
    }
    onPress();
  }

  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Pressable onPress={handlePress} accessibilityRole="radio" accessibilityState={{ selected }} style={styles.sexButtonTouch}>
      <Animated.View
        style={[
          styles.sexButton,
          { backgroundColor: selected ? theme.primarySoft : theme.backgroundElement, borderColor: selected ? `${theme.primary}99` : theme.border },
          popStyle,
        ]}>
        <View style={[styles.sexIconCircle, { backgroundColor: selected ? `${theme.primary}22` : `${theme.textSecondary}1F` }]}>
          <ThemedText type="default" themeColor={selected ? 'primary' : 'textSecondary'} style={styles.sexIconGlyph}>
            {symbol}
          </ThemedText>
        </View>
        <ThemedText type="default" themeColor={selected ? 'onPrimarySoft' : 'textSecondary'} style={styles.sexButtonText}>
          {label}
        </ThemedText>
      </Animated.View>
    </Pressable>
  );
}

const MIN_AGE = 13;
const MAX_AGE = 100;
const MIN_HEIGHT_CM = 100;
const MAX_HEIGHT_CM = 250;
const MIN_WEIGHT_KG = 30;
const MAX_WEIGHT_KG = 300;
const MIN_FEET = 3;
const MAX_FEET = 8;
const MIN_INCHES = 0;
const MAX_INCHES = 11;
// Stepper defaults for an empty field — not validation bounds, just a
// reasonable place to land on the very first "+"/"-" tap.
const DEFAULT_AGE = 25;
const DEFAULT_HEIGHT_CM = 170;
const DEFAULT_WEIGHT_KG = 70;
// `cmToFeetInches(DEFAULT_HEIGHT_CM)` — kept as literals so the imperial
// defaults don't depend on evaluation order at module scope.
const DEFAULT_FEET = 5;
const DEFAULT_INCHES = 7;

export default function OnboardingStep1() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { state, updateOnboarding } = useOnboarding();

  const SEX_OPTIONS: { value: Sex; label: string; symbol: string }[] = [
    { value: 'female', label: t('onboarding.step1.sexFemale'), symbol: '\u2640' },
    { value: 'male', label: t('onboarding.step1.sexMale'), symbol: '\u2642' },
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
  const [feetFocused, setFeetFocused] = useState(false);
  const [inchesFocused, setInchesFocused] = useState(false);
  const isFeetOrInchesFocused = feetFocused || inchesFocused;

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

  function handleAgeStep(delta: 1 | -1) {
    const current = parseInt(ageText, 10);
    const next = stepValue(Number.isFinite(current) ? current : null, delta, {
      step: 1,
      min: MIN_AGE,
      max: MAX_AGE,
      decimals: 0,
      defaultStart: DEFAULT_AGE,
    });
    handleAgeChange(String(next));
  }

  function handleHeightCmChange(text: string) {
    setHeightCmText(text);
    setHeightCm(parseNumber(text));
  }

  function handleHeightCmStep(delta: 1 | -1) {
    const next = stepValue(heightCm, delta, { step: 1, min: MIN_HEIGHT_CM, max: MAX_HEIGHT_CM, decimals: 0, defaultStart: DEFAULT_HEIGHT_CM });
    handleHeightCmChange(String(next));
  }

  function handleFeetChange(text: string) {
    setHeightFeetText(text);
    const feet = parseInt(text, 10);
    const inches = parseInt(heightInchesText, 10) || 0;
    setHeightCm(Number.isFinite(feet) ? feetInchesToCm(feet, inches) : null);
  }

  function handleFeetStep(delta: 1 | -1) {
    const current = parseInt(heightFeetText, 10);
    const next = stepValue(Number.isFinite(current) ? current : null, delta, { step: 1, min: MIN_FEET, max: MAX_FEET, decimals: 0, defaultStart: DEFAULT_FEET });
    handleFeetChange(String(next));
  }

  function handleInchesChange(text: string) {
    setHeightInchesText(text);
    const feet = parseInt(heightFeetText, 10) || 0;
    const inches = parseInt(text, 10);
    setHeightCm(Number.isFinite(inches) ? feetInchesToCm(feet, inches) : null);
  }

  function handleInchesStep(delta: 1 | -1) {
    const current = parseInt(heightInchesText, 10);
    const next = stepValue(Number.isFinite(current) ? current : null, delta, {
      step: 1,
      min: MIN_INCHES,
      max: MAX_INCHES,
      decimals: 0,
      defaultStart: DEFAULT_INCHES,
    });
    handleInchesChange(String(next));
  }

  function handleWeightChange(text: string) {
    setWeightText(text);
    const parsed = parseNumber(text);
    setWeightKg(parsed === null ? null : unitsPreference === 'imperial' ? lbToKg(parsed) : parsed);
  }

  function handleWeightStep(delta: 1 | -1) {
    const current = parseNumber(weightText);
    const isImperial = unitsPreference === 'imperial';
    const next = stepValue(current, delta, {
      step: 1,
      min: isImperial ? kgToLb(MIN_WEIGHT_KG) : MIN_WEIGHT_KG,
      max: isImperial ? kgToLb(MAX_WEIGHT_KG) : MAX_WEIGHT_KG,
      decimals: 1,
      defaultStart: isImperial ? kgToLb(DEFAULT_WEIGHT_KG) : DEFAULT_WEIGHT_KG,
    });
    handleWeightChange(next.toFixed(1));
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

  // The imperial feet+inches error is rendered below both fields (it
  // validates their combined value), not through either field's own
  // `error` prop, so it needs its own freeze-while-focused wiring.
  const isImperialHeightError = unitsPreference === 'imperial' && heightFeetText.length > 0 && !isHeightValid;
  const { visibleError: imperialHeightError } = useFieldErrorVisibility(
    isImperialHeightError ? t('onboarding.step1.heightError') : undefined,
    isFeetOrInchesFocused
  );

  function handleNext() {
    if (!isValid || sex === null || heightCm === null || weightKg === null) {
      return;
    }
    updateOnboarding({ age, sex, heightCm, weightKg, unitsPreference });
    router.push('/(onboarding)/step-2');
  }

  return (
    <FormScreen footer={<OnboardingFooter onNext={handleNext} nextDisabled={!isValid} />}>
      {/* No `BackButton` here — the original flow never offered a way back
       * out of onboarding's first step either (no `onBack` was ever wired
       * to its footer) — a same-size invisible spacer keeps this header row
       * the same 44pt height as steps 2-4's (BackButton + StepProgress) row,
       * so the step indicator doesn't jump up/down between steps. */}
      <View style={styles.headerRow}>
        <View style={styles.headerSpacer} />
        <StepProgress current={1} total={ONBOARDING_TOTAL_STEPS} />
      </View>

      <ThemedText type="title">{t('onboarding.step1.title')}</ThemedText>
      <ThemedText type="default" themeColor="textSecondary">
        {t('onboarding.step1.subtitle')}
      </ThemedText>

      <View style={styles.field}>
        <ThemedText type="caption" themeColor="textSecondary">
          {t('onboarding.step1.sexLabel')}
        </ThemedText>
        <View style={styles.row} accessibilityRole="radiogroup">
          {SEX_OPTIONS.map((option) => (
            <SexButton
              key={option.value}
              label={option.label}
              symbol={option.symbol}
              selected={sex === option.value}
              onPress={() => setSex(option.value)}
            />
          ))}
        </View>
      </View>

      {unitsPreference === 'metric' ? (
        <View style={styles.row}>
          <StepperField
            layout="tile"
            label={t('onboarding.step1.ageLabel')}
            value={ageText}
            onChangeText={handleAgeChange}
            onStep={handleAgeStep}
            suffix={t('onboarding.step1.ageSuffix')}
            keyboardType="number-pad"
            style={styles.tileField}
            decrementDisabled={isAgeValid && age <= MIN_AGE}
            incrementDisabled={isAgeValid && age >= MAX_AGE}
            error={ageText.length > 0 && !isAgeValid ? t('onboarding.step1.ageError', { min: MIN_AGE, max: MAX_AGE }) : undefined}
          />
          <StepperField
            layout="tile"
            label={t('onboarding.step1.heightLabel')}
            value={heightCmText}
            onChangeText={handleHeightCmChange}
            onStep={handleHeightCmStep}
            suffix={t('onboarding.step1.heightSuffix')}
            style={styles.tileField}
            decrementDisabled={heightCm !== null && heightCm <= MIN_HEIGHT_CM}
            incrementDisabled={heightCm !== null && heightCm >= MAX_HEIGHT_CM}
            error={heightCmText.length > 0 && !isHeightValid ? t('onboarding.step1.heightError') : undefined}
          />
          <StepperField
            layout="tile"
            label={t('onboarding.step1.currentWeightLabel')}
            value={weightText}
            onChangeText={handleWeightChange}
            onStep={handleWeightStep}
            suffix={t('common.kg')}
            style={styles.tileField}
            decrementDisabled={weightKg !== null && weightKg <= MIN_WEIGHT_KG}
            incrementDisabled={weightKg !== null && weightKg >= MAX_WEIGHT_KG}
            error={weightText.length > 0 && !isWeightValid ? t('settings.invalidWeight') : undefined}
          />
        </View>
      ) : (
        <>
          <View style={styles.grid2x2}>
            <StepperField
              layout="tile"
              label={t('onboarding.step1.ageLabel')}
              value={ageText}
              onChangeText={handleAgeChange}
              onStep={handleAgeStep}
              suffix={t('onboarding.step1.ageSuffix')}
              keyboardType="number-pad"
              style={styles.gridField}
              decrementDisabled={isAgeValid && age <= MIN_AGE}
              incrementDisabled={isAgeValid && age >= MAX_AGE}
              error={ageText.length > 0 && !isAgeValid ? t('onboarding.step1.ageError', { min: MIN_AGE, max: MAX_AGE }) : undefined}
            />
            <StepperField
              layout="tile"
              label={t('onboarding.step1.currentWeightLabel')}
              value={weightText}
              onChangeText={handleWeightChange}
              onStep={handleWeightStep}
              suffix="lb"
              style={styles.gridField}
              decrementDisabled={weightKg !== null && weightKg <= MIN_WEIGHT_KG}
              incrementDisabled={weightKg !== null && weightKg >= MAX_WEIGHT_KG}
              error={weightText.length > 0 && !isWeightValid ? t('settings.invalidWeight') : undefined}
            />
            <StepperField
              layout="tile"
              label={t('onboarding.step1.heightFeetLabel')}
              value={heightFeetText}
              onChangeText={handleFeetChange}
              onStep={handleFeetStep}
              suffix="ft"
              keyboardType="number-pad"
              style={styles.gridField}
              onFocusChange={setFeetFocused}
              decrementDisabled={(parseInt(heightFeetText, 10) || 0) <= MIN_FEET && heightFeetText.length > 0}
              incrementDisabled={(parseInt(heightFeetText, 10) || 0) >= MAX_FEET}
            />
            <StepperField
              layout="tile"
              label={t('onboarding.step1.heightInchesLabel')}
              value={heightInchesText}
              onChangeText={handleInchesChange}
              onStep={handleInchesStep}
              suffix="in"
              keyboardType="number-pad"
              style={styles.gridField}
              onFocusChange={setInchesFocused}
              decrementDisabled={heightInchesText.length > 0 && (parseInt(heightInchesText, 10) || 0) <= MIN_INCHES}
              incrementDisabled={(parseInt(heightInchesText, 10) || 0) >= MAX_INCHES}
            />
          </View>
          {imperialHeightError ? (
            <ThemedText type="small" themeColor="danger">
              {imperialHeightError}
            </ThemedText>
          ) : null}
        </>
      )}

      <PillTabs options={UNITS_OPTIONS} value={unitsPreference} onChange={handleUnitsChange} />

      <BmiCard weightKg={weightKg} heightCm={heightCm} age={isAgeValid ? age : null} language={i18n.language} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  headerSpacer: {
    width: Layout.minTouch,
    height: Layout.minTouch,
  },
  field: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  tileField: {
    flex: 1,
  },
  grid2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  gridField: {
    flexBasis: '47%',
    flexGrow: 1,
  },
  sexButtonTouch: {
    flex: 1,
  },
  sexButton: {
    minHeight: 108,
    borderWidth: 1.5,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.two,
  },
  sexIconCircle: {
    width: SEX_ICON_SIZE,
    height: SEX_ICON_SIZE,
    borderRadius: SEX_ICON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sexIconGlyph: {
    fontSize: 22,
  },
  sexButtonText: {
    ...interFont(600),
  },
});

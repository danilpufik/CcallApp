import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { NumberField } from '@/components/form/number-field';
import { SegmentedControl } from '@/components/form/segmented-control';
import { PlanSummary } from '@/components/plan/plan-summary';
import { ThemedText } from '@/components/themed-text';
import { Button, DashedNote, FormScreen, ScreenHeader, SelectRow, StableReveal } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getActivityLevelOptions } from '@/features/onboarding/activity-levels';
import { useProfile, useUpdateProfile } from '@/features/profile/use-profile';
import { AppError } from '@/lib/app-error';
import { calculateCalorieTargets, type ActivityLevel } from '@/lib/calorieMath';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/navigation';
import { useIsOnline } from '@/lib/network';
import { kgToLb, lbToKg, type UnitsPreference } from '@/lib/units';

const MIN_WEIGHT_KG = 30;
const MAX_WEIGHT_KG = 300;
const MIN_TIMEFRAME_WEEKS = 1;
const MAX_TIMEFRAME_WEEKS = 104;

/** Goal weight, timeframe, activity level, and units — moved as-is from the
 * old single-screen `settings.tsx` (same state, same handlers, same
 * `calculateCalorieTargets` preview), now its own push screen reached from
 * the "ВАШ ПЛАН" rows on the main Settings screen. */
export default function SettingsPlanScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const profileQuery = useProfile();
  const updateProfile = useUpdateProfile();
  const profile = profileQuery.data;
  const isOnline = useIsOnline();

  const [hasSyncedPlan, setHasSyncedPlan] = useState(false);
  const [planUnitsPreference, setPlanUnitsPreference] = useState<UnitsPreference>('metric');
  const [goalWeightKg, setGoalWeightKg] = useState<number | null>(null);
  const [goalWeightText, setGoalWeightText] = useState('');
  const [timeframeText, setTimeframeText] = useState('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  const UNITS_OPTIONS: { value: UnitsPreference; label: string }[] = [
    { value: 'metric', label: t('settings.unitsMetric') },
    { value: 'imperial', label: t('settings.unitsImperial') },
  ];
  const activityLevelOptions = useMemo(() => getActivityLevelOptions(t), [t]);

  // Seed the plan form from the server once the profile has loaded, using the
  // same "adjust state during render" pattern as explore.tsx's weight field
  // (no Effect) — the `hasSyncedPlan` guard makes it fire exactly once.
  if (profile && !hasSyncedPlan) {
    setHasSyncedPlan(true);
    setPlanUnitsPreference(profile.units_preference);
    setGoalWeightKg(profile.goal_weight_kg);
    setGoalWeightText(
      profile.units_preference === 'imperial'
        ? kgToLb(profile.goal_weight_kg).toFixed(1)
        : String(profile.goal_weight_kg)
    );
    setTimeframeText(String(profile.timeframe_weeks));
    setActivityLevel(profile.activity_level);
  }

  function handleGoalWeightChange(text: string) {
    setGoalWeightText(text);
    const parsed = parseFloat(text.replace(',', '.'));
    if (!Number.isFinite(parsed)) {
      setGoalWeightKg(null);
      return;
    }
    setGoalWeightKg(planUnitsPreference === 'imperial' ? lbToKg(parsed) : parsed);
  }

  function handleTimeframeChange(text: string) {
    setTimeframeText(text);
  }

  function handleActivityLevelChange(next: ActivityLevel) {
    setActivityLevel(next);
  }

  function handlePlanUnitsChange(next: UnitsPreference) {
    setPlanUnitsPreference(next);
    if (goalWeightKg !== null) {
      setGoalWeightText(next === 'imperial' ? kgToLb(goalWeightKg).toFixed(1) : goalWeightKg.toFixed(1));
    }
  }

  const timeframeWeeks = parseInt(timeframeText, 10);
  const isGoalWeightValid =
    goalWeightKg !== null && goalWeightKg >= MIN_WEIGHT_KG && goalWeightKg <= MAX_WEIGHT_KG;
  const isTimeframeValid =
    Number.isInteger(timeframeWeeks) &&
    timeframeWeeks >= MIN_TIMEFRAME_WEEKS &&
    timeframeWeeks <= MAX_TIMEFRAME_WEEKS;
  const isPlanFormValid = isGoalWeightValid && isTimeframeValid && activityLevel !== null;

  const planPreview = useMemo(() => {
    if (!profile || !isPlanFormValid || goalWeightKg === null || activityLevel === null) {
      return null;
    }
    return calculateCalorieTargets({
      age: profile.age,
      sex: profile.sex,
      heightCm: profile.height_cm,
      weightKg: profile.weight_kg,
      goalWeightKg,
      timeframeWeeks,
      activityLevel,
    });
  }, [profile, isPlanFormValid, goalWeightKg, timeframeWeeks, activityLevel]);

  async function handleSavePlan() {
    if (!isPlanFormValid || goalWeightKg === null || activityLevel === null || planPreview === null) {
      return;
    }
    setPlanError(null);
    const patch = {
      goal_weight_kg: goalWeightKg,
      timeframe_weeks: timeframeWeeks,
      activity_level: activityLevel,
      units_preference: planUnitsPreference,
      daily_calorie_target: planPreview.dailyCalorieTarget,
      daily_protein_g: planPreview.dailyProteinG,
      daily_carbs_g: planPreview.dailyCarbsG,
      daily_fat_g: planPreview.dailyFatG,
    };
    if (!isOnline) {
      // Queued (see profile-mutations.ts): the optimistic update already
      // landed, and there's no server round-trip to wait for right now.
      updateProfile.mutate(patch);
      haptic.success();
      goBackOr(router);
      return;
    }
    try {
      await updateProfile.mutateAsync(patch);
      haptic.success();
      goBackOr(router);
    } catch (e) {
      setPlanError(e instanceof AppError ? t(e.i18nKey) : e instanceof Error ? e.message : t('common.genericError'));
    }
  }

  return (
    <FormScreen
      header={<ScreenHeader title={t('settings.planTitle')} onBack={() => goBackOr(router)} />}
      footer={
        profile ? (
          <Button variant="primary" fullWidth loading={updateProfile.isPending} disabled={!isPlanFormValid} onPress={handleSavePlan}>
            {t('settings.saveChanges')}
          </Button>
        ) : undefined
      }>
      {profileQuery.isLoading ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('common.loading')}
        </ThemedText>
      ) : profileQuery.fetchStatus === 'paused' && profile === undefined ? (
        <DashedNote label={t('offline.noCachedData')} />
      ) : profile ? (
        <>
          <View style={styles.field}>
            <ThemedText type="caption" themeColor="textSecondary">
              {t('settings.unitsLabel')}
            </ThemedText>
            <SegmentedControl options={UNITS_OPTIONS} value={planUnitsPreference} onChange={handlePlanUnitsChange} />
          </View>

          <NumberField
            label={t('settings.goalWeightLabel')}
            value={goalWeightText}
            onChangeText={handleGoalWeightChange}
            suffix={planUnitsPreference === 'imperial' ? 'lb' : t('common.kg')}
            error={goalWeightText.length > 0 && !isGoalWeightValid ? t('settings.invalidWeight') : undefined}
          />

          <NumberField
            label={t('settings.timeframeLabel')}
            value={timeframeText}
            onChangeText={handleTimeframeChange}
            suffix={t('settings.weeksSuffix')}
            keyboardType="number-pad"
            error={
              timeframeText.length > 0 && !isTimeframeValid
                ? t('settings.invalidTimeframe', { min: MIN_TIMEFRAME_WEEKS, max: MAX_TIMEFRAME_WEEKS })
                : undefined
            }
          />

          <View style={styles.field}>
            <ThemedText type="caption" themeColor="textSecondary">
              {t('settings.activityLevelLabel')}
            </ThemedText>
            <View>
              {activityLevelOptions.map((option, index) => (
                <SelectRow
                  key={option.value}
                  title={option.label}
                  subtitle={option.description}
                  selected={option.value === activityLevel}
                  onPress={() => handleActivityLevelChange(option.value)}
                  divider={index < activityLevelOptions.length - 1}
                />
              ))}
            </View>
          </View>

          <StableReveal visible={planPreview !== null}>
            {planPreview ? <PlanSummary result={planPreview} language={i18n.language} /> : null}
          </StableReveal>

          {planError ? (
            <ThemedText type="small" themeColor="danger">
              {planError}
            </ThemedText>
          ) : null}
        </>
      ) : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
});

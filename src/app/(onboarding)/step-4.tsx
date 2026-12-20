import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { OnboardingFooter } from '@/components/onboarding/onboarding-footer';
import { PlanSummary } from '@/components/plan/plan-summary';
import { ThemedText } from '@/components/themed-text';
import { BackButton, FormScreen, StepProgress } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { ONBOARDING_TOTAL_STEPS, useOnboarding, type ProfileInsert } from '@/features/onboarding/onboarding-context';
import { useWeightLogs } from '@/features/weight-log/use-weight-logs';
import { calculateCalorieTargets } from '@/lib/calorieMath';
import { goBackOr } from '@/lib/navigation';
import { supabase } from '@/lib/supabase';

import OnboardingStep1 from './step-1';

export default function OnboardingStep4() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { session } = useAuth();
  const { state } = useOnboarding();
  const { addOrUpdateWeightLog } = useWeightLogs();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { age, sex, heightCm, weightKg, goalWeightKg, timeframeWeeks, activityLevel, unitsPreference } = state;
  const isComplete =
    age !== null &&
    sex !== null &&
    heightCm !== null &&
    weightKg !== null &&
    goalWeightKg !== null &&
    timeframeWeeks !== null &&
    activityLevel !== null;

  const result = useMemo(() => {
    if (!isComplete) {
      return null;
    }
    return calculateCalorieTargets({
      age,
      sex,
      heightCm,
      weightKg,
      goalWeightKg,
      timeframeWeeks,
      activityLevel,
    });
  }, [isComplete, age, sex, heightCm, weightKg, goalWeightKg, timeframeWeeks, activityLevel]);

  if (!isComplete || result === null) {
    return <OnboardingStep1 />;
  }

  async function handleConfirm() {
    if (result === null) {
      return;
    }
    const userId = session?.user.id;
    if (!userId) {
      setError(t('onboarding.step4.userNotFoundError'));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload: ProfileInsert = {
        id: userId,
        age: age as number,
        sex: sex!,
        height_cm: heightCm as number,
        weight_kg: weightKg as number,
        goal_weight_kg: goalWeightKg as number,
        timeframe_weeks: timeframeWeeks as number,
        activity_level: activityLevel!,
        units_preference: unitsPreference,
        daily_calorie_target: result.dailyCalorieTarget,
        daily_protein_g: result.dailyProteinG,
        daily_carbs_g: result.dailyCarbsG,
        daily_fat_g: result.dailyFatG,
      };

      const { error: upsertError } = await supabase.from('profiles').upsert(payload);
      if (upsertError) {
        throw upsertError;
      }

      // The starting weight as a first weight_logs entry, dated today (the
      // signup date) — not critical to onboarding itself (the profile's own
      // weight_kg above already has it), so a failure here never blocks
      // moving on; the mutation's own retry/offline-queue handles it like
      // any other weight entry. Upserting on (user_id, date) means this can
      // never create a second entry for today even if handleConfirm somehow
      // ran twice.
      addOrUpdateWeightLog.mutate(weightKg as number);

      router.push('/(onboarding)/step-5');
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.genericError'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FormScreen
      footer={
        <OnboardingFooter onNext={handleConfirm} nextLabel={t('settings.confirm')} nextLoading={submitting} />
      }>
      <View style={styles.headerRow}>
        <BackButton onPress={() => goBackOr(router)} />
        <StepProgress current={4} total={ONBOARDING_TOTAL_STEPS} />
      </View>

      <ThemedText type="title">{t('settings.planTitle')}</ThemedText>
      <ThemedText type="default" themeColor="textSecondary">
        {t('onboarding.step4.subtitle')}
      </ThemedText>

      <PlanSummary result={result} language={i18n.language} />

      {error ? (
        <ThemedText type="small" themeColor="danger">
          {error}
        </ThemedText>
      ) : null}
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

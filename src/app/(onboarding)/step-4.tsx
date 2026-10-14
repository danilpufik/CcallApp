import { Redirect, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OnboardingFooter } from '@/components/onboarding/onboarding-footer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { useOnboarding, type ProfileInsert } from '@/features/onboarding/onboarding-context';
import { calculateCalorieTargets } from '@/lib/calorieMath';
import { supabase } from '@/lib/supabase';

export default function OnboardingStep4() {
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useAuth();
  const { state } = useOnboarding();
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
    return <Redirect href="/(onboarding)/step-1" />;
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

      router.push('/(onboarding)/step-5');
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.genericError'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle">{t('settings.planTitle')}</ThemedText>

        <ThemedView type="backgroundElement" style={styles.summaryCard}>
          <SummaryRow label={t('settings.dailyCalorieTarget')} value={`${result.dailyCalorieTarget} ${t('common.kcal')}`} />
          <SummaryRow label={t('settings.protein')} value={`${result.dailyProteinG} ${t('common.grams')}`} />
          <SummaryRow label={t('settings.carbs')} value={`${result.dailyCarbsG} ${t('common.grams')}`} />
          <SummaryRow label={t('settings.fat')} value={`${result.dailyFatG} ${t('common.grams')}`} />
          <SummaryRow
            label={t('settings.expectedPace')}
            value={`${result.paceKgPerWeek.toFixed(2)} ${t('settings.kgPerWeek')}`}
          />
        </ThemedView>

        {result.warnings.length > 0 ? (
          <ThemedView type="backgroundSelected" style={styles.warningsCard}>
            <ThemedText type="smallBold">{t('settings.attentionTitle')}</ThemedText>
            {result.warnings.map((warning) => (
              <ThemedText key={warning.key} type="small">
                {t(warning.key, warning.params)}
              </ThemedText>
            ))}
          </ThemedView>
        ) : null}

        {error ? (
          <ThemedText type="small" style={styles.error}>
            {error}
          </ThemedText>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <OnboardingFooter
          step={4}
          totalSteps={4}
          onBack={() => router.back()}
          onNext={handleConfirm}
          nextLabel={t('settings.confirm')}
          nextLoading={submitting}
        />
      </View>
    </SafeAreaView>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold">{value}</ThemedText>
    </View>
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
  summaryCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  warningsCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.one,
  },
  error: {
    color: '#E5484D',
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
});

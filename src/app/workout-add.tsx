import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NumberField } from '@/components/form/number-field';
import { ThemedText } from '@/components/themed-text';
import { Button, CenteredColumn, Chip, ScreenFadeIn, ScreenGlow, StableReveal } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { Layout, Radius, Spacing } from '@/constants/theme';
import { isValidPlanDate } from '@/features/meal-plan/plan-form';
import { useProfile } from '@/features/profile/use-profile';
import { useWeightLogs } from '@/features/weight-log/use-weight-logs';
import { ACTIVITIES } from '@/features/workouts/activities';
import { estimateCalories, isValidCalories, isValidDuration } from '@/features/workouts/workout-calories';
import { useWorkoutLogs } from '@/features/workouts/use-workout-logs';
import { useTheme } from '@/hooks/use-theme';
import { asString } from '@/lib/parsers';
import { getLocalDateString } from '@/lib/date';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/navigation';

const QUICK_DURATIONS = [15, 30, 45, 60];

export default function WorkoutAddScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const params = useLocalSearchParams<{ date?: string }>();
  const rawDate = asString(params.date);
  const date = rawDate && isValidPlanDate(rawDate) ? rawDate : getLocalDateString();

  const profileQuery = useProfile();
  const weightLogsQuery = useWeightLogs();
  const { addWorkoutLog } = useWorkoutLogs(date);

  const [activityKey, setActivityKey] = useState<string | null>(null);
  const [durationText, setDurationText] = useState('');
  const [manualOverride, setManualOverride] = useState(false);
  const [manualCaloriesText, setManualCaloriesText] = useState('');

  // Last known weight: the most recent weight_logs entry (already cached by
  // "Progress"'s own query, so this doesn't add a new network request),
  // falling back to the profile's own weight_kg.
  const sortedWeightLogs = weightLogsQuery.data ?? [];
  const latestWeightLog = sortedWeightLogs.length > 0 ? sortedWeightLogs[sortedWeightLogs.length - 1] : undefined;
  const weightKg = latestWeightLog?.weight_kg ?? profileQuery.data?.weight_kg ?? 0;

  const selectedActivity = ACTIVITIES.find((activity) => activity.key === activityKey) ?? null;
  const durationMin = Number(durationText.replace(',', '.'));
  const durationValid = durationText.length > 0 && isValidDuration(durationMin);

  // weightKg === 0 means neither weight_logs nor the profile has loaded yet (or
  // is available offline with no cache): estimating from 0 kg would silently
  // save a 0 kcal workout, so no estimate is offered until a weight is known —
  // Save stays disabled meanwhile; the manual-calories override still works.
  const estimatedCalories = selectedActivity && durationValid && weightKg > 0 ? estimateCalories({ met: selectedActivity.met, weightKg, durationMin }) : null;

  const manualCalories = Number(manualCaloriesText.replace(',', '.'));
  const manualCaloriesValid = manualCaloriesText.length > 0 && isValidCalories(manualCalories);

  const caloriesBurned = manualOverride ? (manualCaloriesValid ? manualCalories : null) : estimatedCalories;

  const isValid = selectedActivity !== null && durationValid && caloriesBurned !== null;

  function handleSave() {
    if (!isValid || !selectedActivity || caloriesBurned === null) {
      return;
    }
    // No onSuccess + a direct back() together — a real bug from F2b: on a
    // fast server response, onSuccess could fire mid-close-animation and
    // dismiss the screen underneath this one too. The optimistic update
    // already lands synchronously in onMutate, so there's nothing to wait
    // for before closing either way.
    haptic.success();
    addWorkoutLog.mutate({
      activityKey: selectedActivity.key,
      durationMin,
      caloriesBurned,
      weightKgUsed: weightKg > 0 ? weightKg : null,
    });
    goBackOr(router);
  }

  return (
    <>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: t('workouts.addTitle') }} />
      <ScreenFadeIn>
      <CenteredColumn>
      <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        <View style={styles.field}>
          <ThemedText type="caption" themeColor="textSecondary">
            {t('workouts.activityLabel')}
          </ThemedText>
          <View style={styles.chipGrid}>
            {ACTIVITIES.map((activity) => (
              <Chip
                key={activity.key}
                label={t(`workouts.activity.${activity.key}`)}
                tone="soft"
                selected={activity.key === activityKey}
                onPress={() => setActivityKey(activity.key)}
              />
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <NumberField
            label={t('workouts.durationLabel')}
            value={durationText}
            onChangeText={setDurationText}
            suffix={t('common.min')}
            keyboardType="number-pad"
            error={durationText.length > 0 && !durationValid ? t('workouts.durationError') : undefined}
          />
          <View style={styles.chipGrid}>
            {QUICK_DURATIONS.map((minutes) => (
              <Chip
                key={minutes}
                label={`${minutes} ${t('common.min')}`}
                selected={String(minutes) === durationText}
                onPress={() => setDurationText(String(minutes))}
              />
            ))}
          </View>
        </View>

        <StableReveal visible={estimatedCalories !== null}>
          <View style={[styles.estimateBlock, { backgroundColor: theme.primarySoft }]}>
            <ThemedText type="headline" themeColor="onPrimarySoft" numeric>
              {t('workouts.estimatedCaloriesText', { value: estimatedCalories ?? 0 })}
            </ThemedText>
          </View>
        </StableReveal>

        <Button variant="ghost" size="sm" onPress={() => setManualOverride((prev) => !prev)}>
          {manualOverride ? t('workouts.useEstimateButton') : t('workouts.manualCaloriesButton')}
        </Button>

        {manualOverride ? (
          <Animated.View
            entering={FadeIn.duration(Duration.base).reduceMotion(ReduceMotion.System)}
            exiting={FadeOut.duration(Duration.base).reduceMotion(ReduceMotion.System)}>
            <NumberField
              label={t('workouts.caloriesLabel')}
              value={manualCaloriesText}
              onChangeText={setManualCaloriesText}
              suffix={t('common.kcal')}
              keyboardType="number-pad"
              error={manualCaloriesText.length > 0 && !manualCaloriesValid ? t('workouts.caloriesError') : undefined}
            />
          </Animated.View>
        ) : null}

        <Button variant="primary" size="md" fullWidth disabled={!isValid} onPress={handleSave}>
          {t('common.save')}
        </Button>
      </ScrollView>
      </CenteredColumn>
      </ScreenFadeIn>
      </SafeAreaView>
    </>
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
  field: {
    gap: Spacing.two,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  estimateBlock: {
    borderRadius: Radius.lg,
    padding: 16,
    alignItems: 'center',
  },
});

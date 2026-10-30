import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NumberField } from '@/components/form/number-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { isValidPlanDate } from '@/features/meal-plan/plan-form';
import { useProfile } from '@/features/profile/use-profile';
import { useWeightLogs } from '@/features/weight-log/use-weight-logs';
import { ACTIVITIES } from '@/features/workouts/activities';
import { estimateCalories, isValidCalories, isValidDuration } from '@/features/workouts/workout-calories';
import { useWorkoutLogs } from '@/features/workouts/use-workout-logs';
import { asString } from '@/lib/parsers';
import { getLocalDateString } from '@/lib/date';

const QUICK_DURATIONS = [15, 30, 45, 60];

export default function WorkoutAddScreen() {
  const { t } = useTranslation();
  const router = useRouter();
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
    addWorkoutLog.mutate({
      activityKey: selectedActivity.key,
      durationMin,
      caloriesBurned,
      weightKgUsed: weightKg > 0 ? weightKg : null,
    });
    router.back();
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: t('workouts.addTitle') }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.field}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('workouts.activityLabel')}
          </ThemedText>
          <View style={styles.activityGrid}>
            {ACTIVITIES.map((activity) => {
              const selected = activity.key === activityKey;
              return (
                <Pressable key={activity.key} onPress={() => setActivityKey(activity.key)} style={({ pressed }) => pressed && styles.pressed}>
                  <ThemedView type={selected ? 'backgroundSelected' : 'backgroundElement'} style={styles.activityChip}>
                    <ThemedText type={selected ? 'smallBold' : 'small'}>{t(`workouts.activity.${activity.key}`)}</ThemedText>
                  </ThemedView>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.field}>
          <NumberField
            label={t('workouts.durationLabel')}
            value={durationText}
            onChangeText={setDurationText}
            placeholder="30"
            suffix={t('common.min')}
            keyboardType="number-pad"
            error={durationText.length > 0 && !durationValid ? t('workouts.durationError') : undefined}
          />
          <View style={styles.quickRow}>
            {QUICK_DURATIONS.map((minutes) => (
              <Pressable key={minutes} onPress={() => setDurationText(String(minutes))} style={({ pressed }) => pressed && styles.pressed}>
                <ThemedView type="backgroundSelected" style={styles.quickButton}>
                  <ThemedText type="small">
                    {minutes} {t('common.min')}
                  </ThemedText>
                </ThemedView>
              </Pressable>
            ))}
          </View>
        </View>

        {estimatedCalories !== null ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('workouts.estimatedCaloriesText', { value: estimatedCalories })}
          </ThemedText>
        ) : null}

        <Pressable onPress={() => setManualOverride((prev) => !prev)} style={({ pressed }) => pressed && styles.pressed}>
          <ThemedText type="linkPrimary">{manualOverride ? t('workouts.useEstimateButton') : t('workouts.manualCaloriesButton')}</ThemedText>
        </Pressable>

        {manualOverride ? (
          <NumberField
            label={t('workouts.caloriesLabel')}
            value={manualCaloriesText}
            onChangeText={setManualCaloriesText}
            placeholder="0"
            suffix={t('common.kcal')}
            keyboardType="number-pad"
            error={manualCaloriesText.length > 0 && !manualCaloriesValid ? t('workouts.caloriesError') : undefined}
          />
        ) : null}

        <Pressable onPress={handleSave} disabled={!isValid} style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView type={isValid ? 'backgroundSelected' : 'backgroundElement'} style={[styles.button, !isValid && styles.disabled]}>
            <ThemedText type="smallBold">{t('common.save')}</ThemedText>
          </ThemedView>
        </Pressable>
      </ScrollView>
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
  activityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  activityChip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  quickRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  quickButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
  },
  button: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
});

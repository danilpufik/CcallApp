import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FoodLogRow } from '@/components/today/food-log-row';
import { ProgressBar } from '@/components/today/progress-bar';
import { WaterCard } from '@/components/today/water-card';
import { WorkoutCard } from '@/components/today/workout-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { mapEntriesForCopy } from '@/features/food-log/copy-previous-day';
import { getMealTypeOptions } from '@/features/food-log/meal-types';
import type { FoodLog, MealType } from '@/features/food-log/use-today-food-logs';
import { useFoodLogs } from '@/features/food-log/use-today-food-logs';
import { useProfile } from '@/features/profile/use-profile';
import { useActivitySettings } from '@/features/workouts/activity-settings-store';
import { effectiveCalorieTarget } from '@/features/workouts/activity-settings';
import { totalBurned } from '@/features/workouts/workout-types';
import { useWorkoutLogs } from '@/features/workouts/use-workout-logs';
import { useTheme } from '@/hooks/use-theme';
import { addDays, formatDisplayDate, getLocalDateString } from '@/lib/date';

const COPY_FROM_PREVIOUS_DAY_LIMIT = 50;

export default function TodayScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const profileQuery = useProfile();
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateString());
  const {
    data: entries,
    isLoading: entriesLoading,
    error: entriesError,
    fetchStatus: entriesFetchStatus,
    addFoodLog,
    deleteFoodLog,
  } = useFoodLogs(selectedDate);
  // Read-only here: only .data (for the calorie-bar adjustment) is used;
  // WorkoutCard below owns the mutations and renders from the same cached
  // query (TanStack dedupes by queryKey — this doesn't add a second request).
  const { data: workoutLogs } = useWorkoutLogs(selectedDate);
  const activitySettings = useActivitySettings();
  const previousDate = addDays(selectedDate, -1);
  // Read-only: only .data is used, to check whether the previous day has
  // anything to offer "Copy from previous day" — never mutated through this.
  const { data: previousDayEntries } = useFoodLogs(previousDate);
  const [isCopying, setIsCopying] = useState(false);
  const mealSections = useMemo(() => getMealTypeOptions(t), [t]);

  const isToday = selectedDate === getLocalDateString();
  const isLoading = profileQuery.isLoading || entriesLoading;
  const loadError = profileQuery.error ?? entriesError;
  // First launch offline, nothing cached yet: the query is 'paused' (not
  // loading, not an error) with no data — without this check it silently
  // falls through to the "no entries today" empty state below, which reads
  // as "you have no food logged" rather than "we can't tell, you're offline".
  const isPausedWithoutData =
    (profileQuery.fetchStatus === 'paused' && profileQuery.data === undefined) ||
    (entriesFetchStatus === 'paused' && entries === undefined);

  const totals = (entries ?? []).reduce(
    (acc, entry) => ({
      calories: acc.calories + entry.calories,
      protein: acc.protein + entry.protein_g,
      carbs: acc.carbs + entry.carbs_g,
      fat: acc.fat + entry.fat_g,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const entriesByMeal = new Map<MealType, FoodLog[]>();
  for (const entry of entries ?? []) {
    const list = entriesByMeal.get(entry.meal_type) ?? [];
    list.push(entry);
    entriesByMeal.set(entry.meal_type, list);
  }
  const hasEntries = (entries ?? []).length > 0;
  const canCopyFromPreviousDay = !hasEntries && (previousDayEntries ?? []).length > 0;

  function handleCopyFromPreviousDay() {
    // The button disappears on its own once the first optimistic entry
    // lands (hasEntries flips true, see canCopyFromPreviousDay above) — this
    // flag only guards the brief synchronous window before that re-render.
    if (isCopying) {
      return;
    }
    setIsCopying(true);
    const newEntries = mapEntriesForCopy(previousDayEntries ?? [], COPY_FROM_PREVIOUS_DAY_LIMIT);
    for (const entry of newEntries) {
      addFoodLog.mutate(entry);
    }
    setIsCopying(false);
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View style={styles.dateSwitcher}>
            <Pressable
              onPress={() => setSelectedDate((prev) => addDays(prev, -1))}
              hitSlop={8}
              style={({ pressed }) => pressed && styles.pressed}>
              <SymbolView
                name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
                size={22}
                tintColor={theme.text}
              />
            </Pressable>
            <ThemedText type="title" style={styles.title}>
              {formatDisplayDate(selectedDate, t)}
            </ThemedText>
            <Pressable
              onPress={() => setSelectedDate((prev) => addDays(prev, 1))}
              disabled={isToday}
              hitSlop={8}
              style={({ pressed }) => pressed && styles.pressed}>
              <SymbolView
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={22}
                tintColor={isToday ? theme.textSecondary : theme.text}
              />
            </Pressable>
          </View>
        </View>

        {isLoading ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('common.loading')}
          </ThemedText>
        ) : loadError ? (
          <ThemedText type="small" style={styles.error}>
            {t('common.loadError')}
          </ThemedText>
        ) : isPausedWithoutData ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('offline.noCachedData')}
          </ThemedText>
        ) : (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            <ThemedView type="backgroundElement" style={styles.progressCard}>
              <ProgressBar
                label={t('today.calories')}
                consumed={totals.calories}
                target={effectiveCalorieTarget(profileQuery.data?.daily_calorie_target ?? 0, totalBurned(workoutLogs ?? []), activitySettings)}
                unit={t('common.kcal')}
              />
              {activitySettings.addBurnedToLimit && totalBurned(workoutLogs ?? []) > 0 ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('workouts.limitSummary', {
                    target: profileQuery.data?.daily_calorie_target ?? 0,
                    burned: Math.round(totalBurned(workoutLogs ?? []) * activitySettings.limitShare),
                    sharePercent: activitySettings.limitShare * 100,
                  })}
                </ThemedText>
              ) : null}
              <ProgressBar
                label={t('settings.protein')}
                consumed={totals.protein}
                target={profileQuery.data?.daily_protein_g ?? 0}
                unit={t('common.grams')}
              />
              <ProgressBar
                label={t('settings.carbs')}
                consumed={totals.carbs}
                target={profileQuery.data?.daily_carbs_g ?? 0}
                unit={t('common.grams')}
              />
              <ProgressBar
                label={t('settings.fat')}
                consumed={totals.fat}
                target={profileQuery.data?.daily_fat_g ?? 0}
                unit={t('common.grams')}
              />
            </ThemedView>

            <WaterCard date={selectedDate} />

            <WorkoutCard date={selectedDate} />

            <View style={styles.list}>
              {hasEntries ? (
                mealSections
                  .filter((section) => entriesByMeal.has(section.value))
                  .map((section) => (
                    <View key={section.value} style={styles.mealSection}>
                      <ThemedText type="smallBold">{section.label}</ThemedText>
                      {entriesByMeal.get(section.value)!.map((entry) => (
                        <FoodLogRow key={entry.id} entry={entry} onDelete={(id) => deleteFoodLog.mutate(id)} />
                      ))}
                    </View>
                  ))
              ) : (
                <View style={styles.emptyState}>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
                    {isToday ? t('today.emptyToday') : t('today.emptyOtherDay')} {t('today.addFoodHint')}
                  </ThemedText>
                  {canCopyFromPreviousDay ? (
                    <Pressable
                      onPress={handleCopyFromPreviousDay}
                      disabled={isCopying}
                      style={({ pressed }) => pressed && styles.pressed}>
                      <ThemedView type="backgroundElement" style={styles.copyButton}>
                        <ThemedText type="smallBold">{t('today.copyFromPreviousDay')}</ThemedText>
                      </ThemedView>
                    </Pressable>
                  ) : null}
                </View>
              )}
            </View>
          </ScrollView>
        )}

        <Pressable
          onPress={() => router.push({ pathname: '/food-search', params: { date: selectedDate } })}
          style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView type="backgroundSelected" style={styles.addButton}>
            <ThemedText type="smallBold">{t('modals.addFood')}</ThemedText>
          </ThemedView>
        </Pressable>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.three,
    maxWidth: MaxContentWidth,
  },
  header: {
    paddingTop: Spacing.three + TopTabInset,
  },
  title: {
    fontSize: 32,
    lineHeight: 40,
  },
  dateSwitcher: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    gap: Spacing.four,
    paddingBottom: Spacing.three,
  },
  progressCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  list: {
    gap: Spacing.four,
  },
  mealSection: {
    gap: Spacing.two,
  },
  emptyState: {
    gap: Spacing.three,
    alignItems: 'center',
    paddingVertical: Spacing.five,
  },
  emptyText: {
    textAlign: 'center',
  },
  copyButton: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderRadius: Spacing.three,
  },
  error: {
    color: '#E5484D',
  },
  addButton: {
    alignSelf: 'stretch',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

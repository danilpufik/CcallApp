import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CalorieRing } from '@/components/today/calorie-ring';
import { FastingCard } from '@/components/today/fasting-card';
import { FoodLogRow } from '@/components/today/food-log-row';
import { ProgressBar } from '@/components/today/progress-bar';
import { RemainingCard } from '@/components/today/remaining-card';
import { StreakBadge } from '@/components/today/streak-badge';
import { WaterCard } from '@/components/today/water-card';
import { WeekStrip } from '@/components/today/week-strip';
import { ActivityCard, WorkoutListSection } from '@/components/today/workout-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { AnimatedNumber, Button, Card, DashedNote, SectionHeader, Skeleton } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { BottomTabInset, interFont, Layout, MaxContentWidth, Radius, Spacing, TopTabInset } from '@/constants/theme';
import { useFastingState } from '@/features/fasting/fasting-store';
import { getCalorieSummary } from '@/features/food-log/calorie-summary';
import { mapEntriesForCopy } from '@/features/food-log/copy-previous-day';
import { groupByMeal } from '@/features/food-log/meal-sections';
import { getMealTypeOptions } from '@/features/food-log/meal-types';
import { useFoodLogs } from '@/features/food-log/use-today-food-logs';
import { useWeekFoodLogDates } from '@/features/food-log/use-week-food-log-dates';
import { hasRecordsByDay, weekDays } from '@/features/food-log/week-strip';
import { resolveMacroTargets } from '@/features/profile/macro-targets';
import { useProfile } from '@/features/profile/use-profile';
import { useActivitySettings } from '@/features/workouts/activity-settings-store';
import { effectiveCalorieTarget } from '@/features/workouts/activity-settings';
import { totalBurned } from '@/features/workouts/workout-types';
import { useWorkoutLogs } from '@/features/workouts/use-workout-logs';
import { useAfterFirstPaint } from '@/hooks/use-after-first-paint';
import { useTheme } from '@/hooks/use-theme';
import { addDays, formatDisplayDate, formatLongDate, getLocalDateString } from '@/lib/date';
import { formatNumber } from '@/lib/format-number';

const COPY_FROM_PREVIOUS_DAY_LIMIT = 50;

export default function TodayScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const ready = useAfterFirstPaint();
  const profileQuery = useProfile();
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateString());
  const {
    data: entries,
    isLoading: entriesLoading,
    error: entriesError,
    fetchStatus: entriesFetchStatus,
    addFoodLog,
  } = useFoodLogs(selectedDate);
  // Read-only here: only .data (for the calorie-bar adjustment) is used;
  // ActivityCard/WorkoutListSection below own the mutations and render from
  // the same cached query (TanStack dedupes by queryKey — this doesn't add
  // a second request).
  const { data: workoutLogs } = useWorkoutLogs(selectedDate);
  const activitySettings = useActivitySettings();
  const fastingState = useFastingState();
  const previousDate = addDays(selectedDate, -1);
  // Read-only: only .data is used, to check whether the previous day has
  // anything to offer "Copy from previous day" — never mutated through this.
  const { data: previousDayEntries } = useFoodLogs(previousDate);
  const [isCopying, setIsCopying] = useState(false);
  const mealTypeOptions = useMemo(() => getMealTypeOptions(t), [t]);

  const today = getLocalDateString();
  const isToday = selectedDate === today;
  const days = weekDays(selectedDate);
  const weekStart = days[0]!;
  const { data: weekLogDates } = useWeekFoodLogDates(weekStart);
  const recordsByDay = hasRecordsByDay((weekLogDates ?? []).map((date) => ({ date })), days);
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

  const calorieTarget = effectiveCalorieTarget(
    profileQuery.data?.daily_calorie_target ?? 0,
    totalBurned(workoutLogs ?? []),
    activitySettings
  );
  const calorieSummary = getCalorieSummary(totals.calories, calorieTarget);
  const burnedCalories = totalBurned(workoutLogs ?? []);

  const groupedMeals = groupByMeal(entries ?? []);
  const hasEntries = (entries ?? []).length > 0;
  const canCopyFromPreviousDay = !hasEntries && (previousDayEntries ?? []).length > 0;

  const macroTargets = profileQuery.data ? resolveMacroTargets(profileQuery.data) : null;
  const macros = [
    { key: 'protein' as const, labelKey: 'settings.protein', value: totals.protein, target: macroTargets?.proteinG ?? 0 },
    { key: 'carbs' as const, labelKey: 'settings.carbs', value: totals.carbs, target: macroTargets?.carbsG ?? 0 },
    { key: 'fat' as const, labelKey: 'settings.fat', value: totals.fat, target: macroTargets?.fatG ?? 0 },
  ];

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
          <View style={styles.headerTitles}>
            <View style={styles.titleRow}>
              <ThemedText type="title">{formatDisplayDate(selectedDate, t)}</ThemedText>
              <StreakBadge />
            </View>
            <ThemedText type="caption" themeColor="textSecondary">
              {formatLongDate(selectedDate, i18n.language)}
            </ThemedText>
          </View>
          <View style={styles.headerIcons}>
            <Pressable
              onPress={() => setSelectedDate((prev) => addDays(prev, -1))}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('today.previousDay')}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
              <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} size={22} tintColor={theme.text} />
            </Pressable>
            <Pressable
              onPress={() => {
                if (!isToday) {
                  setSelectedDate((prev) => addDays(prev, 1));
                }
              }}
              disabled={isToday}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('today.nextDay')}
              accessibilityState={{ disabled: isToday }}
              style={({ pressed }) => [styles.iconButton, isToday && styles.iconButtonDisabled, pressed && styles.pressed]}>
              <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={22} tintColor={theme.text} />
            </Pressable>
            <Pressable
              onPress={() => router.push('/settings')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('modals.settings')}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
              <SymbolView name={{ ios: 'gearshape', android: 'settings', web: 'settings' }} size={22} tintColor={theme.textSecondary} />
            </Pressable>
          </View>
        </View>

        <View style={styles.weekStripWrap}>
          <WeekStrip dates={days} selectedDate={selectedDate} today={today} recordsByDay={recordsByDay} language={i18n.language} onSelectDate={setSelectedDate} />
        </View>

        {isLoading ? (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            <Card padded="large" style={styles.heroCard}>
              <Skeleton width={70} height={12} />
              <Skeleton width={180} height={180} style={styles.skeletonRing} />
              <View style={styles.macroRow}>
                <Skeleton height={40} style={styles.flexOne} />
                <Skeleton height={40} style={styles.flexOne} />
                <Skeleton height={40} style={styles.flexOne} />
              </View>
            </Card>
            <View style={styles.compactRow}>
              <Skeleton height={96} style={styles.flexOne} />
              <Skeleton height={96} style={styles.flexOne} />
            </View>
            <Skeleton height={56} />
            <Skeleton height={56} />
          </ScrollView>
        ) : loadError ? (
          <ThemedText type="small" themeColor="danger" style={styles.statusText}>
            {t('common.loadError')}
          </ThemedText>
        ) : isPausedWithoutData ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.statusText}>
            {t('offline.noCachedData')}
          </ThemedText>
        ) : (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            <Card padded="large" style={styles.heroCard}>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('today.calories')}
              </ThemedText>

              {calorieSummary.state !== 'none' ? (
                <>
                  <CalorieRing consumed={totals.calories} target={calorieTarget} />
                  <View style={styles.calorieStatsRow}>
                    <View style={styles.calorieStatCol}>
                      <ThemedText type="default" numeric style={styles.calorieStatValue}>
                        {formatNumber(totals.calories, i18n.language)}
                      </ThemedText>
                      <ThemedText type="caption" themeColor="textSecondary">
                        {t('today.eaten')}
                      </ThemedText>
                    </View>
                    <View style={styles.calorieStatCol}>
                      <ThemedText type="default" numeric style={styles.calorieStatValue}>
                        {formatNumber(calorieTarget, i18n.language)}
                      </ThemedText>
                      <ThemedText type="caption" themeColor="textSecondary">
                        {t('today.target')}
                      </ThemedText>
                    </View>
                    {activitySettings.addBurnedToLimit && burnedCalories > 0 ? (
                      <View style={styles.calorieStatCol}>
                        <ThemedText type="default" numeric style={styles.calorieStatValue}>
                          {formatNumber(burnedCalories, i18n.language)}
                        </ThemedText>
                        <ThemedText type="caption" themeColor="textSecondary">
                          {t('today.burned')}
                        </ThemedText>
                      </View>
                    ) : null}
                  </View>
                  {activitySettings.addBurnedToLimit && burnedCalories > 0 ? (
                    <ThemedText type="caption" themeColor="textSecondary">
                      {t('workouts.limitSummary', {
                        target: profileQuery.data?.daily_calorie_target ?? 0,
                        burned: Math.round(burnedCalories * activitySettings.limitShare),
                        sharePercent: activitySettings.limitShare * 100,
                      })}
                    </ThemedText>
                  ) : null}
                </>
              ) : (
                <AnimatedNumber type="display" value={totals.calories} format={(n) => formatNumber(n, i18n.language)} />
              )}

              <View style={[styles.heroDivider, { backgroundColor: theme.border }]} />

              <View style={styles.macroRow}>
                {macros.map((macro) => (
                  <View key={macro.key} style={styles.macroCol}>
                    <View style={styles.macroLabelRow}>
                      <View style={[styles.macroDot, { backgroundColor: theme[macro.key] }]} />
                      <ThemedText type="caption" style={styles.macroLabel}>
                        {t(macro.labelKey)}
                      </ThemedText>
                    </View>
                    <ThemedText type="default" numeric style={styles.macroValue}>
                      {formatNumber(Math.round(macro.value), i18n.language)}
                      <ThemedText type="caption" themeColor="textSecondary">
                        {' '}
                        / {formatNumber(Math.round(macro.target), i18n.language)} {t('common.grams')}
                      </ThemedText>
                    </ThemedText>
                    <ProgressBar
                      label=""
                      unit=""
                      consumed={macro.value}
                      target={macro.target}
                      variant={macro.key}
                      thickness="thin"
                      showLabel={false}
                      overTargetDanger={false}
                    />
                  </View>
                ))}
              </View>
            </Card>

            <View style={styles.compactRow}>
              <WaterCard date={selectedDate} />
              <ActivityCard date={selectedDate} />
            </View>

            {fastingState.enabled ? <FastingCard /> : null}

            {!hasEntries && canCopyFromPreviousDay ? (
              <Button variant="secondary" fullWidth disabled={isCopying} onPress={handleCopyFromPreviousDay}>
                {t('today.copyFromPreviousDay')}
              </Button>
            ) : null}

            <RemainingCard date={selectedDate} />

            {groupedMeals.map((section) => {
              const label = mealTypeOptions.find((option) => option.value === section.meal)?.label ?? section.meal;
              return (
                <View key={section.meal} style={styles.mealSection}>
                  <SectionHeader title={label} caption={section.entries.length > 0 ? `${section.calories} ${t('common.kcal')}` : undefined} />
                  {section.entries.length > 0 ? (
                    <Card padded={false}>
                      {section.entries.map((entry, index) => (
                        <Animated.View
                          key={entry.id}
                          entering={ready ? FadeInDown.duration(Duration.base).reduceMotion(ReduceMotion.System) : undefined}
                          exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                          layout={LinearTransition.duration(Duration.base).reduceMotion(ReduceMotion.System)}>
                          <FoodLogRow entry={entry} divider={index < section.entries.length - 1} />
                        </Animated.View>
                      ))}
                    </Card>
                  ) : (
                    <DashedNote
                      label={t('today.mealEmpty')}
                      onPress={() => router.push({ pathname: '/food-search', params: { date: selectedDate, mealType: section.meal } })}
                    />
                  )}
                  <View style={styles.mealTemplateActions}>
                    {section.entries.length > 0 ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onPress={() =>
                          router.push({ pathname: '/meal-template-save', params: { date: selectedDate, mealType: section.meal } })
                        }>
                        {t('mealTemplates.saveAsTemplateAction')}
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      onPress={() => router.push({ pathname: '/meal-templates', params: { date: selectedDate, mealType: section.meal } })}>
                      {t('mealTemplates.addTemplateAction')}
                    </Button>
                  </View>
                </View>
              );
            })}

            <WorkoutListSection date={selectedDate} />
          </ScrollView>
        )}

        <View style={[styles.bottomButtonWrap, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
          <Button
            variant="primary"
            size="md"
            fullWidth
            onPress={() => router.push({ pathname: '/food-search', params: { date: selectedDate } })}>
            {t('modals.addFood')}
          </Button>
        </View>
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
    // `alignSelf: 'stretch'` + maxWidth pins the column to the LEFT on wide
    // (web) screens; centre it with an explicit full width instead (same
    // idiom as explore.tsx).
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: Layout.screenPadding,
    maxWidth: MaxContentWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: Spacing.three + TopTabInset,
    paddingBottom: Layout.cardGap,
  },
  weekStripWrap: {
    paddingBottom: Layout.cardGap,
  },
  headerTitles: {
    gap: Spacing.half,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  iconButton: {
    width: Layout.minTouch,
    height: Layout.minTouch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonDisabled: {
    opacity: 0.3,
  },
  statusText: {
    paddingVertical: Spacing.four,
    textAlign: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    gap: Layout.cardGap,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  heroCard: {
    gap: Spacing.three,
  },
  skeletonRing: {
    alignSelf: 'center',
    borderRadius: Radius.pill,
  },
  flexOne: {
    flex: 1,
  },
  heroDivider: {
    height: 1,
  },
  calorieStatsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Layout.cardGap * 2,
  },
  calorieStatCol: {
    alignItems: 'center',
    gap: Spacing.half,
  },
  calorieStatValue: {
    ...interFont(600),
  },
  macroRow: {
    flexDirection: 'row',
    gap: Layout.cardGap,
  },
  macroCol: {
    flex: 1,
    gap: Spacing.half,
  },
  macroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  macroDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  macroLabel: {
    ...interFont(600),
  },
  macroValue: {
    ...interFont(600),
  },
  compactRow: {
    flexDirection: 'row',
    gap: Layout.cardGap,
  },
  mealSection: {
    gap: Spacing.two,
  },
  mealTemplateActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  bottomButtonWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
    paddingBottom: BottomTabInset + Spacing.three,
  },
  pressed: {
    opacity: 0.7,
  },
});

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdaptiveCheckInCard } from '@/components/progress/adaptive-check-in-card';
import { BodyMeasurementsSection } from '@/components/progress/body-measurements-section';
import { CaloriesBarChart } from '@/components/progress/calories-bar-chart';
import { DatePresetPicker } from '@/components/progress/date-preset-picker';
import { MacroTrendChart } from '@/components/progress/macro-trend-chart';
import { ProgressPhotosSection } from '@/components/progress/progress-photos-section';
import { WeightBarsChart } from '@/components/progress/weight-bars-chart';
import { WeightEntryCard } from '@/components/progress/weight-entry-card';
import { WeightHeroCard } from '@/components/progress/weight-hero-card';
import { WeeklyReviewCard } from '@/components/progress/weekly-review-card';
import { ProgressBar } from '@/components/today/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Badge, DashedNote, EnterStagger, ListRow, PillTabs, ScreenGlow, SectionHeader, Skeleton } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { BottomTabInset, Layout, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { bucketSeries } from '@/features/food-log/bucket-series';
import { useDailyTotals } from '@/features/food-log/use-daily-totals';
import { averageCalories, averageMacro, bucketMacroTrend, daysOnTargetCount } from '@/features/food-log/nutrition-stats';
import { resolveMacroTargets } from '@/features/profile/macro-targets';
import { useProfile } from '@/features/profile/use-profile';
import { useStreak } from '@/features/streak/use-streak';
import { getGoalProgress } from '@/features/weight-log/goal-progress';
import { useWeightLogs } from '@/features/weight-log/use-weight-logs';
import { calculateBmi, getBmiCategory } from '@/lib/bmi';
import { formatChartLabel } from '@/lib/chart-label';
import { formatDisplayDate, getLocalDateString, resolveWeightLogDate, type WeightLogDatePreset } from '@/lib/date';
import { haptic } from '@/lib/haptics';
import { formatSignedDecimal } from '@/lib/format-number';
import { parseWeightKg } from '@/lib/parsers';
import { kgToLb, lbToKg } from '@/lib/units';

type Period = '7' | '30' | '90' | '365';
type Tab = 'weight' | 'calories' | 'macros' | 'body' | 'photos';

const ON_TARGET_TOLERANCE_PERCENT = 10;

function formatWeightText(kg: number, isImperial: boolean): string {
  return (isImperial ? kgToLb(kg) : kg).toFixed(1);
}

export default function ProgressScreen() {
  const { t, i18n } = useTranslation();
  const profileQuery = useProfile();
  const macroTargets = profileQuery.data ? resolveMacroTargets(profileQuery.data) : null;

  const [period, setPeriod] = useState<Period>('30');
  const [tab, setTab] = useState<Tab>('weight');
  const periodDays = Number(period);

  const PERIOD_OPTIONS: { value: Period; label: string }[] = [
    { value: '7', label: t('progress.period7') },
    { value: '30', label: t('progress.period30') },
    { value: '90', label: t('progress.period90') },
    { value: '365', label: t('progress.period365') },
  ];
  const TAB_OPTIONS: { value: Tab; label: string }[] = [
    { value: 'weight', label: t('progress.tabWeight') },
    { value: 'calories', label: t('progress.tabCalories') },
    { value: 'macros', label: t('progress.tabMacros') },
    { value: 'body', label: t('progress.tabBody') },
    { value: 'photos', label: t('progress.tabPhotos') },
  ];

  const {
    data: weightLogs,
    isLoading: logsLoading,
    error: logsError,
    fetchStatus: logsFetchStatus,
    addOrUpdateWeightLog,
  } = useWeightLogs(periodDays);

  // Independent of the selected period/tab — the calorie/macro analytics
  // below only need the server's RPC (see migration 20261016100000); a
  // missing/old server (function not deployed yet) must not break the rest
  // of this screen, so its loading/error state is handled locally wherever
  // it's rendered, same as water-card.tsx's soft-unavailable pattern.
  const dailyTotalsQuery = useDailyTotals(periodDays);
  // Same grace-aware streak as the "Сьогодні" badge (features/streak) —
  // one shared source so the two screens never disagree on the count.
  const streak = useStreak();

  const isImperial = profileQuery.data?.units_preference === 'imperial';
  const unit = isImperial ? 'lb' : t('common.kg');
  const toDisplay = (kg: number) => (isImperial ? kgToLb(kg) : kg);

  const today = getLocalDateString();
  const isLoading = profileQuery.isLoading || logsLoading;
  // Same "paused, first launch offline, nothing cached" case as today's screen.
  const isPausedWithoutData =
    (profileQuery.fetchStatus === 'paused' && profileQuery.data === undefined) ||
    (logsFetchStatus === 'paused' && weightLogs === undefined);

  const [datePreset, setDatePreset] = useState<WeightLogDatePreset>('today');
  const [customDateText, setCustomDateText] = useState('');
  const selectedDate = resolveWeightLogDate(datePreset, customDateText, today);
  const selectedEntry = selectedDate !== null ? weightLogs?.find((log) => log.date === selectedDate) ?? null : null;

  const [weightText, setWeightText] = useState('');
  const [syncedForDate, setSyncedForDate] = useState<string | null>(null);

  // Seed the field from the server whenever the selected date changes
  // (including the very first time, since `syncedForDate` starts null),
  // without an Effect: adjusting state during render is React's documented
  // pattern for this ("sync state to a value that just became available/
  // changed"). Gating on `isLoading` (not just `logsLoading`) matters
  // because `isImperial` comes from the profile query, which can resolve
  // after the weight-logs query — seeding earlier would format the initial
  // value in the wrong unit and never re-sync.
  if (!isLoading && selectedDate !== null && selectedDate !== syncedForDate) {
    setSyncedForDate(selectedDate);
    setWeightText(selectedEntry ? formatWeightText(selectedEntry.weight_kg, isImperial) : '');
  }

  const parsedWeight = parseWeightKg(weightText);
  const isValid = parsedWeight !== null && selectedDate !== null;
  const entryCaption =
    datePreset === 'today' ? t('progress.weightToday') : t('progress.weightForDate', { date: formatDisplayDate(selectedDate ?? today, t) });

  function handleSave() {
    if (parsedWeight === null || selectedDate === null) {
      return;
    }
    const weightKg = isImperial ? lbToKg(parsedWeight) : parsedWeight;
    haptic.success();
    addOrUpdateWeightLog.mutate(weightKg, selectedDate);
  }

  const loadError = profileQuery.error ?? logsError;

  const latestEntry = weightLogs && weightLogs.length > 0 ? weightLogs[weightLogs.length - 1] : null;
  const currentWeightKg = latestEntry?.weight_kg ?? profileQuery.data?.weight_kg ?? null;
  const goalWeightKg = profileQuery.data?.goal_weight_kg ?? null;
  const goalProgress = getGoalProgress(currentWeightKg, goalWeightKg);
  const goalDisplay = goalWeightKg !== null ? toDisplay(goalWeightKg) : null;
  const remainingDisplay = goalProgress.state === 'remaining' ? toDisplay(goalProgress.valueKg) : null;

  const heightCm = profileQuery.data?.height_cm ?? null;
  const bmi = currentWeightKg !== null && heightCm !== null ? calculateBmi(currentWeightKg, heightCm) : null;
  // Category is only meaningful with adult reference ranges; under-18 gets
  // the raw value without a category label (see lib/bmi.ts).
  const showBmiCategory = (profileQuery.data?.age ?? 0) >= 18;

  // Weight tab: bucketed to keep 90-day/1-year charts readable (see
  // bucket-series.ts) — days without an entry are gaps, never zero-filled.
  // Converted to the display unit here, once, so WeightChart never has to
  // know about units at all.
  const weightBuckets = bucketSeries(
    (weightLogs ?? []).map((log) => ({ date: log.date, value: log.weight_kg })),
    periodDays
  );
  const weightChartEntries = weightBuckets.map((bucket) => ({ date: bucket.key, value: toDisplay(bucket.value) }));
  const weightChangeKg =
    weightBuckets.length >= 2 ? weightBuckets[weightBuckets.length - 1].value - weightBuckets[0].value : null;
  const changeLabel =
    weightChangeKg !== null
      ? t('progress.changeShort', { value: `${formatSignedDecimal(toDisplay(weightChangeKg), i18n.language)} ${unit}` })
      : null;
  const weightChartLabel =
    weightChartEntries.length >= 2
      ? t('progress.weightChartLabel', {
          from: formatChartLabel(weightChartEntries[0].date),
          to: formatChartLabel(weightChartEntries[weightChartEntries.length - 1].date),
          unit,
        })
      : '';
  // Composing "За {{period}}" + an existing period7/30/90/365 label reads
  // grammatically wrong in at least German/Ukrainian for the 365-day case
  // ("Letzte 1 Jahr" / "За 1 рік" as a composed phrase, vs. "Letztes
  // Jahr"/"За останній рік" as its own fully-formed string) — so this is 4
  // dedicated, independently-worded keys instead of one with interpolation.
  const WEIGHT_CHART_PERIOD_LABELS: Record<Period, string> = {
    '7': t('progress.chartPeriod7'),
    '30': t('progress.chartPeriod30'),
    '90': t('progress.chartPeriod90'),
    '365': t('progress.chartPeriod365'),
  };
  const weightChartPeriodLabel = WEIGHT_CHART_PERIOD_LABELS[period];

  // Calories/macros tabs: both driven by the same dailyTotalsQuery.
  const dailyTotals = dailyTotalsQuery.data ?? [];
  const totalsUnavailable = !!dailyTotalsQuery.error;
  const totalsPausedWithoutData = dailyTotalsQuery.fetchStatus === 'paused' && dailyTotalsQuery.data === undefined;
  const totalsLoading = dailyTotalsQuery.isLoading;
  const hasTotalsForPeriod = dailyTotals.length > 0;

  const caloriesBuckets = bucketSeries(
    dailyTotals.map((entry) => ({ date: entry.date, value: entry.calories })),
    periodDays
  );
  const calorieTarget = profileQuery.data?.daily_calorie_target ?? 0;
  const averageCaloriesValue = averageCalories(dailyTotals);
  const daysOnTarget = daysOnTargetCount(dailyTotals, calorieTarget, ON_TARGET_TOLERANCE_PERCENT);
  const caloriesChartLabel =
    caloriesBuckets.length > 0
      ? t('progress.caloriesChartLabel', {
          from: formatChartLabel(caloriesBuckets[0].key),
          to: formatChartLabel(caloriesBuckets[caloriesBuckets.length - 1].key),
        })
      : '';

  const macroTrendPoints = bucketMacroTrend(dailyTotals, periodDays);
  const averageProtein = averageMacro(dailyTotals, 'protein_g');
  const averageCarbs = averageMacro(dailyTotals, 'carbs_g');
  const averageFat = averageMacro(dailyTotals, 'fat_g');
  const macroChartLabel =
    macroTrendPoints.length > 0
      ? t('progress.macroChartLabel', {
          from: formatChartLabel(macroTrendPoints[0].key),
          to: formatChartLabel(macroTrendPoints[macroTrendPoints.length - 1].key),
        })
      : '';

  const showTotalsStates = tab === 'calories' || tab === 'macros';

  return (
    <ThemedView style={styles.container}>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <ThemedText type="title">{t('progress.title')}</ThemedText>
            {!streak.isLoading && streak.current > 0 ? <Badge label={t('progress.streakLabel', { count: streak.current })} /> : null}
          </View>

          <EnterStagger index={0}>
            <WeeklyReviewCard />
          </EnterStagger>
          <EnterStagger index={1}>
            <AdaptiveCheckInCard />
          </EnterStagger>

          {isLoading ? (
            <>
              <Skeleton height={100} />
              <Skeleton height={40} />
              <View style={styles.chipRow}>
                <Skeleton width={72} height={32} />
                <Skeleton width={72} height={32} />
                <Skeleton width={72} height={32} />
              </View>
              <Skeleton height={180} />
              <Skeleton height={140} />
            </>
          ) : loadError ? (
            <ThemedText type="small" themeColor="danger" style={styles.statusText}>
              {t('common.loadError')}
            </ThemedText>
          ) : isPausedWithoutData ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.statusText}>
              {t('offline.noCachedData')}
            </ThemedText>
          ) : (
            <>
              <EnterStagger index={2}>
                <WeightHeroCard
                  displayWeight={currentWeightKg !== null ? toDisplay(currentWeightKg) : null}
                  unit={unit}
                  language={i18n.language}
                  goalState={goalProgress.state}
                  goalDisplay={goalDisplay}
                  remainingDisplay={remainingDisplay}
                  changeLabel={tab === 'weight' ? changeLabel : null}
                  changeValue={weightChangeKg !== null ? toDisplay(weightChangeKg) : null}
                />
              </EnterStagger>

              <EnterStagger index={3} style={styles.tabsSection}>
                <PillTabs options={TAB_OPTIONS} value={tab} onChange={setTab} />
                {tab !== 'photos' ? <PillTabs options={PERIOD_OPTIONS} value={period} onChange={setPeriod} tone="soft" /> : null}
              </EnterStagger>

              <Animated.View
                key={tab}
                entering={FadeIn.duration(Duration.base).reduceMotion(ReduceMotion.System)}
                exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                style={styles.tabContentSection}>
              {tab === 'weight' ? (
                <>
                  <View style={styles.chartSection}>
                    <WeightBarsChart
                      entries={weightChartEntries}
                      goal={goalDisplay}
                      unit={unit}
                      language={i18n.language}
                      accessibilityLabel={weightChartLabel}
                      periodLabel={weightChartPeriodLabel}
                    />
                  </View>

                  <WeightEntryCard
                    caption={entryCaption}
                    value={weightText}
                    onChangeText={setWeightText}
                    suffix={unit}
                    isValid={isValid}
                    isPending={addOrUpdateWeightLog.isPending}
                    hasError={!!addOrUpdateWeightLog.error}
                    onSave={handleSave}>
                    <DatePresetPicker
                      preset={datePreset}
                      onPresetChange={setDatePreset}
                      customDateText={customDateText}
                      onCustomDateChange={setCustomDateText}
                      selectedDate={selectedDate}
                    />
                  </WeightEntryCard>

                  {bmi !== null ? (
                    <ListRow
                      title={t('bmi.title')}
                      subtitle={t('bmi.note')}
                      value={showBmiCategory ? `${bmi.toFixed(1)} · ${t(`bmi.${getBmiCategory(bmi)}`)}` : bmi.toFixed(1)}
                    />
                  ) : null}
                </>
              ) : null}

              {tab === 'body' ? (
                <BodyMeasurementsSection
                  periodDays={periodDays}
                  unitsPreference={profileQuery.data?.units_preference ?? 'metric'}
                  language={i18n.language}
                />
              ) : null}

              {tab === 'photos' ? <ProgressPhotosSection /> : null}

              {showTotalsStates ? (
                totalsLoading ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.statusText}>
                    {t('common.loading')}
                  </ThemedText>
                ) : totalsUnavailable ? (
                  <ThemedText type="small" themeColor="danger" style={styles.statusText}>
                    {t('progress.analyticsUnavailable')}
                  </ThemedText>
                ) : totalsPausedWithoutData ? (
                  <DashedNote label={t('offline.noCachedData')} />
                ) : !hasTotalsForPeriod ? (
                  <DashedNote label={t('progress.noDataInPeriod')} />
                ) : tab === 'calories' ? (
                  <>
                    <View style={styles.chartSection}>
                      <CaloriesBarChart points={caloriesBuckets} target={calorieTarget} language={i18n.language} accessibilityLabel={caloriesChartLabel} />
                    </View>
                    <View>
                      <ListRow title={t('progress.averageCaloriesLabel')} value={`${Math.round(averageCaloriesValue)} ${t('common.kcal')}`} divider />
                      <ListRow title={t('progress.daysWithRecords')} value={t('progress.outOf', { days: dailyTotals.length, total: periodDays })} divider />
                      <ListRow title={t('progress.daysOnTargetLabel')} value={String(daysOnTarget)} />
                    </View>
                  </>
                ) : (
                  <>
                    <View style={styles.macroSection}>
                      <SectionHeader title={t('progress.macroAverageTitle')} />
                      <ProgressBar
                        label={t('settings.protein')}
                        consumed={Math.round(averageProtein)}
                        target={macroTargets?.proteinG ?? 0}
                        unit={t('common.grams')}
                        variant="protein"
                        thickness="thin"
                        overTargetDanger={false}
                      />
                      <ProgressBar
                        label={t('settings.carbs')}
                        consumed={Math.round(averageCarbs)}
                        target={macroTargets?.carbsG ?? 0}
                        unit={t('common.grams')}
                        variant="carbs"
                        thickness="thin"
                        overTargetDanger={false}
                      />
                      <ProgressBar
                        label={t('settings.fat')}
                        consumed={Math.round(averageFat)}
                        target={macroTargets?.fatG ?? 0}
                        unit={t('common.grams')}
                        variant="fat"
                        thickness="thin"
                        overTargetDanger={false}
                      />
                    </View>
                    {macroTrendPoints.length >= 2 ? (
                      <View style={styles.chartSection}>
                        <MacroTrendChart points={macroTrendPoints} accessibilityLabel={macroChartLabel} />
                      </View>
                    ) : null}
                  </>
                )
              ) : null}
              </Animated.View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  dateRow: {
    gap: Spacing.two,
  },
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    alignSelf: 'stretch',
  },
  content: {
    padding: Layout.screenPadding,
    gap: Layout.cardGap,
    paddingTop: Layout.screenPadding + TopTabInset,
    paddingBottom: BottomTabInset + Spacing.three,
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusText: {
    paddingVertical: Spacing.four,
    textAlign: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  tabsSection: {
    gap: Layout.cardGap,
  },
  tabContentSection: {
    gap: Layout.cardGap,
  },
  chartSection: {
    gap: Spacing.two,
  },
  macroSection: {
    gap: Spacing.three,
  },
});

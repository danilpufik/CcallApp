import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdaptiveCheckInCard } from '@/components/progress/adaptive-check-in-card';
import { BodyMeasurementsSection } from '@/components/progress/body-measurements-section';
import { CaloriesBarChart } from '@/components/progress/calories-bar-chart';
import { DatePresetPicker } from '@/components/progress/date-preset-picker';
import { MacroTrendChart } from '@/components/progress/macro-trend-chart';
import { ProgressPhotosSection } from '@/components/progress/progress-photos-section';
import { WeightChart } from '@/components/progress/weight-chart';
import { WeightEntryCard } from '@/components/progress/weight-entry-card';
import { WeightHeroCard } from '@/components/progress/weight-hero-card';
import { ProgressBar } from '@/components/today/progress-bar';
import { SegmentedControl } from '@/components/form/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Badge, Button, Card, Chip, DashedNote, ListRow, SectionHeader, Skeleton } from '@/components/ui';
import { BottomTabInset, Layout, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { bucketSeries } from '@/features/food-log/bucket-series';
import { useDailyTotals } from '@/features/food-log/use-daily-totals';
import { averageCalories, averageMacro, bucketMacroTrend, daysOnTargetCount } from '@/features/food-log/nutrition-stats';
import { computeStreak } from '@/features/food-log/streak';
import { resolveMacroTargets } from '@/features/profile/macro-targets';
import { useProfile } from '@/features/profile/use-profile';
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

const STREAK_LOOKBACK_DAYS = 365;
const ON_TARGET_TOLERANCE_PERCENT = 10;

function formatWeightText(kg: number, isImperial: boolean): string {
  return (isImperial ? kgToLb(kg) : kg).toFixed(1);
}

export default function ProgressScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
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
  // Streak always looks at the last 365 days regardless of the selected
  // period — a separate query (cached independently by its own `days` key).
  const streakTotalsQuery = useDailyTotals(STREAK_LOOKBACK_DAYS);
  const streak =
    streakTotalsQuery.data !== undefined
      ? computeStreak(streakTotalsQuery.data.map((entry) => entry.date), getLocalDateString())
      : null;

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
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <ThemedText type="title">{t('progress.title')}</ThemedText>
            {streak !== null && streak > 0 ? <Badge label={t('progress.streakLabel', { count: streak })} /> : null}
          </View>

          <AdaptiveCheckInCard />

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
              <WeightHeroCard
                displayWeight={currentWeightKg !== null ? toDisplay(currentWeightKg) : null}
                unit={unit}
                language={i18n.language}
                goalState={goalProgress.state}
                goalDisplay={goalDisplay}
                remainingDisplay={remainingDisplay}
              />

              <SegmentedControl options={TAB_OPTIONS} value={tab} onChange={setTab} />
              {tab !== 'photos' ? (
                <View style={styles.chipRow}>
                  {PERIOD_OPTIONS.map((option) => (
                    <Chip key={option.value} label={option.label} selected={option.value === period} onPress={() => setPeriod(option.value)} />
                  ))}
                </View>
              ) : null}

              {tab === 'weight' ? (
                <>
                  <Card style={styles.chartCard}>
                    <WeightChart entries={weightChartEntries} goal={goalDisplay} unit={unit} language={i18n.language} accessibilityLabel={weightChartLabel} changeLabel={changeLabel} />
                  </Card>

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
                    <Card padded={false}>
                      <ListRow
                        title={t('bmi.title')}
                        subtitle={t('bmi.note')}
                        value={showBmiCategory ? `${bmi.toFixed(1)} · ${t(`bmi.${getBmiCategory(bmi)}`)}` : bmi.toFixed(1)}
                        style={styles.listRow}
                      />
                    </Card>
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
                    <Card style={styles.chartCard}>
                      <CaloriesBarChart points={caloriesBuckets} target={calorieTarget} language={i18n.language} accessibilityLabel={caloriesChartLabel} />
                    </Card>
                    <Card padded={false}>
                      <ListRow title={t('progress.averageCaloriesLabel')} value={`${Math.round(averageCaloriesValue)} ${t('common.kcal')}`} divider style={styles.listRow} />
                      <ListRow title={t('progress.daysWithRecords')} value={t('progress.outOf', { days: dailyTotals.length, total: periodDays })} divider style={styles.listRow} />
                      <ListRow title={t('progress.daysOnTargetLabel')} value={String(daysOnTarget)} style={styles.listRow} />
                    </Card>
                  </>
                ) : (
                  <>
                    <Card padded="large" style={styles.macroCard}>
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
                    </Card>
                    {macroTrendPoints.length >= 2 ? (
                      <Card style={styles.chartCard}>
                        <MacroTrendChart points={macroTrendPoints} accessibilityLabel={macroChartLabel} />
                      </Card>
                    ) : null}
                  </>
                )
              ) : null}
            </>
          )}

          <Button variant="secondary" fullWidth onPress={() => router.push('/settings')}>
            {t('modals.settings')}
          </Button>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  dateRow: {
    gap: Spacing.two,
  },
  // ListRow has no horizontal padding of its own (it also lives inside padded
  // cards) — rows in a `padded={false}` Card must add it, or text sits flush
  // against the card border.
  listRow: {
    paddingHorizontal: Layout.cardPadding,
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
  chartCard: {
    gap: Spacing.two,
  },
  macroCard: {
    gap: Spacing.three,
  },
});

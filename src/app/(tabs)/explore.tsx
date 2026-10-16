import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CaloriesBarChart } from '@/components/progress/calories-bar-chart';
import { MacroTrendChart } from '@/components/progress/macro-trend-chart';
import { WeightChart } from '@/components/progress/weight-chart';
import { NumberField } from '@/components/form/number-field';
import { SegmentedControl } from '@/components/form/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { bucketSeries } from '@/features/food-log/bucket-series';
import { useDailyTotals } from '@/features/food-log/use-daily-totals';
import { averageCalories, averageMacro, bucketMacroTrend, daysOnTargetCount } from '@/features/food-log/nutrition-stats';
import { computeStreak } from '@/features/food-log/streak';
import { useProfile } from '@/features/profile/use-profile';
import { useWeightLogs } from '@/features/weight-log/use-weight-logs';
import { calculateBmi, getBmiCategory } from '@/lib/bmi';
import { getLocalDateString } from '@/lib/date';
import { parseWeightKg } from '@/lib/parsers';
import { kgToLb, lbToKg } from '@/lib/units';

type Period = '7' | '30' | '90' | '365';
type Tab = 'weight' | 'calories' | 'macros';

const STREAK_LOOKBACK_DAYS = 365;
const ON_TARGET_TOLERANCE_PERCENT = 10;

function formatWeight(kg: number, isImperial: boolean): string {
  return (isImperial ? kgToLb(kg) : kg).toFixed(1);
}

export default function ProgressScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const profileQuery = useProfile();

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
      ? computeStreak(streakTotalsQuery.data.map((t) => t.date), getLocalDateString())
      : null;

  const isImperial = profileQuery.data?.units_preference === 'imperial';
  const today = getLocalDateString();
  const todayEntry = weightLogs?.find((log) => log.date === today) ?? null;
  const isLoading = profileQuery.isLoading || logsLoading;
  // Same "paused, first launch offline, nothing cached" case as today's screen.
  const isPausedWithoutData =
    (profileQuery.fetchStatus === 'paused' && profileQuery.data === undefined) ||
    (logsFetchStatus === 'paused' && weightLogs === undefined);

  const [weightText, setWeightText] = useState('');
  const [hasSyncedInitialWeight, setHasSyncedInitialWeight] = useState(false);

  // Seed the field from the server once BOTH profile and weight logs have
  // loaded, without an Effect: adjusting state during render is React's
  // documented pattern for this ("sync state to a value the first time it
  // becomes available"), and the `hasSyncedInitialWeight` guard makes it
  // fire exactly once. Gating on `isLoading` (not just `logsLoading`)
  // matters because `isImperial` comes from the profile query, which can
  // resolve after the weight-logs query — seeding earlier would format the
  // initial value in the wrong unit and never re-sync.
  if (!isLoading && !hasSyncedInitialWeight) {
    setHasSyncedInitialWeight(true);
    if (todayEntry) {
      setWeightText(formatWeight(todayEntry.weight_kg, isImperial));
    }
  }

  const parsedWeight = parseWeightKg(weightText);
  const isValid = parsedWeight !== null;

  function handleSave() {
    if (parsedWeight === null) {
      return;
    }
    const weightKg = isImperial ? lbToKg(parsedWeight) : parsedWeight;
    addOrUpdateWeightLog.mutate(weightKg);
  }

  const loadError = profileQuery.error ?? logsError;

  const latestEntry = weightLogs && weightLogs.length > 0 ? weightLogs[weightLogs.length - 1] : null;
  const currentWeightKg = latestEntry?.weight_kg ?? profileQuery.data?.weight_kg ?? null;
  const goalWeightKg = profileQuery.data?.goal_weight_kg ?? null;
  const remainingKg = currentWeightKg !== null && goalWeightKg !== null ? currentWeightKg - goalWeightKg : null;

  const heightCm = profileQuery.data?.height_cm ?? null;
  const bmi = currentWeightKg !== null && heightCm !== null ? calculateBmi(currentWeightKg, heightCm) : null;
  // Category is only meaningful with adult reference ranges; under-18 gets
  // the raw value without a category label (see lib/bmi.ts).
  const showBmiCategory = (profileQuery.data?.age ?? 0) >= 18;

  // Weight tab: bucketed to keep 90-day/1-year charts readable (see
  // bucket-series.ts) — days without an entry are gaps, never zero-filled.
  const weightBuckets = bucketSeries(
    (weightLogs ?? []).map((log) => ({ date: log.date, value: log.weight_kg })),
    periodDays
  );
  const weightChartEntries = weightBuckets.map((bucket) => ({ date: bucket.key, weightKg: bucket.value }));
  const weightChangeKg =
    weightBuckets.length >= 2 ? weightBuckets[weightBuckets.length - 1].value - weightBuckets[0].value : null;

  // Calories/macros tabs: both driven by the same dailyTotalsQuery.
  const dailyTotals = dailyTotalsQuery.data ?? [];
  const totalsUnavailable = !!dailyTotalsQuery.error;
  const totalsPausedWithoutData = dailyTotalsQuery.fetchStatus === 'paused' && dailyTotalsQuery.data === undefined;
  const totalsLoading = dailyTotalsQuery.isLoading;
  const hasTotalsForPeriod = dailyTotals.length > 0;

  const caloriesBuckets = bucketSeries(
    dailyTotals.map((t) => ({ date: t.date, value: t.calories })),
    periodDays
  );
  const calorieTarget = profileQuery.data?.daily_calorie_target ?? 0;
  const averageCaloriesValue = averageCalories(dailyTotals);
  const daysOnTarget = daysOnTargetCount(dailyTotals, calorieTarget, ON_TARGET_TOLERANCE_PERCENT);

  const macroTrendPoints = bucketMacroTrend(dailyTotals, periodDays);
  const averageProtein = averageMacro(dailyTotals, 'protein_g');
  const averageCarbs = averageMacro(dailyTotals, 'carbs_g');
  const averageFat = averageMacro(dailyTotals, 'fat_g');

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="title" style={styles.title}>
            {t('progress.title')}
          </ThemedText>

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
            <>
              <NumberField
                label={t('progress.weightToday')}
                value={weightText}
                onChangeText={setWeightText}
                placeholder={isImperial ? '154.0' : '70.0'}
                suffix={isImperial ? 'lb' : t('common.kg')}
                keyboardType="decimal-pad"
              />

              <Pressable
                onPress={handleSave}
                disabled={!isValid || addOrUpdateWeightLog.isPending}
                style={({ pressed }) => pressed && styles.pressed}>
                <ThemedView
                  type={isValid ? 'backgroundSelected' : 'backgroundElement'}
                  style={[styles.button, (!isValid || addOrUpdateWeightLog.isPending) && styles.disabled]}>
                  <ThemedText type="smallBold">{addOrUpdateWeightLog.isPending ? '...' : t('common.save')}</ThemedText>
                </ThemedView>
              </Pressable>

              {addOrUpdateWeightLog.error ? (
                <ThemedText type="small" style={styles.error}>
                  {t('progress.saveError')}
                </ThemedText>
              ) : null}

              {bmi !== null ? (
                <ThemedView type="backgroundElement" style={styles.summaryCard}>
                  <ThemedText type="subtitle">{t('bmi.title')}</ThemedText>
                  <ThemedText type="smallBold">
                    {showBmiCategory ? `${bmi.toFixed(1)} · ${t(`bmi.${getBmiCategory(bmi)}`)}` : bmi.toFixed(1)}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('bmi.note')}
                  </ThemedText>
                </ThemedView>
              ) : null}

              {streak !== null ? (
                <ThemedText type="smallBold" style={styles.streak}>
                  {t('progress.streakLabel', { count: streak })}
                </ThemedText>
              ) : null}

              <SegmentedControl options={PERIOD_OPTIONS} value={period} onChange={setPeriod} />
              <SegmentedControl options={TAB_OPTIONS} value={tab} onChange={setTab} />

              {tab === 'weight' ? (
                <>
                  <ThemedView type="backgroundElement" style={styles.chartCard}>
                    <WeightChart entries={weightChartEntries} />
                  </ThemedView>

                  <ThemedView type="backgroundElement" style={styles.summaryCard}>
                    {weightChangeKg !== null ? (
                      <SummaryRow
                        label={t('progress.weightChangeLabel')}
                        value={`${weightChangeKg >= 0 ? '+' : ''}${formatWeight(weightChangeKg, isImperial)} ${isImperial ? 'lb' : t('common.kg')}`}
                      />
                    ) : null}
                    {currentWeightKg !== null && goalWeightKg !== null && remainingKg !== null ? (
                      <>
                        <SummaryRow
                          label={t('progress.currentWeight')}
                          value={`${formatWeight(currentWeightKg, isImperial)} ${isImperial ? 'lb' : t('common.kg')}`}
                        />
                        <SummaryRow
                          label={t('progress.goal')}
                          value={`${formatWeight(goalWeightKg, isImperial)} ${isImperial ? 'lb' : t('common.kg')}`}
                        />
                        <SummaryRow
                          label={t('progress.remaining')}
                          value={`${formatWeight(Math.abs(remainingKg), isImperial)} ${isImperial ? 'lb' : t('common.kg')}`}
                        />
                      </>
                    ) : null}
                  </ThemedView>
                </>
              ) : null}

              {tab === 'calories' || tab === 'macros' ? (
                totalsLoading ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('common.loading')}
                  </ThemedText>
                ) : totalsUnavailable ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                    {t('progress.analyticsUnavailable')}
                  </ThemedText>
                ) : totalsPausedWithoutData ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                    {t('offline.noCachedData')}
                  </ThemedText>
                ) : !hasTotalsForPeriod ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                    {t('progress.noDataInPeriod')}
                  </ThemedText>
                ) : tab === 'calories' ? (
                  <>
                    <ThemedView type="backgroundElement" style={styles.chartCard}>
                      <CaloriesBarChart points={caloriesBuckets} target={calorieTarget} />
                    </ThemedView>
                    <ThemedView type="backgroundElement" style={styles.summaryCard}>
                      <SummaryRow
                        label={t('progress.averageCaloriesLabel')}
                        value={`${Math.round(averageCaloriesValue)} ${t('common.kcal')}`}
                      />
                      <SummaryRow
                        label={t('progress.daysWithRecordsLabel', { days: dailyTotals.length, total: periodDays })}
                        value=""
                      />
                      <SummaryRow label={t('progress.daysOnTargetLabel')} value={String(daysOnTarget)} />
                    </ThemedView>
                  </>
                ) : (
                  <>
                    <ThemedView type="backgroundElement" style={styles.summaryCard}>
                      <ProfileMacroRow
                        label={t('settings.protein')}
                        average={averageProtein}
        colorKey="chart1"
                        target={profileQuery.data?.daily_protein_g ?? 0}
                      />
                      <ProfileMacroRow
                        label={t('settings.carbs')}
                        average={averageCarbs}
        colorKey="chart2"
                        target={profileQuery.data?.daily_carbs_g ?? 0}
                      />
                      <ProfileMacroRow
                        label={t('settings.fat')}
                        average={averageFat}
        colorKey="chart3"
                        target={profileQuery.data?.daily_fat_g ?? 0}
                      />
                    </ThemedView>
                    {macroTrendPoints.length >= 2 ? (
                      <ThemedView type="backgroundElement" style={styles.chartCard}>
                        <MacroTrendChart points={macroTrendPoints} />
                      </ThemedView>
                    ) : null}
                  </>
                )
              ) : null}
            </>
          )}

          <Pressable
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [styles.settingsButtonWrapper, pressed && styles.pressed]}>
            <ThemedView type="backgroundSelected" style={styles.settingsButton}>
              <ThemedText type="linkPrimary">{t('modals.settings')}</ThemedText>
            </ThemedView>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      {value ? <ThemedText type="smallBold">{value}</ThemedText> : null}
    </View>
  );
}

function ProfileMacroRow({
  label,
  average,
  target,
  colorKey,
}: {
  label: string;
  average: number;
  target: number;
  colorKey: 'chart1' | 'chart2' | 'chart3';
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const ratio = target > 0 ? average / target : 0;
  const widthPercent = Math.max(0, Math.min(100, ratio * 100));
  return (
    <View style={styles.macroRow}>
      <View style={styles.summaryRow}>
        <ThemedText type="small" themeColor="textSecondary">
          {label}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {Math.round(average)} / {target} {t('common.grams')}
        </ThemedText>
      </View>
      <ThemedView type="backgroundSelected" style={styles.macroTrack}>
        <View style={[styles.macroFill, { width: `${widthPercent}%`, backgroundColor: theme[colorKey] }]} />
      </ThemedView>
    </View>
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
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.four,
    paddingTop: Spacing.four + TopTabInset,
    paddingBottom: BottomTabInset + Spacing.three,
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  title: {
    fontSize: 32,
    lineHeight: 40,
  },
  button: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  chartCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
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
  macroRow: {
    gap: Spacing.one,
  },
  macroTrack: {
    height: Spacing.two,
    borderRadius: Spacing.one,
    overflow: 'hidden',
  },
  macroFill: {
    height: '100%',
    borderRadius: Spacing.one,
  },
  streak: {
    textAlign: 'center',
  },
  centerText: {
    textAlign: 'center',
  },
  error: {
    color: '#E5484D',
  },
  settingsButtonWrapper: {
    paddingTop: Spacing.three,
  },
  settingsButton: {
    alignSelf: 'stretch',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

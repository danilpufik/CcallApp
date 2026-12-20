import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Chip, EnterStagger, ListRow, ScreenGlow, SectionHeader, Skeleton, StatRow, Toggle } from '@/components/ui';
import { BottomTabInset, interFont, Layout, MaxContentWidth, Radius, Spacing, TopTabInset } from '@/constants/theme';
import { useAdaptiveCheckIn } from '@/features/adaptive/use-adaptive-check-in';
import { FASTING_PROTOCOL_HOURS } from '@/features/fasting/fasting';
import { setFastingEnabled, setProtocol, useFastingState } from '@/features/fasting/fasting-store';
import { useDailyTotals } from '@/features/food-log/use-daily-totals';
import { resolveMacroTargets } from '@/features/profile/macro-targets';
import { buildMonthGrid } from '@/features/profile/month-grid';
import { computeMonthStats } from '@/features/profile/month-stats';
import { useProfile } from '@/features/profile/use-profile';
import { useStreak } from '@/features/streak/use-streak';
import { useWeightLogs } from '@/features/weight-log/use-weight-logs';
import { useEffectiveColorScheme } from '@/hooks/use-effective-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { getLocalDateString } from '@/lib/date';
import { formatNumber, formatSignedDecimal } from '@/lib/format-number';
import { setThemePreference } from '@/lib/theme-store';
import { kgToLb } from '@/lib/units';

const MONTH_LOOKBACK_DAYS = 30;
const MONTH_GRID_COLUMNS = 15;

function ChevronRight() {
  const theme = useTheme();
  return <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} tintColor={theme.textSecondary} />;
}

function MonthGrid({ cells }: { cells: { date: string; status: 'logged' | 'empty' }[] }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const rows: (typeof cells)[] = [];
  for (let i = 0; i < cells.length; i += MONTH_GRID_COLUMNS) {
    rows.push(cells.slice(i, i + MONTH_GRID_COLUMNS));
  }

  return (
    <View
      style={styles.monthGrid}
      accessible
      accessibilityLabel={t('profile.monthGridAccessibilityLabel', { logged: cells.filter((cell) => cell.status === 'logged').length, total: cells.length })}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.monthGridRow}>
          {row.map((cell) => (
            <View
              key={cell.date}
              style={[styles.monthGridCell, { backgroundColor: cell.status === 'logged' ? theme.primary : theme.primarySoft }]}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const colorScheme = useEffectiveColorScheme();
  const profileQuery = useProfile();
  const fastingState = useFastingState();
  const weightLogsQuery = useWeightLogs(MONTH_LOOKBACK_DAYS);
  const monthTotalsQuery = useDailyTotals(MONTH_LOOKBACK_DAYS);
  // Same grace-aware streak as the "Сьогодні" badge (features/streak) — one
  // shared source so screens never disagree on the count.
  const streak = useStreak();

  const adaptiveCheckIn = useAdaptiveCheckIn();

  const profile = profileQuery.data;
  const isLoading = profileQuery.isLoading || weightLogsQuery.isLoading || monthTotalsQuery.isLoading;
  const loadError = profileQuery.error ?? weightLogsQuery.error ?? monthTotalsQuery.error;
  const isPausedWithoutData =
    (profileQuery.fetchStatus === 'paused' && profile === undefined) ||
    (monthTotalsQuery.fetchStatus === 'paused' && monthTotalsQuery.data === undefined);

  const isImperial = profile?.units_preference === 'imperial';
  const unit = isImperial ? 'lb' : t('common.kg');
  const toDisplay = (kg: number) => (isImperial ? kgToLb(kg) : kg);

  const weightLogs = weightLogsQuery.data ?? [];
  const latestEntry = weightLogs.length > 0 ? weightLogs[weightLogs.length - 1] : null;
  const currentWeightKg = latestEntry?.weight_kg ?? profile?.weight_kg ?? null;
  const goalWeightKg = profile?.goal_weight_kg ?? null;

  const macroTargets = profile ? resolveMacroTargets(profile) : null;

  const monthStats = computeMonthStats(monthTotalsQuery.data ?? []);
  const monthGridCells = buildMonthGrid(
    (monthTotalsQuery.data ?? []).map((day) => day.date),
    getLocalDateString(),
    MONTH_LOOKBACK_DAYS,
  );

  return (
    <ThemedView style={styles.container}>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <ThemedText type="title">{t('profile.title')}</ThemedText>
            <Pressable
              onPress={() => setThemePreference(colorScheme === 'dark' ? 'light' : 'dark')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('theme.toggleButtonLabel')}
              style={({ pressed }) => [styles.themeButton, { backgroundColor: theme.backgroundElement }, pressed && styles.pressed]}>
              <SymbolView
                name={{
                  ios: colorScheme === 'dark' ? 'sun.max' : 'moon',
                  android: colorScheme === 'dark' ? 'light_mode' : 'dark_mode',
                  web: colorScheme === 'dark' ? 'light_mode' : 'dark_mode',
                }}
                size={20}
                tintColor={theme.text}
              />
            </Pressable>
          </View>

          {isLoading ? (
            <>
              <Skeleton height={140} />
              <Skeleton height={100} />
              <Skeleton height={56} />
              <Skeleton height={56} />
            </>
          ) : loadError ? (
            <ThemedText type="small" themeColor="danger" style={styles.statusText}>
              {t('common.loadError')}
            </ThemedText>
          ) : isPausedWithoutData ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.statusText}>
              {t('offline.noCachedData')}
            </ThemedText>
          ) : profile ? (
            <>
              <EnterStagger index={0} style={styles.planSection}>
                <SectionHeader title={t('profile.myPlanTitle')} variant="eyebrow" />
                <StatRow
                  items={[
                    { key: 'calories', label: t('profile.calorieTargetLabel'), value: `${formatNumber(profile.daily_calorie_target, i18n.language)} ${t('common.kcal')}` },
                    ...(currentWeightKg !== null && goalWeightKg !== null
                      ? [{ key: 'weight', label: t('profile.weightToGoalLabel'), value: `${toDisplay(currentWeightKg).toFixed(1)} → ${toDisplay(goalWeightKg).toFixed(1)} ${unit}` }]
                      : []),
                  ]}
                />
                {macroTargets ? (
                  <View style={styles.macroChipRow}>
                    <View style={[styles.macroChip, { backgroundColor: theme.proteinSoft }]}>
                      <ThemedText type="small" style={{ color: theme.onProteinSoft }}>
                        {t('settings.protein')} {Math.round(macroTargets.proteinG)} {t('common.grams')}
                      </ThemedText>
                    </View>
                    <View style={[styles.macroChip, { backgroundColor: theme.carbsSoft }]}>
                      <ThemedText type="small" style={{ color: theme.onCarbsSoft }}>
                        {t('settings.carbs')} {Math.round(macroTargets.carbsG)} {t('common.grams')}
                      </ThemedText>
                    </View>
                    <View style={[styles.macroChip, { backgroundColor: theme.fatSoft }]}>
                      <ThemedText type="small" style={{ color: theme.onFatSoft }}>
                        {t('settings.fat')} {Math.round(macroTargets.fatG)} {t('common.grams')}
                      </ThemedText>
                    </View>
                  </View>
                ) : null}

                {adaptiveCheckIn.result?.status === 'ok' ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('adaptive.summarySuggestion', { delta: formatSignedDecimal(adaptiveCheckIn.result.deltaFromCurrent, i18n.language, 0) })}
                  </ThemedText>
                ) : adaptiveCheckIn.result?.status === 'on-track' ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('adaptive.summaryOnTrack')}
                  </ThemedText>
                ) : null}
              </EnterStagger>

              <EnterStagger index={1} style={styles.monthSection}>
                <View style={styles.monthHeader}>
                  <ThemedText type="default" style={styles.boldText}>
                    {t('profile.myMonthTitle')}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" numeric>
                    {t('progress.outOf', { days: monthStats.daysWithRecords, total: MONTH_LOOKBACK_DAYS })}
                  </ThemedText>
                </View>
                <MonthGrid cells={monthGridCells} />
              </EnterStagger>

              <EnterStagger index={2}>
                <ListRow
                  title={t('streak.rowLabel')}
                  left={<SymbolView name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }} size={18} tintColor={theme.primary} />}
                  value={!streak.isLoading ? t('streak.daysCount', { count: streak.current }) : undefined}
                  divider
                  onPress={() => router.push('/achievements')}
                />
                {monthStats.averageCalories !== null ? (
                  <ListRow
                    title={t('progress.averageCaloriesLabel')}
                    value={`${formatNumber(Math.round(monthStats.averageCalories), i18n.language)} ${t('common.kcal')}`}
                    divider
                  />
                ) : null}
                <ListRow
                  title={t('fasting.toggleLabel')}
                  right={<Toggle value={fastingState.enabled} onValueChange={setFastingEnabled} accessibilityLabel={t('fasting.toggleLabel')} />}
                />
                {fastingState.enabled ? (
                  <View style={styles.chipRow}>
                    {FASTING_PROTOCOL_HOURS.map((hours) => (
                      <Chip
                        key={hours}
                        label={t('fasting.protocolChip', { hours })}
                        selected={fastingState.protocolHours === hours}
                        onPress={() => setProtocol(hours)}
                      />
                    ))}
                  </View>
                ) : null}
              </EnterStagger>

              <EnterStagger index={3}>
                <ListRow title={t('reminders.title')} divider right={<ChevronRight />} onPress={() => router.push('/reminders')} />
                <ListRow title={t('modals.settings')} right={<ChevronRight />} onPress={() => router.push('/settings')} />
              </EnterStagger>
            </>
          ) : null}
        </ScrollView>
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
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: Layout.screenPadding,
    maxWidth: MaxContentWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.three + TopTabInset,
    paddingBottom: Layout.cardGap,
  },
  themeButton: {
    width: Layout.minTouch,
    height: Layout.minTouch,
    borderRadius: Layout.minTouch / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
  // Cancels `safeArea`'s own `paddingHorizontal` so the ScrollView spans its
  // full width — otherwise iOS draws the scroll indicator deep into the
  // content, over chips/text, instead of at the screen edge. `content`'s own
  // `paddingHorizontal` below restores every child's prior inset.
  scroll: {
    marginHorizontal: -Layout.screenPadding,
  },
  content: {
    gap: Layout.cardGap,
    paddingHorizontal: Layout.screenPadding,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  statusText: {
    paddingVertical: Spacing.four,
    textAlign: 'center',
  },
  planSection: {
    gap: Spacing.three,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  macroChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  macroChip: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  monthSection: {
    gap: Spacing.two,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  boldText: {
    ...interFont(600),
  },
  monthGrid: {
    gap: Spacing.half,
  },
  monthGridRow: {
    flexDirection: 'row',
    gap: Spacing.half,
  },
  monthGridCell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: Radius.sm,
  },
});

import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Badge, Card, Chip, ListRow, Skeleton, Toggle } from '@/components/ui';
import { BottomTabInset, Layout, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { useAdaptiveCheckIn } from '@/features/adaptive/use-adaptive-check-in';
import { FASTING_PROTOCOL_HOURS } from '@/features/fasting/fasting';
import { setFastingEnabled, setProtocol, useFastingState } from '@/features/fasting/fasting-store';
import { useDailyTotals } from '@/features/food-log/use-daily-totals';
import { computeStreak } from '@/features/food-log/streak';
import { resolveMacroTargets } from '@/features/profile/macro-targets';
import { computeMonthStats } from '@/features/profile/month-stats';
import { useProfile } from '@/features/profile/use-profile';
import { useWeightLogs } from '@/features/weight-log/use-weight-logs';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber, formatSignedDecimal } from '@/lib/format-number';
import { getLocalDateString } from '@/lib/date';
import { kgToLb } from '@/lib/units';

const MONTH_LOOKBACK_DAYS = 30;
const STREAK_LOOKBACK_DAYS = 365;

function ChevronRight() {
  const theme = useTheme();
  return <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} tintColor={theme.textSecondary} />;
}

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const profileQuery = useProfile();
  const fastingState = useFastingState();
  const weightLogsQuery = useWeightLogs(MONTH_LOOKBACK_DAYS);
  const monthTotalsQuery = useDailyTotals(MONTH_LOOKBACK_DAYS);
  const streakTotalsQuery = useDailyTotals(STREAK_LOOKBACK_DAYS);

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
  const streak =
    streakTotalsQuery.data !== undefined
      ? computeStreak(streakTotalsQuery.data.map((entry) => entry.date), getLocalDateString())
      : null;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <ThemedText type="title">{t('profile.title')}</ThemedText>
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
              <Card padded="large" style={styles.cardGap}>
                <ThemedText type="caption" themeColor="textSecondary">
                  {t('profile.myPlanTitle')}
                </ThemedText>

                <View style={styles.planRow}>
                  <ThemedText type="default">{t('profile.calorieTargetLabel')}</ThemedText>
                  <ThemedText type="default" numeric>
                    {formatNumber(profile.daily_calorie_target, i18n.language)} {t('common.kcal')}
                  </ThemedText>
                </View>

                {macroTargets ? (
                  <View style={styles.planRow}>
                    <ThemedText type="default">{t('settings.protein')} / {t('settings.carbs')} / {t('settings.fat')}</ThemedText>
                    <ThemedText type="default" numeric>
                      {Math.round(macroTargets.proteinG)} / {Math.round(macroTargets.carbsG)} / {Math.round(macroTargets.fatG)} {t('common.grams')}
                    </ThemedText>
                  </View>
                ) : null}

                {currentWeightKg !== null && goalWeightKg !== null ? (
                  <View style={styles.planRow}>
                    <ThemedText type="default">{t('profile.weightToGoalLabel')}</ThemedText>
                    <ThemedText type="default" numeric>
                      {toDisplay(currentWeightKg).toFixed(1)} → {toDisplay(goalWeightKg).toFixed(1)} {unit}
                    </ThemedText>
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
              </Card>

              <Card padded="large" style={styles.cardGap}>
                <View style={styles.monthHeader}>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {t('profile.myMonthTitle')}
                  </ThemedText>
                  {streak !== null && streak > 0 ? <Badge label={t('progress.streakLabel', { count: streak })} /> : null}
                </View>
                <View style={styles.planRow}>
                  <ThemedText type="default">{t('progress.daysWithRecords')}</ThemedText>
                  <ThemedText type="default" numeric>
                    {t('progress.outOf', { days: monthStats.daysWithRecords, total: MONTH_LOOKBACK_DAYS })}
                  </ThemedText>
                </View>
                {monthStats.averageCalories !== null ? (
                  <View style={styles.planRow}>
                    <ThemedText type="default">{t('progress.averageCaloriesLabel')}</ThemedText>
                    <ThemedText type="default" numeric>
                      {formatNumber(Math.round(monthStats.averageCalories), i18n.language)} {t('common.kcal')}
                    </ThemedText>
                  </View>
                ) : null}
              </Card>

              <Card padded="large" style={styles.cardGap}>
                <ThemedText type="caption" themeColor="textSecondary">
                  {t('fasting.sectionTitle')}
                </ThemedText>
                <View style={styles.planRow}>
                  <ThemedText type="default">{t('fasting.toggleLabel')}</ThemedText>
                  <Toggle value={fastingState.enabled} onValueChange={setFastingEnabled} accessibilityLabel={t('fasting.toggleLabel')} />
                </View>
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
              </Card>

              <Card padded={false}>
                <ListRow title={t('reminders.title')} divider right={<ChevronRight />} style={styles.row} onPress={() => router.push('/reminders')} />
                <ListRow title={t('modals.settings')} right={<ChevronRight />} style={styles.row} onPress={() => router.push('/settings')} />
              </Card>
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
    paddingTop: Spacing.three + TopTabInset,
    paddingBottom: Layout.cardGap,
  },
  content: {
    gap: Layout.cardGap,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  statusText: {
    paddingVertical: Spacing.four,
    textAlign: 'center',
  },
  cardGap: {
    gap: Spacing.three,
  },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  row: {
    paddingHorizontal: Layout.cardPadding,
  },
});

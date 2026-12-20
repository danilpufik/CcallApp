import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ProgressTrack } from '@/components/today/progress-bar';
import { Card, Skeleton } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useIsAdaptiveCheckInDismissed } from '@/features/adaptive/adaptive-dismissed-store';
import { MIN_FOOD_LOG_DAYS, MIN_WEIGHT_ENTRIES } from '@/features/adaptive/adaptive-target';
import { useAdaptiveCheckIn } from '@/features/adaptive/use-adaptive-check-in';
import { getWeekStart } from '@/features/meal-plan/week';
import { useWeeklyReview } from '@/features/weekly-review/use-weekly-review';
import { useTheme } from '@/hooks/use-theme';
import { getLocalDateString } from '@/lib/date';

/** A single, friendlier stand-in for the two bare "insufficient data" texts
 * `WeeklyReviewCard`/`AdaptiveCheckInCard` used to show side by side on a
 * fresh account — both still compute from the same cached queries, no new
 * requests. Shown only while the adaptive check-in itself is `insufficient`;
 * once it has enough data, this card disappears and the real cards (which
 * return `null` for their own `insufficient` state) take over. */
export function InsightsWarmupCard() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { isLoading, isUnavailable, result } = useAdaptiveCheckIn();
  const weeklyReview = useWeeklyReview();
  const weekStart = getWeekStart(getLocalDateString());
  const isDismissed = useIsAdaptiveCheckInDismissed(weekStart);

  if (isLoading || weeklyReview.isLoading) {
    return <Skeleton height={150} />;
  }
  if (isUnavailable || result === null || result.status !== 'insufficient' || isDismissed) {
    return null;
  }

  const weeklyAlsoInsufficient = !weeklyReview.isUnavailable && weeklyReview.result !== null && weeklyReview.result.status === 'insufficient';
  const { missing } = result;
  const hasSpecificMissing = missing.foodLogDays > 0 || missing.weightEntries > 0;
  const foodLogDone = Math.max(0, MIN_FOOD_LOG_DAYS - missing.foodLogDays);
  const weightEntriesDone = Math.max(0, MIN_WEIGHT_ENTRIES - missing.weightEntries);

  return (
    <Card padded="large" style={styles.card}>
      <ThemedText type="label" themeColor="onPrimarySoft" style={styles.eyebrow}>
        {t('progress.warmupTitle').toLocaleUpperCase(i18n.language)}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {weeklyAlsoInsufficient ? t('progress.warmupBoth') : t('progress.warmupAdaptiveOnly')}
      </ThemedText>

      {hasSpecificMissing ? (
        <>
          <View style={styles.metricRow}>
            <View style={styles.metricHeader}>
              <ThemedText type="small">{t('progress.warmupFoodDays')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numeric>
                {foodLogDone} / {MIN_FOOD_LOG_DAYS}
              </ThemedText>
            </View>
            <ProgressTrack
              widthPercent={(foodLogDone / MIN_FOOD_LOG_DAYS) * 100}
              color={theme.primary}
              trackColor={`${theme.primary}33`}
              thickness="thin"
            />
          </View>
          <View style={styles.metricRow}>
            <View style={styles.metricHeader}>
              <ThemedText type="small">{t('progress.warmupWeighIns')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numeric>
                {weightEntriesDone} / {MIN_WEIGHT_ENTRIES}
              </ThemedText>
            </View>
            <ProgressTrack
              widthPercent={(weightEntriesDone / MIN_WEIGHT_ENTRIES) * 100}
              color={theme.primary}
              trackColor={`${theme.primary}33`}
              thickness="thin"
            />
          </View>
        </>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          {t('adaptive.insufficientGeneric')}
        </ThemedText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  eyebrow: {
    letterSpacing: 0.6,
  },
  metricRow: {
    gap: Spacing.one,
  },
  metricHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});

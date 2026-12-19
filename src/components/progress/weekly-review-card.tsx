import { useTranslation } from 'react-i18next';
import { Platform, Share, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, SectionHeader, Skeleton } from '@/components/ui';
import { Layout, Radius, Spacing } from '@/constants/theme';
import { resolveMacroTargets } from '@/features/profile/macro-targets';
import { useProfile } from '@/features/profile/use-profile';
import { useWeeklyReview } from '@/features/weekly-review/use-weekly-review';
import type { WeeklyReviewDayStatus, WeeklyReviewResult } from '@/features/weekly-review/weekly-review';
import { useTheme } from '@/hooks/use-theme';
import { formatChartLabel } from '@/lib/chart-label';
import { formatDisplayDate } from '@/lib/date';
import { formatNumber, formatSignedDecimal } from '@/lib/format-number';
import { kgToLb } from '@/lib/units';

function dotColor(status: WeeklyReviewDayStatus, theme: ReturnType<typeof useTheme>): { backgroundColor: string; borderColor: string } {
  if (status === 'on-target') {
    return { backgroundColor: theme.primary, borderColor: theme.primary };
  }
  if (status === 'off-target') {
    return { backgroundColor: theme.textSecondary, borderColor: theme.textSecondary };
  }
  return { backgroundColor: 'transparent', borderColor: theme.border };
}

export function WeeklyReviewCard() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const profileQuery = useProfile();
  const { isLoading, isUnavailable, result, dayStatuses, rangeStart, rangeEnd } = useWeeklyReview();

  if (isLoading) {
    return <Skeleton height={160} />;
  }
  const profile = profileQuery.data;
  if (isUnavailable || result === null || !profile) {
    return null;
  }

  const isImperial = profile.units_preference === 'imperial';
  const weightUnit = isImperial ? 'lb' : t('common.kg');
  const toDisplayWeight = (kg: number) => (isImperial ? kgToLb(kg) : kg);
  const macroTargets = resolveMacroTargets(profile);
  const calorieTarget = profile.daily_calorie_target;
  const rangeLabel = `${formatChartLabel(rangeStart)}–${formatChartLabel(rangeEnd)}`;
  const daysOnTargetLabel = t('weeklyReview.daysOnTargetLine', { count: result.daysOnTarget });

  function buildShareLines(current: WeeklyReviewResult): string[] {
    const lines = [t('weeklyReview.shareTitle', { range: rangeLabel }), t('weeklyReview.daysOnTargetLine', { count: current.daysOnTarget })];
    if (current.avgKcal !== null && current.avgProteinG !== null) {
      lines.push(
        `${t('weeklyReview.avgCaloriesLabel')}: ${formatNumber(current.avgKcal, i18n.language)} / ${formatNumber(calorieTarget, i18n.language)} ${t('common.kcal')}`,
        `${t('weeklyReview.avgProteinLabel')}: ${formatNumber(current.avgProteinG, i18n.language)} / ${formatNumber(macroTargets.proteinG, i18n.language)} ${t('common.grams')}`
      );
    }
    if (current.weightChangeKg !== null) {
      lines.push(
        t('progress.changeShort', { value: `${formatSignedDecimal(toDisplayWeight(current.weightChangeKg), i18n.language)} ${weightUnit}` })
      );
    }
    if (current.etaDate !== null) {
      lines.push(t('weeklyReview.etaLine', { date: formatDisplayDate(current.etaDate, t) }));
    }
    return lines;
  }

  async function handleShare() {
    if (result === null || result.status !== 'ok') {
      return;
    }
    try {
      await Share.share({ message: buildShareLines(result).join('\n') });
    } catch {
      // Never crash the screen over a share failure — same convention as
      // shopping-list.tsx's own handleShare.
    }
  }

  return (
    <Card padded="large" style={styles.card}>
      <SectionHeader title={t('weeklyReview.title')} caption={rangeLabel} />

      {result.status === 'insufficient' ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('weeklyReview.insufficientLine', { count: Math.max(0, 3 - result.loggedDays) })}
        </ThemedText>
      ) : (
        <>
          <ThemedText type="headline">{daysOnTargetLabel}</ThemedText>

          <View style={styles.dotsRow} accessible accessibilityLabel={daysOnTargetLabel}>
            {dayStatuses.map((status, index) => (
              <View key={index} style={[styles.dot, dotColor(status, theme)]} />
            ))}
          </View>

          {result.avgKcal !== null && result.avgProteinG !== null ? (
            <>
              <View style={styles.row}>
                <ThemedText type="default" style={styles.rowLabel}>
                  {t('weeklyReview.avgCaloriesLabel')}
                </ThemedText>
                <ThemedText type="default" themeColor="textSecondary" numeric>
                  {formatNumber(result.avgKcal, i18n.language)} / {formatNumber(calorieTarget, i18n.language)} {t('common.kcal')}
                </ThemedText>
              </View>
              <View style={styles.row}>
                <ThemedText type="default" style={styles.rowLabel}>
                  {t('weeklyReview.avgProteinLabel')}
                </ThemedText>
                <ThemedText type="default" themeColor="textSecondary" numeric>
                  {formatNumber(result.avgProteinG, i18n.language)} / {formatNumber(macroTargets.proteinG, i18n.language)} {t('common.grams')}
                </ThemedText>
              </View>
            </>
          ) : null}

          {result.weightChangeKg !== null ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('progress.changeShort', { value: `${formatSignedDecimal(toDisplayWeight(result.weightChangeKg), i18n.language)} ${weightUnit}` })}
            </ThemedText>
          ) : null}

          {result.etaDate !== null ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('weeklyReview.etaLine', { date: formatDisplayDate(result.etaDate, t) })}
            </ThemedText>
          ) : null}

          {Platform.OS !== 'web' ? (
            <Button variant="secondary" onPress={handleShare}>
              {t('weeklyReview.shareButton')}
            </Button>
          ) : null}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  // The value side is a short fixed-shape number; the label is the one
  // that can grow at large Dynamic Type sizes — let it wrap/shrink instead
  // of pushing the value out of the card.
  rowLabel: {
    flexShrink: 1,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: Layout.minTouch,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
});

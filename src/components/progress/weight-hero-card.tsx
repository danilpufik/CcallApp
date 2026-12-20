import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui';
import { interFont, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDecimal } from '@/lib/format-number';

import { ProgressTrack } from '../today/progress-bar';

type WeightHeroCardProps = {
  /** Already converted to the display unit (kg or lb) — this component
   * never converts units itself. `null` when there's no weight yet. */
  displayWeight: number | null;
  unit: string;
  language: string;
  goalState: 'none' | 'reached' | 'remaining';
  /** Display-unit goal weight — only read when `goalState !== 'none'`. */
  goalDisplay: number | null;
  /** Display-unit |current - goal| — only read when `goalState === 'remaining'`. */
  remainingDisplay: number | null;
  /** Already-formatted "−3,6 kg" change label over the selected period —
   * `null` hides the chip entirely (fewer than 2 points in range). */
  changeLabel?: string | null;
  /** Raw signed change (display unit) — only read to pick the chip's tone;
   * a decrease never reads as a loss/failure elsewhere in this app, so the
   * chip itself stays a calm, non-alarming color either way (never red/green). */
  changeValue?: number | null;
  /** Display-unit starting weight (`profile.weight_kg`, fixed since
   * onboarding) — only read to build the progress bar's accessibility
   * description; the bar's own fill comes from `progressFraction`. */
  startDisplay?: number | null;
  /** 0..1, from `getGoalFraction` — drives the "progress toward goal" bar.
   * Only read when `goalState !== 'none'`. */
  progressFraction?: number;
  /** Already-formatted "33,6 · Ожиріння" (or bare "33,6" under 18) BMI chip
   * text — `null`/omitted hides the chip entirely. */
  bmiLabel?: string | null;
};

export function WeightHeroCard({
  displayWeight,
  unit,
  language,
  goalState,
  goalDisplay,
  remainingDisplay,
  changeLabel = null,
  changeValue = null,
  startDisplay = null,
  progressFraction = 0,
  bmiLabel = null,
}: WeightHeroCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isDecrease = changeValue !== null && changeValue < 0;
  // A progress bar on its own says nothing to a screen reader — spell out
  // the span it represents (start → goal) alongside the numeric 0-100 value.
  const progressAccessibilityLabel = [
    startDisplay !== null ? `${formatDecimal(startDisplay, language)} ${unit}` : null,
    goalDisplay !== null ? `${formatDecimal(goalDisplay, language)} ${unit}` : null,
  ]
    .filter((part): part is string => part !== null)
    .join(' \u2192 ');

  return (
    <View style={styles.wrap}>
      <ThemedText type="caption" themeColor="textSecondary">
        {t('progress.currentWeight')}
      </ThemedText>
      <View style={styles.baselineRow}>
        <View style={styles.weightWrap}>
          {displayWeight !== null ? (
            <AnimatedNumber type="display" value={displayWeight} format={(n) => formatDecimal(n, language)} />
          ) : (
            <ThemedText type="display" numeric>
              —
            </ThemedText>
          )}
          <ThemedText type="default" themeColor="textSecondary">
            {unit}
          </ThemedText>
        </View>
        {changeLabel ? (
          <View style={[styles.changeChip, { backgroundColor: isDecrease ? theme.fatSoft : theme.muted }]}>
            <ThemedText type="caption" numeric style={{ color: isDecrease ? theme.onFatSoft : theme.textSecondary }}>
              {changeLabel}
            </ThemedText>
          </View>
        ) : null}
      </View>

      {goalState !== 'none' ? (
        <View style={styles.goalSection}>
          <View style={styles.goalRow}>
            <ThemedText type="caption" themeColor="textSecondary">
              {`${t('progress.goal')} ${goalDisplay !== null ? formatDecimal(goalDisplay, language) : '—'} ${unit}`}
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {goalState === 'reached' ? (
                t('progress.goalReached')
              ) : (
                <>
                  {`${t('progress.remaining')} `}
                  <ThemedText type="caption" numeric style={styles.remainingValue}>
                    {remainingDisplay !== null ? `${formatDecimal(remainingDisplay, language)} ${unit}` : '—'}
                  </ThemedText>
                </>
              )}
            </ThemedText>
          </View>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={progressAccessibilityLabel || undefined}
            accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.max(0, Math.min(1, progressFraction)) * 100) }}>
            <ProgressTrack widthPercent={Math.max(0, Math.min(1, progressFraction)) * 100} color={theme.primary} trackColor={`${theme.primary}33`} />
          </View>
        </View>
      ) : null}

      {bmiLabel ? (
        <View style={[styles.bmiChip, { backgroundColor: theme.primarySoft }]} accessible accessibilityHint={t('bmi.note')}>
          <ThemedText type="caption" style={{ color: theme.onPrimarySoft }}>
            {bmiLabel}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.three,
  },
  baselineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weightWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  changeChip: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  goalSection: {
    gap: Spacing.two,
  },
  goalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  remainingValue: {
    ...interFont(600),
  },
  bmiChip: {
    alignSelf: 'flex-start',
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
});

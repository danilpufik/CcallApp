import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber, StatRow } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDecimal } from '@/lib/format-number';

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
}: WeightHeroCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isDecrease = changeValue !== null && changeValue < 0;

  const statItems = [
    { key: 'goal', label: t('progress.goal'), value: goalDisplay !== null ? `${formatDecimal(goalDisplay, language)} ${unit}` : '—' },
    {
      key: 'remaining',
      label: t('progress.remaining'),
      value: goalState === 'reached' ? t('progress.goalReached') : remainingDisplay !== null ? `${formatDecimal(remainingDisplay, language)} ${unit}` : '—',
    },
  ];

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

      {goalState !== 'none' ? <StatRow items={statItems} /> : null}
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
});

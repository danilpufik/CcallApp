import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber, Card } from '@/components/ui';
import { Spacing } from '@/constants/theme';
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
};

export function WeightHeroCard({ displayWeight, unit, language, goalState, goalDisplay, remainingDisplay }: WeightHeroCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Card padded="large" style={styles.card}>
      <ThemedText type="caption" themeColor="textSecondary">
        {t('progress.currentWeight')}
      </ThemedText>
      <View style={styles.baselineRow}>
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

      {goalState !== 'none' ? (
        <>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <View style={styles.columnsRow}>
            <View style={styles.column}>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('progress.goal')}
              </ThemedText>
              <ThemedText type="headline" numeric>
                {goalDisplay !== null ? `${formatDecimal(goalDisplay, language)} ${unit}` : '—'}
              </ThemedText>
            </View>
            <View style={styles.column}>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('progress.remaining')}
              </ThemedText>
              {goalState === 'reached' ? (
                <ThemedText type="headline">{t('progress.goalReached')}</ThemedText>
              ) : (
                <ThemedText type="headline" numeric>
                  {remainingDisplay !== null ? `${formatDecimal(remainingDisplay, language)} ${unit}` : '—'}
                </ThemedText>
              )}
            </View>
          </View>
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  baselineRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  divider: {
    height: 1,
  },
  columnsRow: {
    flexDirection: 'row',
    gap: Spacing.four,
  },
  column: {
    flex: 1,
    gap: Spacing.half,
  },
});

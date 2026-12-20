import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber, MacroChip } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CalorieMathResult } from '@/lib/calorieMath';
import { formatDecimal, formatNumber } from '@/lib/format-number';

type PlanSummaryProps = {
  result: CalorieMathResult;
  language: string;
};

/** The calorie/macro preview shown at the end of both the onboarding plan
 * step and the settings plan form — same data (`calculateCalorieTargets`'s
 * output), same layout, so the two places can never drift apart visually. */
export function PlanSummary({ result, language }: PlanSummaryProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  const macros = [
    { key: 'protein' as const, labelKey: 'settings.protein', value: result.dailyProteinG },
    { key: 'carbs' as const, labelKey: 'settings.carbs', value: result.dailyCarbsG },
    { key: 'fat' as const, labelKey: 'settings.fat', value: result.dailyFatG },
  ];

  return (
    <>
      <View style={styles.block}>
        <ThemedText type="caption" themeColor="textSecondary">
          {t('settings.dailyCalorieTarget')}
        </ThemedText>
        <View style={styles.baselineRow}>
          <AnimatedNumber type="display" value={result.dailyCalorieTarget} format={(n) => formatNumber(n, language)} />
          <ThemedText type="small" themeColor="textSecondary">
            {t('common.kcal')}
          </ThemedText>
        </View>

        <View style={styles.macroRow}>
          {macros.map((macro) => (
            <MacroChip key={macro.key} variant={macro.key} label={`${t(macro.labelKey)} ${Math.round(macro.value)} ${t('common.grams')}`} />
          ))}
        </View>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <View style={styles.paceRow}>
          <ThemedText type="caption" themeColor="textSecondary">
            {t('settings.expectedPace')}
          </ThemedText>
          <ThemedText type="smallBold" numeric>
            {formatDecimal(result.paceKgPerWeek, language, 2)} {t('settings.kgPerWeek')}
          </ThemedText>
        </View>
      </View>

      {result.warnings.length > 0 ? (
        <View style={[styles.block, styles.warningBlock, { backgroundColor: theme.muted }]}>
          <ThemedText type="smallBold">{t('settings.attentionTitle')}</ThemedText>
          {result.warnings.map((warning) => (
            <ThemedText key={warning.key} type="small">
              {t(warning.key, warning.params)}
            </ThemedText>
          ))}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.three,
  },
  warningBlock: {
    borderRadius: Radius.lg,
    padding: Spacing.three,
  },
  baselineRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  macroRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  divider: {
    height: 1,
  },
  paceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});

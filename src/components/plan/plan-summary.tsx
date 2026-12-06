import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber, Card } from '@/components/ui';
import { Layout, Radius, Spacing } from '@/constants/theme';
import type { CalorieMathResult } from '@/lib/calorieMath';
import { formatDecimal, formatNumber } from '@/lib/format-number';
import { useTheme } from '@/hooks/use-theme';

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
      <Card padded="large" style={styles.card}>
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
            <View key={macro.key} style={styles.macroCol}>
              <View style={styles.macroLabelRow}>
                <View style={[styles.dot, { backgroundColor: theme[macro.key] }]} />
                <ThemedText type="caption" themeColor="textSecondary">
                  {t(macro.labelKey)}
                </ThemedText>
              </View>
              <ThemedText type="headline" numeric>
                {macro.value} {t('common.grams')}
              </ThemedText>
            </View>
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
      </Card>

      {result.warnings.length > 0 ? (
        <Card padded="large" style={[styles.card, { backgroundColor: theme.muted }]}>
          <ThemedText type="smallBold">{t('settings.attentionTitle')}</ThemedText>
          {result.warnings.map((warning) => (
            <ThemedText key={warning.key} type="small">
              {t(warning.key, warning.params)}
            </ThemedText>
          ))}
        </Card>
      ) : null}
    </>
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
  macroRow: {
    flexDirection: 'row',
    gap: Layout.cardGap,
  },
  macroCol: {
    flex: 1,
    gap: Spacing.one,
  },
  macroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: Radius.pill,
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

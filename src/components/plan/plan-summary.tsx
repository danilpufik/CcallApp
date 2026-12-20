import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { macroKcalShares } from '@/features/plan/macro-shares';
import { useTheme } from '@/hooks/use-theme';
import type { CalorieMathResult } from '@/lib/calorieMath';
import { formatDecimal, formatNumber, formatSignedDecimal } from '@/lib/format-number';

type PlanSummaryProps = {
  result: CalorieMathResult;
  language: string;
};

function PlanDetailRow({ label, value, divider }: { label: string; value: string; divider: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.detailRow, divider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }]}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" numeric>
        {value}
      </ThemedText>
    </View>
  );
}

/** The calorie/macro preview shown at the end of both the onboarding plan
 * step and the settings plan form — same data (`calculateCalorieTargets`'s
 * output), same layout, so the two places can never drift apart visually. */
export function PlanSummary({ result, language }: PlanSummaryProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  const shares = macroKcalShares(result.dailyProteinG, result.dailyCarbsG, result.dailyFatG);
  const macros = [
    { key: 'protein' as const, labelKey: 'settings.protein', value: result.dailyProteinG, share: shares.protein, color: theme.protein },
    { key: 'carbs' as const, labelKey: 'settings.carbs', value: result.dailyCarbsG, share: shares.carbs, color: theme.carbs },
    { key: 'fat' as const, labelKey: 'settings.fat', value: result.dailyFatG, share: shares.fat, color: theme.fat },
  ];

  // Already reflects any safety-floor adjustment (`dailyCalorieTarget` is
  // the post-floor value) — no separate note needed for that case.
  const diff = result.dailyCalorieTarget - result.tdee;
  const showDiffRow = Math.abs(diff) >= 1;
  const diffLabel = diff < 0 ? t('settings.planDeficitLabel') : t('settings.planSurplusLabel');
  const diffValue = `${formatSignedDecimal(diff, language, 0)} ${t('common.kcal')}`;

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

        <View style={styles.macroBarRow}>
          {macros.map((macro) => (
            <View key={macro.key} style={[styles.macroBarSegment, { flex: macro.share, backgroundColor: macro.color }]} />
          ))}
        </View>

        <View style={styles.macroColumnsRow}>
          {macros.map((macro) => (
            <View key={macro.key} style={styles.macroColumn}>
              <View style={styles.macroHeaderRow}>
                <View style={[styles.macroDot, { backgroundColor: macro.color }]} />
                <ThemedText type="caption" themeColor="textSecondary">
                  {t(macro.labelKey)}
                </ThemedText>
              </View>
              <ThemedText type="smallBold" numeric style={styles.macroGrams}>
                {Math.round(macro.value)} {t('common.grams')}
              </ThemedText>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.detailsBlock}>
        <PlanDetailRow label={t('settings.planTdeeLabel')} value={`${formatNumber(result.tdee, language)} ${t('common.kcal')}`} divider />
        {showDiffRow ? <PlanDetailRow label={diffLabel} value={diffValue} divider /> : null}
        <PlanDetailRow
          label={t('settings.expectedPace')}
          value={`${formatDecimal(result.paceKgPerWeek, language, 2)} ${t('settings.kgPerWeek')}`}
          divider={false}
        />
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

      <ThemedText type="caption" themeColor="textSecondary">
        {t('settings.planEstimateNote')}
      </ThemedText>
    </>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.three,
  },
  detailsBlock: {
    gap: 0,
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
  macroBarRow: {
    flexDirection: 'row',
    height: 12,
    gap: 3,
  },
  macroBarSegment: {
    height: 12,
    borderRadius: Radius.pill,
  },
  macroColumnsRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  macroColumn: {
    flex: 1,
    gap: Spacing.one,
  },
  macroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  macroDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  macroGrams: {
    fontSize: 18,
    letterSpacing: -0.2,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.two,
  },
});

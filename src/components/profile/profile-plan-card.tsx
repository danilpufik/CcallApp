import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/ui';
import { Layout, Radius, Spacing, interFont } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatCompactDecimal, formatNumber } from '@/lib/format-number';

import { ThemedText } from '../themed-text';
import { ThemedView } from '../themed-view';
import { ProgressTrack } from '../today/progress-bar';

type MacroColumnProps = {
  label: string;
  grams: number;
  color: string;
  trackColor: string;
  language: string;
};

function MacroColumn({ label, grams, color, trackColor, language }: MacroColumnProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.macroColumn}>
      <View style={styles.macroHeaderRow}>
        <ThemedText type="caption" themeColor="textSecondary">
          {label}
        </ThemedText>
        <ThemedText type="smallBold" numeric>
          {`${formatNumber(Math.round(grams), language)} ${t('common.grams')}`}
        </ThemedText>
      </View>
      <ProgressTrack widthPercent={100} color={color} thickness="thin" trackColor={trackColor} />
    </View>
  );
}

type ProfilePlanCardProps = {
  calorieTarget: number;
  currentWeightDisplay: number | null;
  goalWeightDisplay: number | null;
  unit: string;
  showProgress: boolean;
  progressFraction: number;
  macros: { proteinG: number; carbsG: number; fatG: number };
  adaptiveMessage: string | null;
  language: string;
};

export function ProfilePlanCard({
  calorieTarget,
  currentWeightDisplay,
  goalWeightDisplay,
  unit,
  showProgress,
  progressFraction,
  macros,
  adaptiveMessage,
  language,
}: ProfilePlanCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  const weightToGoalText =
    currentWeightDisplay !== null && goalWeightDisplay !== null
      ? `${formatCompactDecimal(currentWeightDisplay, language)} \u2192 ${formatCompactDecimal(goalWeightDisplay, language)}`
      : '\u2014';

  return (
    <ThemedView type="backgroundElement" style={[styles.card, { borderColor: theme.border }]}>
      <SectionHeader title={t('profile.myPlanTitle')} variant="eyebrow" />

      <View style={styles.headerRow}>
        <View style={styles.headerBlock}>
          <ThemedText type="caption" themeColor="textSecondary">
            {t('profile.calorieTargetLabel')}
          </ThemedText>
          <View style={styles.bigNumberRow}>
            <ThemedText type="default" numeric style={styles.bigNumber}>
              {formatNumber(calorieTarget, language)}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('common.kcal')}
            </ThemedText>
          </View>
        </View>
        <View style={[styles.headerBlock, styles.headerBlockRight]}>
          <ThemedText type="caption" themeColor="textSecondary">
            {t('profile.weightToGoalLabel')}
          </ThemedText>
          <View style={styles.bigNumberRow}>
            <ThemedText type="default" numeric style={styles.bigNumber}>
              {weightToGoalText}
            </ThemedText>
            {currentWeightDisplay !== null && goalWeightDisplay !== null ? (
              <ThemedText type="small" themeColor="textSecondary">
                {unit}
              </ThemedText>
            ) : null}
          </View>
        </View>
      </View>

      {showProgress ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.max(0, Math.min(1, progressFraction)) * 100) }}>
          <ProgressTrack widthPercent={Math.max(0, Math.min(1, progressFraction)) * 100} color={theme.primary} trackColor={`${theme.primary}33`} />
        </View>
      ) : null}

      <View style={styles.macroRow}>
        <MacroColumn label={t('settings.protein')} grams={macros.proteinG} color={theme.protein} trackColor={`${theme.protein}33`} language={language} />
        <MacroColumn label={t('settings.carbs')} grams={macros.carbsG} color={theme.carbs} trackColor={`${theme.carbs}33`} language={language} />
        <MacroColumn label={t('settings.fat')} grams={macros.fatG} color={theme.fat} trackColor={`${theme.fat}33`} language={language} />
      </View>

      {adaptiveMessage ? (
        <ThemedText type="caption" themeColor="textSecondary">
          {adaptiveMessage}
        </ThemedText>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radius.xl,
    padding: Layout.cardPadding,
    gap: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  headerBlock: {
    flex: 1,
    gap: Spacing.half,
  },
  headerBlockRight: {
    alignItems: 'flex-end',
  },
  bigNumberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.one,
  },
  bigNumber: {
    fontSize: 24,
    lineHeight: 30,
    ...interFont(600),
  },
  macroRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  macroColumn: {
    flex: 1,
    gap: Spacing.one,
  },
  macroHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});

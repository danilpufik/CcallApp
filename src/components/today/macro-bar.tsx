import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { interFont, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber } from '@/lib/format-number';

import { ProgressTrack } from './progress-bar';
import { computeProgressRatio } from './progress-ratio';

type MacroBarVariant = 'protein' | 'carbs' | 'fat';

type MacroBarProps = {
  variant: MacroBarVariant;
  label: string;
  consumed: number;
  target: number;
};

/** A compact macro column — color dot + name, an 8px bar (track = the
 * macro's own soft token, so it reads as "this macro's lane" even at 0%),
 * and a "89 / 162 г" value line. Replaces the old empty-feeling `MacroRing`
 * circles on "Сьогодні". */
export function MacroBar({ variant, label, consumed, target }: MacroBarProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { widthPercent } = computeProgressRatio(consumed, target);
  const unit = t('common.grams');
  const boldValue = formatNumber(Math.round(consumed), i18n.language);
  const rest = target > 0 ? ` / ${formatNumber(Math.round(target), i18n.language)} ${unit}` : ` ${unit}`;

  return (
    <View style={styles.col}>
      <View style={styles.labelRow}>
        <View style={[styles.dot, { backgroundColor: theme[variant] }]} />
        <ThemedText type="caption" style={styles.label}>
          {label}
        </ThemedText>
      </View>
      <ProgressTrack widthPercent={widthPercent} color={theme[variant]} trackColor={theme[`${variant}Soft`]} />
      <ThemedText type="caption" themeColor="textSecondary" numeric style={styles.value}>
        <ThemedText type="caption" numeric style={styles.valueBold}>
          {boldValue}
        </ThemedText>
        {rest}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  col: {
    flex: 1,
    gap: Spacing.one,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    flexShrink: 1,
  },
  value: {
    flexShrink: 1,
  },
  valueBold: {
    ...interFont(600),
  },
});

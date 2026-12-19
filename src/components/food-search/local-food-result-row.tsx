import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MacroChip, PressableScale } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { localFoodDisplayName } from '@/features/local-foods/local-food-search';
import type { LocalFood } from '@/features/local-foods/ukrainian-foods';
import { useTheme } from '@/hooks/use-theme';
import { formatDecimal } from '@/lib/format-number';

type LocalFoodResultRowProps = {
  food: LocalFood;
  onPress: (food: LocalFood) => void;
  divider?: boolean;
};

function buildSubtitleText(food: LocalFood, t: (key: string) => string, language: string): string {
  const macroParts = [
    `${t('today.proteinShort')} ${formatDecimal(food.proteinPer100g, language, 1)}`,
    `${t('today.fatShort')} ${formatDecimal(food.fatPer100g, language, 1)}`,
    `${t('today.carbsShort')} ${formatDecimal(food.carbsPer100g, language, 1)}`,
  ];
  return `${macroParts.join(' · ')} · ${t('localFoods.approximateLabel')}`;
}

/** A built-in (offline) Ukrainian dish/staple result — visually mirrors
 * `ProductResultRow` (same two-line title/subtitle + right-aligned
 * calories layout), but as its own component rather than overloading
 * `ProductResultRow`'s `OffProduct`-specific shape (no barcode, no "save to
 * My foods" star — saving an approximate built-in dish isn't offered). */
export function LocalFoodResultRow({ food, onPress, divider = false }: LocalFoodResultRowProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const name = localFoodDisplayName(food, i18n.language);
  const caloriesRounded = Math.round(food.caloriesPer100g);
  const accessibilityLabel = `${name}, ${buildSubtitleText(food, t, i18n.language)}`;

  return (
    <PressableScale
      onPress={() => onPress(food)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.row,
        divider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
        pressed && styles.pressed,
      ]}>
      <View style={styles.texts}>
        <ThemedText type="default" numberOfLines={1}>
          {name}
        </ThemedText>
        <View style={styles.chipRow}>
          <MacroChip variant="protein" label={`${t('today.proteinShort')} ${formatDecimal(food.proteinPer100g, i18n.language, 1)}`} />
          <MacroChip variant="carbs" label={`${t('today.carbsShort')} ${formatDecimal(food.carbsPer100g, i18n.language, 1)}`} />
          <MacroChip variant="fat" label={`${t('today.fatShort')} ${formatDecimal(food.fatPer100g, i18n.language, 1)}`} />
          <ThemedText type="caption" themeColor="textSecondary">
            {t('localFoods.approximateLabel')}
          </ThemedText>
        </View>
      </View>
      <ThemedText type="default" themeColor="textSecondary" numeric>
        {t('foodSearch.caloriesPer100g', { value: caloriesRounded })}
      </ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: Layout.minTouch + Spacing.one,
    paddingVertical: Spacing.two,
  },
  texts: {
    flex: 1,
    gap: Spacing.half,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
});

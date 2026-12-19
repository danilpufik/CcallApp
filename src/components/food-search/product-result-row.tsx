import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ListRow } from '@/components/ui';
import { Layout } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDecimal } from '@/lib/format-number';
import type { OffProduct } from '@/lib/open-food-facts';

type ProductResultRowProps = {
  product: OffProduct;
  onPress: (product: OffProduct) => void;
  /** Whether this exact product (by barcode, or name+per-100g values) is
   * already in "My foods" — `null` when it can't be saved at all (an OFF
   * product with an incomplete per-100g breakdown), which hides the star. */
  isSaved: boolean | null;
  onToggleSave: () => void;
  divider?: boolean;
};

// Brand alone doesn't tell "Milk" from "Milk" from "Milk" when several
// near-identical results share it (or have none) — per-100g macros do.
function buildSubtitle(product: OffProduct, t: (key: string) => string, language: string): string | undefined {
  const parts: string[] = [];
  if (product.brand) {
    parts.push(product.brand);
  }
  const macroParts: string[] = [];
  if (product.proteinPer100g !== null) {
    macroParts.push(`${t('today.proteinShort')} ${formatDecimal(product.proteinPer100g, language, 1)}`);
  }
  if (product.carbsPer100g !== null) {
    macroParts.push(`${t('today.carbsShort')} ${formatDecimal(product.carbsPer100g, language, 1)}`);
  }
  if (product.fatPer100g !== null) {
    macroParts.push(`${t('today.fatShort')} ${formatDecimal(product.fatPer100g, language, 1)}`);
  }
  if (macroParts.length > 0) {
    parts.push(macroParts.join(' · '));
  }
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

// A one-sentence version of the same facts, for screen readers — spelled
// out (protein/carbs/fat, not the Б/В/Ж shorthand the visible subtitle
// uses) since that shorthand doesn't read as words.
function buildAccessibilityLabel(product: OffProduct, t: (key: string, options?: Record<string, unknown>) => string, language: string): string {
  const parts = [product.name];
  if (product.brand) {
    parts.push(product.brand);
  }
  if (product.caloriesPer100g !== null) {
    parts.push(t('foodSearch.caloriesPer100g', { value: Math.round(product.caloriesPer100g) }));
  }
  if (product.proteinPer100g !== null) {
    parts.push(`${t('settings.protein')} ${formatDecimal(product.proteinPer100g, language, 1)} ${t('common.grams')}`);
  }
  if (product.carbsPer100g !== null) {
    parts.push(`${t('settings.carbs')} ${formatDecimal(product.carbsPer100g, language, 1)} ${t('common.grams')}`);
  }
  if (product.fatPer100g !== null) {
    parts.push(`${t('settings.fat')} ${formatDecimal(product.fatPer100g, language, 1)} ${t('common.grams')}`);
  }
  return parts.join(', ');
}

export function ProductResultRow({ product, onPress, isSaved, onToggleSave, divider = false }: ProductResultRowProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();

  return (
    <ListRow
      title={product.name}
      subtitle={buildSubtitle(product, t, i18n.language)}
      accessibilityLabel={buildAccessibilityLabel(product, t, i18n.language)}
      onPress={() => onPress(product)}
      divider={divider}
      style={styles.row}
      right={
        <ThemedText type="default" themeColor="textSecondary" numeric>
          {product.caloriesPer100g !== null ? t('foodSearch.caloriesPer100g', { value: Math.round(product.caloriesPer100g) }) : '—'}
        </ThemedText>
      }
      action={
        isSaved !== null ? (
          <Pressable
            onPress={onToggleSave}
            hitSlop={Math.ceil((Layout.minTouch - 18) / 2)}
            accessibilityRole="button"
            accessibilityLabel={isSaved ? t('savedFoods.removeFromMyFoods') : t('savedFoods.addToMyFoods')}>
            <SymbolView
              name={{
                ios: isSaved ? 'star.fill' : 'star',
                android: isSaved ? 'star' : 'star_border',
                web: isSaved ? 'star' : 'star_border',
              }}
              size={18}
              tintColor={isSaved ? theme.primary : theme.textSecondary}
            />
          </Pressable>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Layout.cardPadding,
  },
});

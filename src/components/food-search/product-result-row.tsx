import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ListRow } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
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

export function ProductResultRow({ product, onPress, isSaved, onToggleSave, divider = false }: ProductResultRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <ListRow
      title={product.name}
      subtitle={product.brand ?? undefined}
      onPress={() => onPress(product)}
      divider={divider}
      style={styles.row}
      right={
        <View style={styles.rightRow}>
          <ThemedText type="default" themeColor="textSecondary" numeric>
            {product.caloriesPer100g !== null ? t('foodSearch.caloriesPer100g', { value: Math.round(product.caloriesPer100g) }) : '—'}
          </ThemedText>
          {isSaved !== null ? (
            <Pressable
              onPress={onToggleSave}
              hitSlop={10}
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
          ) : null}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Layout.cardPadding,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});

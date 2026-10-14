import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { OffProduct } from '@/lib/open-food-facts';

type ProductResultRowProps = {
  product: OffProduct;
  onPress: (product: OffProduct) => void;
};

export function ProductResultRow({ product, onPress }: ProductResultRowProps) {
  const { t } = useTranslation();

  return (
    <Pressable onPress={() => onPress(product)} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type="backgroundElement" style={styles.row}>
        <View style={styles.info}>
          <ThemedText type="smallBold">{product.name}</ThemedText>
          {product.brand ? (
            <ThemedText type="small" themeColor="textSecondary">
              {product.brand}
            </ThemedText>
          ) : null}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {product.caloriesPer100g !== null
            ? t('foodSearch.caloriesPer100g', { value: Math.round(product.caloriesPer100g) })
            : '—'}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    gap: Spacing.two,
  },
  info: {
    flex: 1,
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
});

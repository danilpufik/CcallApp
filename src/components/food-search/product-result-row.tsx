import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { ListRow } from '@/components/ui';
import { Layout } from '@/constants/theme';
import type { OffProduct } from '@/lib/open-food-facts';

type ProductResultRowProps = {
  product: OffProduct;
  onPress: (product: OffProduct) => void;
  divider?: boolean;
};

export function ProductResultRow({ product, onPress, divider = false }: ProductResultRowProps) {
  const { t } = useTranslation();

  return (
    <ListRow
      title={product.name}
      subtitle={product.brand ?? undefined}
      value={product.caloriesPer100g !== null ? t('foodSearch.caloriesPer100g', { value: Math.round(product.caloriesPer100g) }) : '—'}
      onPress={() => onPress(product)}
      divider={divider}
      style={styles.row}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Layout.cardPadding,
  },
});

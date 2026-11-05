import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { ListRow } from '@/components/ui';
import { ThemedText } from '@/components/themed-text';
import { Layout } from '@/constants/theme';
import type { FoodLog } from '@/features/food-log/use-today-food-logs';

type RecentFoodRowProps = {
  entry: FoodLog;
  onPress: (entry: FoodLog) => void;
  divider?: boolean;
};

export function RecentFoodRow({ entry, onPress, divider = false }: RecentFoodRowProps) {
  const { t } = useTranslation();

  return (
    <ListRow
      title={entry.name}
      subtitle={`${t('today.proteinShort')} ${entry.protein_g} · ${t('today.carbsShort')} ${entry.carbs_g} · ${t('today.fatShort')} ${entry.fat_g} ${t('common.grams')}`}
      onPress={() => onPress(entry)}
      divider={divider}
      style={styles.row}
      right={
        <ThemedText type="default" themeColor="textSecondary" numeric>
          {entry.calories} {t('common.kcal')}
        </ThemedText>
      }
    />
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Layout.cardPadding,
  },
});

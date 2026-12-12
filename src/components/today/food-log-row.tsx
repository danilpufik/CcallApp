import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { ListRow } from '@/components/ui';
import { ThemedText } from '@/components/themed-text';
import { interFont, Layout } from '@/constants/theme';
import { useIsFoodLogSyncing } from '@/features/food-log/food-log-mutations';
import type { FoodLog } from '@/features/food-log/use-today-food-logs';

type FoodLogRowProps = {
  entry: FoodLog;
  divider?: boolean;
};

export function FoodLogRow({ entry, divider = false }: FoodLogRowProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const isSyncing = useIsFoodLogSyncing(entry.id);

  function handlePress() {
    router.push({
      pathname: '/add-food-log',
      params: {
        id: entry.id,
        date: entry.date,
        name: entry.name,
        mealType: entry.meal_type,
        calories: String(entry.calories),
        protein: String(entry.protein_g),
        carbs: String(entry.carbs_g),
        fat: String(entry.fat_g),
      },
    });
  }

  const macros = `${t('today.proteinShort')} ${entry.protein_g} · ${t('today.carbsShort')} ${entry.carbs_g} · ${t('today.fatShort')} ${entry.fat_g} ${t('common.grams')}`;

  return (
    <ListRow
      title={entry.name}
      subtitle={isSyncing ? `${macros} · ${t('sync.notSynced')}` : macros}
      onPress={handlePress}
      divider={divider}
      style={styles.row}
      right={
        <ThemedText type="default" style={styles.calories} numeric>
          {entry.calories}
        </ThemedText>
      }
    />
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Layout.cardPadding,
  },
  calories: {
    ...interFont(600),
  },
});

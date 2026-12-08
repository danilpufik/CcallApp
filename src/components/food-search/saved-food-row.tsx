import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { ListRow, useConfirmDialog } from '@/components/ui';
import { Layout } from '@/constants/theme';
import type { SavedFood } from '@/features/saved-foods/use-saved-foods';
import { useTheme } from '@/hooks/use-theme';

type SavedFoodRowProps = {
  food: SavedFood;
  onPress: (food: SavedFood) => void;
  onEdit: (food: SavedFood) => void;
  onRemove: (food: SavedFood) => void;
  divider?: boolean;
};

export function SavedFoodRow({ food, onPress, onEdit, onRemove, divider = false }: SavedFoodRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { confirm } = useConfirmDialog();

  function pressRemove() {
    confirm({
      title: t('confirm.deleteTitle', { name: food.name }),
      message: t('confirm.deleteMessage'),
      confirmLabel: t('common.delete'),
      onConfirm: () => onRemove(food),
    });
  }

  const subtitle = [food.brand, t('foodSearch.caloriesPer100g', { value: Math.round(food.calories_per_100g) })]
    .filter(Boolean)
    .join(' · ');

  return (
    <ListRow
      title={food.name}
      subtitle={subtitle}
      onPress={() => onPress(food)}
      divider={divider}
      style={styles.row}
      action={
        food.is_custom ? (
          <Pressable
            onPress={() => onEdit(food)}
            hitSlop={13}
            accessibilityRole="button"
            accessibilityLabel={t('savedFoods.editAction')}
            style={({ pressed }) => pressed && styles.pressed}>
            <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={18} tintColor={theme.textSecondary} />
          </Pressable>
        ) : (
          <Pressable
            onPress={pressRemove}
            hitSlop={13}
            accessibilityRole="button"
            accessibilityLabel={t('savedFoods.removeFromMyFoods')}
            style={({ pressed }) => pressed && styles.pressed}>
            <SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} size={18} tintColor={theme.textSecondary} />
          </Pressable>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Layout.cardPadding,
  },
  pressed: {
    opacity: 0.7,
  },
});

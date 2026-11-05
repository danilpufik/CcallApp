import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { ListRow } from '@/components/ui';
import { ThemedText } from '@/components/themed-text';
import { Layout } from '@/constants/theme';
import type { SavedFood } from '@/features/saved-foods/use-saved-foods';
import { useConfirmAction } from '@/hooks/use-confirm-action';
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
  const { armed, press: pressRemove } = useConfirmAction(() => onRemove(food));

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
      right={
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
          // Alert.alert is a no-op on web (see use-confirm-action.ts), so
          // removal is confirmed with a timed two-step tap instead: the
          // first tap arms it (icon + label switch to "confirm"), the
          // second tap within the timeout actually removes it.
          <Pressable
            onPress={pressRemove}
            hitSlop={13}
            accessibilityRole="button"
            accessibilityLabel={armed ? t('settings.confirm') : t('savedFoods.removeFromMyFoods')}
            style={({ pressed }) => pressed && styles.pressed}>
            {armed ? (
              <ThemedText type="small" themeColor="danger">
                {t('settings.confirm')}
              </ThemedText>
            ) : (
              <SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} size={18} tintColor={theme.textSecondary} />
            )}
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

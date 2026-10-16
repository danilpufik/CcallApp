import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { SavedFood } from '@/features/saved-foods/use-saved-foods';
import { useConfirmAction } from '@/hooks/use-confirm-action';
import { useTheme } from '@/hooks/use-theme';

type SavedFoodRowProps = {
  food: SavedFood;
  onPress: (food: SavedFood) => void;
  onEdit: (food: SavedFood) => void;
  onRemove: (food: SavedFood) => void;
};

export function SavedFoodRow({ food, onPress, onEdit, onRemove }: SavedFoodRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { armed, press: pressRemove } = useConfirmAction(() => onRemove(food));

  return (
    <Pressable onPress={() => onPress(food)} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type="backgroundElement" style={styles.row}>
        <View style={styles.info}>
          <ThemedText type="smallBold">{food.name}</ThemedText>
          {food.brand ? (
            <ThemedText type="small" themeColor="textSecondary">
              {food.brand}
            </ThemedText>
          ) : null}
          <ThemedText type="small" themeColor="textSecondary">
            {t('foodSearch.caloriesPer100g', { value: Math.round(food.calories_per_100g) })}
          </ThemedText>
        </View>
        {food.is_custom ? (
          <Pressable
            onPress={() => onEdit(food)}
            hitSlop={8}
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
            hitSlop={8}
            accessibilityLabel={armed ? t('settings.confirm') : t('savedFoods.removeFromMyFoods')}
            style={({ pressed }) => pressed && styles.pressed}>
            {armed ? (
              <ThemedText type="small" style={styles.confirmText}>
                {t('settings.confirm')}
              </ThemedText>
            ) : (
              <SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} size={18} tintColor={theme.textSecondary} />
            )}
          </Pressable>
        )}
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
  confirmText: {
    color: '#E5484D',
  },
});

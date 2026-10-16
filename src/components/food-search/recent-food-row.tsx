import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { FoodLog } from '@/features/food-log/use-today-food-logs';

type RecentFoodRowProps = {
  entry: FoodLog;
  onPress: (entry: FoodLog) => void;
};

export function RecentFoodRow({ entry, onPress }: RecentFoodRowProps) {
  const { t } = useTranslation();

  return (
    <Pressable onPress={() => onPress(entry)} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type="backgroundElement" style={styles.row}>
        <View style={styles.info}>
          <ThemedText type="smallBold">{entry.name}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {entry.calories} {t('common.kcal')} · {t('today.proteinShort')} {entry.protein_g} ·{' '}
            {t('today.carbsShort')} {entry.carbs_g} · {t('today.fatShort')} {entry.fat_g}
          </ThemedText>
        </View>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    gap: Spacing.half,
  },
  info: {
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
});

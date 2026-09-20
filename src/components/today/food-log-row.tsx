import { SymbolView } from 'expo-symbols';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { FoodLog } from '@/features/food-log/use-today-food-logs';

type FoodLogRowProps = {
  entry: FoodLog;
  onDelete: (id: string) => void;
};

export function FoodLogRow({ entry, onDelete }: FoodLogRowProps) {
  const theme = useTheme();

  function handleDeletePress() {
    Alert.alert('Видалити запис?', entry.name, [
      { text: 'Скасувати', style: 'cancel' },
      { text: 'Видалити', style: 'destructive', onPress: () => onDelete(entry.id) },
    ]);
  }

  return (
    <ThemedView type="backgroundElement" style={styles.row}>
      <View style={styles.info}>
        <ThemedText type="smallBold">{entry.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {entry.calories} ккал · Б {entry.protein_g} · В {entry.carbs_g} · Ж {entry.fat_g}
        </ThemedText>
      </View>
      <Pressable onPress={handleDeletePress} style={({ pressed }) => pressed && styles.pressed}>
        <SymbolView
          name={{ ios: 'trash', android: 'delete', web: 'delete' }}
          size={18}
          tintColor={theme.textSecondary}
        />
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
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

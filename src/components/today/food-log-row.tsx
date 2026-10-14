import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useIsFoodLogSyncing } from '@/features/food-log/food-log-mutations';
import type { FoodLog } from '@/features/food-log/use-today-food-logs';
import { useTheme } from '@/hooks/use-theme';

type FoodLogRowProps = {
  entry: FoodLog;
  onDelete: (id: string) => void;
};

export function FoodLogRow({ entry, onDelete }: FoodLogRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const isSyncing = useIsFoodLogSyncing(entry.id);

  function handleDeletePress() {
    Alert.alert(t('today.deleteEntryTitle'), entry.name, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => onDelete(entry.id) },
    ]);
  }

  function handleEditPress() {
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

  return (
    <Pressable onPress={handleEditPress} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type="backgroundElement" style={styles.row}>
        <View style={styles.info}>
          <View style={styles.nameRow}>
            <ThemedText type="smallBold">{entry.name}</ThemedText>
            {isSyncing ? (
              <ThemedText type="small" themeColor="textSecondary">
                {t('sync.notSynced')}
              </ThemedText>
            ) : null}
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {entry.calories} {t('common.kcal')} · {t('today.proteinShort')} {entry.protein_g} ·{' '}
            {t('today.carbsShort')} {entry.carbs_g} · {t('today.fatShort')} {entry.fat_g}
          </ThemedText>
        </View>
        <Pressable onPress={handleDeletePress} hitSlop={8} style={({ pressed }) => pressed && styles.pressed}>
          <SymbolView
            name={{ ios: 'trash', android: 'delete', web: 'delete' }}
            size={18}
            tintColor={theme.textSecondary}
          />
        </Pressable>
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
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  info: {
    flex: 1,
    gap: Spacing.half,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
});

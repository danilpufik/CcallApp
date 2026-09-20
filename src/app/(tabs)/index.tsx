import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FoodLogRow } from '@/components/today/food-log-row';
import { ProgressBar } from '@/components/today/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import type { FoodLog, MealType } from '@/features/food-log/use-today-food-logs';
import { useTodayFoodLogs } from '@/features/food-log/use-today-food-logs';
import { useProfile } from '@/features/profile/use-profile';

const MEAL_SECTIONS: { value: MealType; label: string }[] = [
  { value: 'breakfast', label: 'Сніданок' },
  { value: 'lunch', label: 'Обід' },
  { value: 'dinner', label: 'Вечеря' },
  { value: 'snack', label: 'Перекус' },
];

export default function TodayScreen() {
  const router = useRouter();
  const profileQuery = useProfile();
  const { data: entries, isLoading: entriesLoading, error: entriesError, deleteFoodLog } = useTodayFoodLogs();

  const isLoading = profileQuery.isLoading || entriesLoading;
  const loadError = profileQuery.error ?? entriesError;

  const totals = (entries ?? []).reduce(
    (acc, entry) => ({
      calories: acc.calories + entry.calories,
      protein: acc.protein + entry.protein_g,
      carbs: acc.carbs + entry.carbs_g,
      fat: acc.fat + entry.fat_g,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const entriesByMeal = new Map<MealType, FoodLog[]>();
  for (const entry of entries ?? []) {
    const list = entriesByMeal.get(entry.meal_type) ?? [];
    list.push(entry);
    entriesByMeal.set(entry.meal_type, list);
  }
  const hasEntries = (entries ?? []).length > 0;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <ThemedText type="title" style={styles.title}>
            Сьогодні
          </ThemedText>
        </View>

        {isLoading ? (
          <ThemedText type="small" themeColor="textSecondary">
            Завантаження...
          </ThemedText>
        ) : loadError ? (
          <ThemedText type="small" style={styles.error}>
            {loadError instanceof Error ? loadError.message : 'Не вдалося завантажити дані.'}
          </ThemedText>
        ) : (
          <>
            <ThemedView type="backgroundElement" style={styles.progressCard}>
              <ProgressBar
                label="Калорії"
                consumed={totals.calories}
                target={profileQuery.data?.daily_calorie_target ?? 0}
                unit="ккал"
              />
              <ProgressBar
                label="Білки"
                consumed={totals.protein}
                target={profileQuery.data?.daily_protein_g ?? 0}
                unit="г"
              />
              <ProgressBar
                label="Вуглеводи"
                consumed={totals.carbs}
                target={profileQuery.data?.daily_carbs_g ?? 0}
                unit="г"
              />
              <ProgressBar label="Жири" consumed={totals.fat} target={profileQuery.data?.daily_fat_g ?? 0} unit="г" />
            </ThemedView>

            <View style={styles.list}>
              {hasEntries ? (
                MEAL_SECTIONS.filter((section) => entriesByMeal.has(section.value)).map((section) => (
                  <View key={section.value} style={styles.mealSection}>
                    <ThemedText type="smallBold">{section.label}</ThemedText>
                    {entriesByMeal.get(section.value)!.map((entry) => (
                      <FoodLogRow key={entry.id} entry={entry} onDelete={(id) => deleteFoodLog.mutate(id)} />
                    ))}
                  </View>
                ))
              ) : (
                <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
                  Немає записів сьогодні. Натисніть «Додати їжу».
                </ThemedText>
              )}
            </View>
          </>
        )}

        <Pressable onPress={() => router.push('/add-food-log')} style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView type="backgroundSelected" style={styles.addButton}>
            <ThemedText type="smallBold">Додати їжу</ThemedText>
          </ThemedView>
        </Pressable>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.three,
    maxWidth: MaxContentWidth,
  },
  header: {
    paddingTop: Spacing.three,
  },
  title: {
    fontSize: 32,
    lineHeight: 40,
  },
  progressCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  list: {
    flex: 1,
    gap: Spacing.four,
  },
  mealSection: {
    gap: Spacing.two,
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: Spacing.five,
  },
  error: {
    color: '#E5484D',
  },
  addButton: {
    alignSelf: 'stretch',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

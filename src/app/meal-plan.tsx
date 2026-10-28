import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { MealType } from '@/features/food-log/use-today-food-logs';
import { getMealTypeOptions } from '@/features/food-log/meal-types';
import { formatRangeLabel, getWeekStart, shiftWeek, weekDates } from '@/features/meal-plan/week';
import { dayTotals } from '@/features/meal-plan/plan-nutrition';
import type { MealPlanEntry } from '@/features/meal-plan/plan-types';
import { useMealPlan } from '@/features/meal-plan/use-meal-plan';
import { portionForLog, perServing, recipeTotals } from '@/features/recipes/recipe-nutrition';
import type { Recipe } from '@/features/recipes/recipe-types';
import { useRecipes } from '@/features/recipes/use-recipes';
import { useProfile } from '@/features/profile/use-profile';
import { useConfirmAction } from '@/hooks/use-confirm-action';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';

const MIN_SERVINGS = 0.5;
const MAX_SERVINGS = 10;
const SERVINGS_STEP = 0.5;
const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function roundServings(value: number): number {
  return Math.round(value * 10) / 10;
}

// Reuses reminders.weekday1..7 (1=Mon..7=Sun, same convention as this
// feature's week.ts) rather than introducing a second set of weekday labels.
function dayCardHeader(dateString: string, t: (key: string) => string): string {
  const [, month, day] = dateString.split('-');
  const [year, m, d] = dateString.split('-').map(Number);
  const jsWeekday = new Date(year!, m! - 1, d).getDay(); // 0=Sun..6=Sat
  const ourWeekday = jsWeekday === 0 ? 7 : jsWeekday;
  return `${t(`reminders.weekday${ourWeekday}`)}, ${day}.${month}`;
}

function PlanEntryRow({
  entry,
  recipe,
  onChangeServings,
  onAddToLog,
  onRemove,
}: {
  entry: MealPlanEntry;
  recipe: Recipe | undefined;
  onChangeServings: (servings: number) => void;
  onAddToLog: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const { armed, press: pressRemove } = useConfirmAction(onRemove);

  if (!recipe) {
    return (
      <ThemedView type="backgroundElement" style={styles.entryRow}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('mealPlan.recipeUnavailable')}
        </ThemedText>
        <Pressable onPress={pressRemove} hitSlop={8}>
          <ThemedText type="small" style={armed ? styles.confirmText : undefined}>
            {armed ? t('settings.confirm') : t('common.delete')}
          </ThemedText>
        </Pressable>
      </ThemedView>
    );
  }

  const calories = Math.round(perServing(recipeTotals(recipe.ingredients), recipe.servings).calories * entry.servings);

  return (
    <View style={styles.entryWrapper}>
      <Pressable onPress={() => setExpanded((prev) => !prev)} style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type="backgroundElement" style={styles.entryRow}>
          <View style={styles.entryInfo}>
            <ThemedText type="smallBold">{recipe.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {entry.servings} {t('mealPlan.servingsShort')} · {calories} {t('common.kcal')}
            </ThemedText>
          </View>
        </ThemedView>
      </Pressable>
      {expanded ? (
        <View style={styles.entryActions}>
          <View style={styles.stepperRow}>
            <Pressable
              onPress={() => onChangeServings(Math.max(MIN_SERVINGS, roundServings(entry.servings - SERVINGS_STEP)))}
              style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type="backgroundSelected" style={styles.stepperButton}>
                <ThemedText type="smallBold">−</ThemedText>
              </ThemedView>
            </Pressable>
            <ThemedText type="smallBold" style={styles.stepperValue}>
              {entry.servings}
            </ThemedText>
            <Pressable
              onPress={() => onChangeServings(Math.min(MAX_SERVINGS, roundServings(entry.servings + SERVINGS_STEP)))}
              style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type="backgroundSelected" style={styles.stepperButton}>
                <ThemedText type="smallBold">+</ThemedText>
              </ThemedView>
            </Pressable>
          </View>
          <Pressable onPress={onAddToLog} style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundElement" style={styles.smallButton}>
              <ThemedText type="small">{t('recipes.addToLogButton')}</ThemedText>
            </ThemedView>
          </Pressable>
          <Pressable onPress={pressRemove} hitSlop={8}>
            <ThemedText type="small" style={armed ? styles.confirmText : undefined}>
              {armed ? t('settings.confirm') : t('common.delete')}
            </ThemedText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export default function MealPlanScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const mealTypeOptions = useMemo(() => getMealTypeOptions(t), [t]);
  const [weekStart, setWeekStart] = useState(() => getWeekStart(getLocalDateString()));
  const dates = useMemo(() => weekDates(weekStart), [weekStart]);
  const weekEnd = dates[6]!;

  const recipesQuery = useRecipes();
  const planQuery = useMealPlan(weekStart);
  const profileQuery = useProfile();

  const recipesById = useMemo(
    () => new Map((recipesQuery.data ?? []).map((recipe) => [recipe.id, recipe])),
    [recipesQuery.data]
  );

  function goToPickRecipe(date: string, mealType: MealType) {
    router.push({ pathname: '/plan-pick-recipe', params: { date, mealType } });
  }

  function handleAddToLog(entry: MealPlanEntry, recipe: Recipe) {
    const amounts = portionForLog(perServing(recipeTotals(recipe.ingredients), recipe.servings), entry.servings);
    router.push({
      pathname: '/add-food-log',
      params: {
        date: entry.date,
        mealType: entry.meal_type,
        name: recipe.name,
        calories: String(amounts.calories),
        protein: String(amounts.protein),
        carbs: String(amounts.carbs),
        fat: String(amounts.fat),
      },
    });
  }

  const isPausedNoCache =
    (recipesQuery.isPending && recipesQuery.fetchStatus === 'paused') || (planQuery.isPending && planQuery.fetchStatus === 'paused');
  const isLoading = recipesQuery.isPending || planQuery.isPending;
  const loadError = recipesQuery.error ?? planQuery.error;

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: t('mealPlan.title') }} />
      <View style={styles.header}>
        <Pressable onPress={() => setWeekStart((prev) => shiftWeek(prev, -1))} hitSlop={8}>
          <ThemedText type="subtitle">‹</ThemedText>
        </Pressable>
        <Pressable onPress={() => setWeekStart(getWeekStart(getLocalDateString()))} style={({ pressed }) => pressed && styles.pressed}>
          <View style={styles.weekLabel}>
            <ThemedText type="smallBold">{formatRangeLabel(weekStart, weekEnd)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('mealPlan.thisWeekButton')}
            </ThemedText>
          </View>
        </Pressable>
        <Pressable onPress={() => setWeekStart((prev) => shiftWeek(prev, 1))} hitSlop={8}>
          <ThemedText type="subtitle">›</ThemedText>
        </Pressable>
      </View>

      <Pressable
        onPress={() => router.push({ pathname: '/shopping-list', params: { weekStart } })}
        style={({ pressed }) => [styles.shoppingListButtonWrapper, pressed && styles.pressed]}>
        <ThemedView type="backgroundElement" style={styles.shoppingListButton}>
          <ThemedText type="smallBold">{t('shoppingList.title')}</ThemedText>
        </ThemedView>
      </Pressable>

      {isPausedNoCache ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {t('offline.noCachedData')}
        </ThemedText>
      ) : isLoading ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {t('common.loading')}
        </ThemedText>
      ) : loadError ? (
        <ThemedText type="small" style={styles.error}>
          {loadError instanceof AppError ? t(loadError.i18nKey) : t('common.loadError')}
        </ThemedText>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {dates.map((date) => {
            const dayEntries = (planQuery.data ?? []).filter((entry) => entry.date === date);
            const totals = dayTotals(dayEntries, recipesById);
            const target = profileQuery.data?.daily_calorie_target ?? null;
            const isToday = date === getLocalDateString();

            return (
              <ThemedView key={date} type={isToday ? 'backgroundSelected' : 'backgroundElement'} style={styles.dayCard}>
                <ThemedText type="smallBold">{dayCardHeader(date, t)}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {target !== null
                    ? t('mealPlan.dayCaloriesSummary', { planned: Math.round(totals.calories), target })
                    : t('mealPlan.dayCaloriesSummaryNoTarget', { planned: Math.round(totals.calories) })}
                </ThemedText>

                {MEAL_TYPES.map((mealType) => {
                  const mealEntries = dayEntries.filter((entry) => entry.meal_type === mealType);
                  const mealLabel = mealTypeOptions.find((option) => option.value === mealType)?.label ?? mealType;
                  return (
                    <View key={mealType} style={styles.mealSection}>
                      <View style={styles.mealSectionHeader}>
                        <ThemedText type="small" themeColor="textSecondary">
                          {mealLabel}
                        </ThemedText>
                        <Pressable onPress={() => goToPickRecipe(date, mealType)} style={({ pressed }) => pressed && styles.pressed}>
                          <ThemedText type="linkPrimary">{t('mealPlan.addEntryButton')}</ThemedText>
                        </Pressable>
                      </View>
                      {mealEntries.map((entry) => {
                        const recipe = recipesById.get(entry.recipe_id);
                        return (
                          <PlanEntryRow
                            key={entry.id}
                            entry={entry}
                            recipe={recipe}
                            onChangeServings={(servings) => planQuery.updateEntry.mutate({ id: entry.id, servings, meal_type: entry.meal_type })}
                            onAddToLog={() => recipe && handleAddToLog(entry, recipe)}
                            onRemove={() => planQuery.deleteEntry.mutate(entry.id)}
                          />
                        );
                      })}
                    </View>
                  );
                })}
              </ThemedView>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  weekLabel: {
    alignItems: 'center',
  },
  shoppingListButtonWrapper: {
    paddingHorizontal: Spacing.four,
  },
  shoppingListButton: {
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  dayCard: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  mealSection: {
    gap: Spacing.one,
  },
  mealSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  entryWrapper: {
    gap: Spacing.one,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  entryInfo: {
    flex: 1,
    gap: Spacing.half,
  },
  entryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  stepperButton: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.two,
    minWidth: Spacing.five,
    alignItems: 'center',
  },
  stepperValue: {
    minWidth: Spacing.five,
    textAlign: 'center',
  },
  smallButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
  },
  centerText: {
    textAlign: 'center',
  },
  error: {
    color: '#E5484D',
  },
  confirmText: {
    color: '#E5484D',
  },
  pressed: {
    opacity: 0.7,
  },
});

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { MealType } from '@/features/food-log/use-today-food-logs';
import { isValidPlanDate, isValidPlanMealType, isValidPlanServings, PLAN_SERVINGS_LIMITS } from '@/features/meal-plan/plan-form';
import { useMealPlan } from '@/features/meal-plan/use-meal-plan';
import { getWeekStart } from '@/features/meal-plan/week';
import { perServing, recipeTotals } from '@/features/recipes/recipe-nutrition';
import { startDraft } from '@/features/recipes/recipe-draft-store';
import type { Recipe } from '@/features/recipes/recipe-types';
import { useRecipes } from '@/features/recipes/use-recipes';
import { getLocalDateString } from '@/lib/date';
import { asString } from '@/lib/parsers';

function roundServings(value: number): number {
  return Math.round(value * 10) / 10;
}

export default function PlanPickRecipeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string; mealType?: string }>();
  const rawDate = asString(params.date) ?? '';
  const rawMealType = asString(params.mealType) ?? 'breakfast';
  // Route params are untrusted strings — a bad date would make getWeekStart
  // produce NaN dates and a bad mealType would be rejected by the DB check.
  const date = isValidPlanDate(rawDate) ? rawDate : '';
  const mealType: MealType = isValidPlanMealType(rawMealType) ? rawMealType : 'breakfast';

  const recipesQuery = useRecipes();
  // Must match the exact weekStart meal-plan.tsx queries with, or this
  // mutation's optimistic update (and its onSettled invalidation) would
  // write to a cache key nobody is reading — see the report for the bug
  // this caught before it shipped.
  const planQuery = useMealPlan(getWeekStart(date || getLocalDateString()));

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [servings, setServings] = useState(1);

  const selectedRecipe = useMemo(
    () => recipesQuery.data?.find((recipe) => recipe.id === selectedId) ?? null,
    [recipesQuery.data, selectedId]
  );
  const caloriesPerServing = selectedRecipe
    ? Math.round(perServing(recipeTotals(selectedRecipe.ingredients), selectedRecipe.servings).calories)
    : null;

  const isValid = selectedRecipe !== null && date !== '' && isValidPlanServings(servings);

  function goToCreateRecipe() {
    startDraft(null);
    router.push('/recipe-edit');
  }

  function handleAdd() {
    if (!selectedRecipe || !isValid) {
      return;
    }
    // No onSuccess -> router.back(): the screen is already closing, and a
    // second back() firing during the pop animation would also pop the
    // meal-plan screen underneath.
    planQuery.addEntry.mutate({ recipe_id: selectedRecipe.id, date, meal_type: mealType, servings });
    router.back();
  }

  function renderRecipeOption(recipe: Recipe) {
    const selected = recipe.id === selectedId;
    const kcal = Math.round(perServing(recipeTotals(recipe.ingredients), recipe.servings).calories);
    return (
      <Pressable
        onPress={() => {
          setSelectedId(recipe.id);
          setServings(1);
        }}
        style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type={selected ? 'backgroundSelected' : 'backgroundElement'} style={styles.row}>
          <ThemedText type="smallBold">{recipe.name}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('recipes.caloriesPerServing', { value: kcal })}
          </ThemedText>
        </ThemedView>
      </Pressable>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: t('mealPlan.pickRecipeTitle') }} />
      <View style={styles.content}>
        {(recipesQuery.data ?? []).length === 0 && !recipesQuery.isPending ? (
          <Pressable onPress={goToCreateRecipe} style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundSelected" style={styles.createButton}>
              <ThemedText type="smallBold">{t('recipes.createButton')}</ThemedText>
            </ThemedView>
          </Pressable>
        ) : null}

        <FlatList
          data={recipesQuery.data ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            !recipesQuery.isPending ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                {t('recipes.emptyList')}
              </ThemedText>
            ) : null
          }
          renderItem={({ item }) => renderRecipeOption(item)}
        />

        {selectedRecipe ? (
          <View style={styles.summary}>
            <View style={styles.stepperRow}>
              <Pressable
                onPress={() => setServings((prev) => Math.max(PLAN_SERVINGS_LIMITS.MIN, roundServings(prev - PLAN_SERVINGS_LIMITS.STEP)))}
                style={({ pressed }) => pressed && styles.pressed}>
                <ThemedView type="backgroundSelected" style={styles.stepperButton}>
                  <ThemedText type="smallBold">−</ThemedText>
                </ThemedView>
              </Pressable>
              <ThemedText type="smallBold" style={styles.stepperValue}>
                {servings}
              </ThemedText>
              <Pressable
                onPress={() => setServings((prev) => Math.min(PLAN_SERVINGS_LIMITS.MAX, roundServings(prev + PLAN_SERVINGS_LIMITS.STEP)))}
                style={({ pressed }) => pressed && styles.pressed}>
                <ThemedView type="backgroundSelected" style={styles.stepperButton}>
                  <ThemedText type="smallBold">+</ThemedText>
                </ThemedView>
              </Pressable>
            </View>
            {caloriesPerServing !== null ? (
              <ThemedText type="small" themeColor="textSecondary">
                {Math.round(caloriesPerServing * servings)} {t('common.kcal')}
              </ThemedText>
            ) : null}

            <Pressable onPress={handleAdd} disabled={!isValid} style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type={isValid ? 'backgroundSelected' : 'backgroundElement'} style={[styles.button, !isValid && styles.disabled]}>
                <ThemedText type="smallBold">{t('mealPlan.addToPlanButton')}</ThemedText>
              </ThemedView>
            </Pressable>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  createButton: {
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  list: {
    gap: Spacing.two,
    flexGrow: 1,
  },
  row: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    gap: Spacing.half,
  },
  summary: {
    gap: Spacing.three,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    justifyContent: 'center',
  },
  stepperButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
    minWidth: Spacing.six,
    alignItems: 'center',
  },
  stepperValue: {
    minWidth: Spacing.six,
    textAlign: 'center',
  },
  button: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  centerText: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

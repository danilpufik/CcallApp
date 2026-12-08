import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SymbolView } from 'expo-symbols';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, CenteredColumn, DashedNote, ListRow, Stepper } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import type { MealType } from '@/features/food-log/use-today-food-logs';
import { isValidPlanDate, isValidPlanMealType, isValidPlanServings, PLAN_SERVINGS_LIMITS } from '@/features/meal-plan/plan-form';
import { useMealPlan } from '@/features/meal-plan/use-meal-plan';
import { getWeekStart } from '@/features/meal-plan/week';
import { perServing, recipeTotals } from '@/features/recipes/recipe-nutrition';
import { startDraft } from '@/features/recipes/recipe-draft-store';
import { useRecipes } from '@/features/recipes/use-recipes';
import { useTheme } from '@/hooks/use-theme';
import { getLocalDateString } from '@/lib/date';
import { goBackOr } from '@/lib/navigation';
import { asString } from '@/lib/parsers';
import { formatCompactDecimal } from '@/lib/format-number';
import { stepValue } from '@/lib/step-value';

export default function PlanPickRecipeScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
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
  const recipes = recipesQuery.data ?? [];

  function goToCreateRecipe() {
    startDraft(null);
    router.push('/recipe-edit');
  }

  function handleAdd() {
    if (!selectedRecipe || !isValid) {
      return;
    }
    // No onSuccess -> goBackOr(): the screen is already closing, and a
    // second back() firing during the pop animation would also pop the
    // meal-plan screen underneath.
    planQuery.addEntry.mutate({ recipe_id: selectedRecipe.id, date, meal_type: mealType, servings });
    goBackOr(router);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: t('mealPlan.pickRecipeTitle') }} />
      <CenteredColumn>
      <ScrollView contentContainerStyle={styles.content}>
        {recipes.length === 0 && !recipesQuery.isPending ? (
          <>
            <DashedNote label={t('recipes.emptyList')} />
            <Button variant="soft" fullWidth onPress={goToCreateRecipe}>
              {t('recipes.createButton')}
            </Button>
          </>
        ) : (
          <Card padded={false}>
            {recipes.map((recipe, index) => {
              const selected = recipe.id === selectedId;
              const kcal = Math.round(perServing(recipeTotals(recipe.ingredients), recipe.servings).calories);
              return (
                <ListRow
                  key={recipe.id}
                  title={recipe.name}
                  subtitle={t('recipes.caloriesPerServing', { value: kcal })}
                  divider={index < recipes.length - 1}
                  style={[styles.row, selected ? { backgroundColor: theme.primarySoft } : null]}
                  onPress={() => {
                    setSelectedId(recipe.id);
                    setServings(1);
                  }}
                  right={
                    selected ? (
                      <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={18} tintColor={theme.primary} />
                    ) : undefined
                  }
                />
              );
            })}
          </Card>
        )}

        {selectedRecipe ? (
          <Card padded="large" style={styles.summary}>
            <Stepper
              display={formatCompactDecimal(servings, i18n.language)}
              onDecrement={() => setServings((prev) => stepValue(prev, -PLAN_SERVINGS_LIMITS.STEP, PLAN_SERVINGS_LIMITS.MIN, PLAN_SERVINGS_LIMITS.MAX))}
              onIncrement={() => setServings((prev) => stepValue(prev, PLAN_SERVINGS_LIMITS.STEP, PLAN_SERVINGS_LIMITS.MIN, PLAN_SERVINGS_LIMITS.MAX))}
              decrementLabel={t('common.decrease')}
              incrementLabel={t('common.increase')}
            />
            {caloriesPerServing !== null ? (
              <ThemedText type="caption" themeColor="textSecondary" numeric>
                {Math.round(caloriesPerServing * servings)} {t('common.kcal')}
              </ThemedText>
            ) : null}

            <Button variant="primary" fullWidth disabled={!isValid} onPress={handleAdd}>
              {t('mealPlan.addToPlanButton')}
            </Button>
          </Card>
        ) : null}
      </ScrollView>
      </CenteredColumn>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: Layout.screenPadding,
    gap: Layout.cardGap,
  },
  row: {
    paddingHorizontal: Layout.cardPadding,
  },
  summary: {
    alignItems: 'center',
    gap: Spacing.three,
  },
});

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useRecentFoods } from '@/features/food-log/use-recent-foods';
import { useFoodLogs } from '@/features/food-log/use-today-food-logs';
import { resolveMacroTargets } from '@/features/profile/macro-targets';
import { useProfile } from '@/features/profile/use-profile';
import { perServing, portionForLog, recipeTotals } from '@/features/recipes/recipe-nutrition';
import { useRecipes } from '@/features/recipes/use-recipes';
import { useSavedFoods } from '@/features/saved-foods/use-saved-foods';
import { effectiveCalorieTarget } from '@/features/workouts/activity-settings';
import { useActivitySettings } from '@/features/workouts/activity-settings-store';
import { useWorkoutLogs } from '@/features/workouts/use-workout-logs';
import { totalBurned } from '@/features/workouts/workout-types';
import { formatNumber } from '@/lib/format-number';

import { suggestForRemaining, type RemainingBudget, type RemainingCandidate } from './remaining-suggestions';

const SAVED_FOOD_PORTION_G = 100;
const RECIPE_SERVING_COUNT = 1;

export interface RemainingSuggestionsQuery {
  isLoading: boolean;
  /** True when there's nothing to show at all — wrong day, missing
   * profile/target, or an underlying query failed. The card renders
   * nothing in this case (never an error state of its own). */
  isUnavailable: boolean;
  remaining: RemainingBudget | null;
  suggestions: RemainingCandidate[];
  /** Whether the user has ANY candidate at all (saved food, recipe, or
   * recent entry) before the remaining-budget/eligibility filtering — lets
   * the card tell "nothing fits today's remaining budget" apart from
   * "you have no saved products/recipes/recent foods yet". */
  hasAnyCandidates: boolean;
}

/**
 * Composes existing queries (saved_foods, recipes, food_recents, today's
 * food_logs, profile) into a short list of things worth adding to close
 * out today's remaining calories/protein — no new Supabase queries, and
 * every underlying query already persists to the offline cache (see
 * query-client.ts's PERSISTABLE_QUERY_KEYS), so this keeps working offline
 * like the rest of "Today".
 *
 * Builds the human-readable `portionLabel` here (not in the pure
 * suggestForRemaining layer) since it needs `t()` — the one hook in this
 * feature that does, specifically because the pure scoring function's
 * candidate shape bakes in a ready-to-render label rather than a portion
 * descriptor the UI would otherwise have to re-derive from `kind`.
 */
export function useRemainingSuggestions(date: string, isToday: boolean): RemainingSuggestionsQuery {
  const { t, i18n } = useTranslation();
  const profileQuery = useProfile();
  const foodLogsQuery = useFoodLogs(date);
  const savedFoodsQuery = useSavedFoods();
  const recipesQuery = useRecipes();
  const recentFoodsQuery = useRecentFoods();
  // Same inputs the Today ring uses for its own "remaining" number, so this
  // card and the ring can never disagree when burned calories are added to
  // the limit (shared query keys — no extra requests).
  const workoutLogsQuery = useWorkoutLogs(date);
  const activitySettings = useActivitySettings();

  const isLoading =
    profileQuery.isLoading ||
    foodLogsQuery.isLoading ||
    savedFoodsQuery.isLoading ||
    recipesQuery.isLoading ||
    recentFoodsQuery.isLoading;
  const hasError = !!profileQuery.error || !!foodLogsQuery.error || !!savedFoodsQuery.error || !!recipesQuery.error || !!recentFoodsQuery.error;

  const savedFoodPortionLabel = `${formatNumber(SAVED_FOOD_PORTION_G, i18n.language)} ${t('common.grams')}`;
  const recipePortionLabel = `${formatNumber(RECIPE_SERVING_COUNT, i18n.language)} ${t('mealPlan.servingsShort')}`;
  const recentPortionLabel = t('remainingSuggestions.recentPortionLabel');

  const candidates = useMemo((): RemainingCandidate[] => {
    const savedFoodCandidates: RemainingCandidate[] = (savedFoodsQuery.data ?? []).map((food) => ({
      id: `saved-food:${food.id}`,
      kind: 'saved-food',
      name: food.name,
      kcal: Math.round(food.calories_per_100g),
      proteinG: food.protein_per_100g,
      carbsG: food.carbs_per_100g,
      fatG: food.fat_per_100g,
      portionLabel: savedFoodPortionLabel,
    }));

    const recipeCandidates: RemainingCandidate[] = (recipesQuery.data ?? []).map((recipe) => {
      const portion = portionForLog(perServing(recipeTotals(recipe.ingredients), recipe.servings), RECIPE_SERVING_COUNT);
      return {
        id: `recipe:${recipe.id}`,
        kind: 'recipe',
        name: recipe.name,
        kcal: portion.calories,
        proteinG: portion.protein,
        carbsG: portion.carbs,
        fatG: portion.fat,
        portionLabel: recipePortionLabel,
      };
    });

    const recentCandidates: RemainingCandidate[] = (recentFoodsQuery.data ?? []).map((entry) => ({
      id: `recent:${entry.id}`,
      kind: 'recent',
      name: entry.name,
      kcal: entry.calories,
      proteinG: entry.protein_g,
      carbsG: entry.carbs_g,
      fatG: entry.fat_g,
      portionLabel: recentPortionLabel,
    }));

    return [...savedFoodCandidates, ...recipeCandidates, ...recentCandidates];
  }, [savedFoodsQuery.data, recipesQuery.data, recentFoodsQuery.data, savedFoodPortionLabel, recipePortionLabel, recentPortionLabel]);

  const profile = profileQuery.data;
  const entries = foodLogsQuery.data;

  const remaining = useMemo((): RemainingBudget | null => {
    if (!profile || !entries || profile.daily_calorie_target <= 0) {
      return null;
    }
    const consumed = entries.reduce(
      (acc, entry) => ({ calories: acc.calories + entry.calories, protein: acc.protein + entry.protein_g }),
      { calories: 0, protein: 0 }
    );
    const proteinTarget = resolveMacroTargets(profile).proteinG;
    const calorieTarget = effectiveCalorieTarget(profile.daily_calorie_target, totalBurned(workoutLogsQuery.data ?? []), activitySettings);
    return { kcal: calorieTarget - consumed.calories, proteinG: proteinTarget - consumed.protein };
  }, [profile, entries, workoutLogsQuery.data, activitySettings]);

  const isUnavailable = !isToday || hasError || remaining === null;

  const suggestions = useMemo(
    () => (isUnavailable || remaining === null ? [] : suggestForRemaining({ remaining, candidates })),
    [isUnavailable, remaining, candidates]
  );

  return { isLoading, isUnavailable, remaining, suggestions, hasAnyCandidates: candidates.length > 0 };
}

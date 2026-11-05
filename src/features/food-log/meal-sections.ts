import type { FoodLog, MealType } from './use-today-food-logs';

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export interface MealSection {
  meal: MealType;
  entries: FoodLog[];
  calories: number;
}

/** Always returns all 4 sections, in a fixed order, even when a meal has no
 * entries — "Today" renders an empty-state card for those instead of
 * collapsing the section away. Entries keep the order they arrived in. */
export function groupByMeal(entries: FoodLog[]): MealSection[] {
  const byMeal = new Map<MealType, FoodLog[]>();
  for (const meal of MEAL_ORDER) {
    byMeal.set(meal, []);
  }
  for (const entry of entries) {
    byMeal.get(entry.meal_type)?.push(entry);
  }
  return MEAL_ORDER.map((meal) => {
    const mealEntries = byMeal.get(meal)!;
    return {
      meal,
      entries: mealEntries,
      calories: mealEntries.reduce((sum, entry) => sum + entry.calories, 0),
    };
  });
}

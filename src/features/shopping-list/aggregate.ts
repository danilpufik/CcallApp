import type { MealPlanEntry } from '@/features/meal-plan/plan-types';
import type { Recipe } from '@/features/recipes/recipe-types';

export type ShoppingUnit = 'g' | 'piece';

export interface ShoppingItem {
  key: string;
  name: string;
  unit: ShoppingUnit;
  amount: number;
}

export interface ShoppingListResult {
  items: ShoppingItem[];
  skippedEntries: boolean;
}

/** Trim + collapse internal whitespace + lowercase — used for merging, not
 * for display (the displayed name keeps its original casing/trim only). */
export function normalizeItemName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Grams and pieces of the "same" ingredient are never merged — a recipe's
 * "100 g flour" and another's "2 pieces flour" aren't comparable amounts. */
export function itemKey(name: string, unit: ShoppingUnit): string {
  return `${normalizeItemName(name)}|${unit}`;
}

interface Accumulated {
  displayName: string;
  unit: ShoppingUnit;
  amount: number; // running sum, unrounded until the very end
}

/**
 * Aggregates every ingredient across the plan entries whose date is in
 * selectedDates into one shopping list. For each entry, the recipe's own
 * ingredient quantities (defined for recipe.servings servings) are scaled
 * by entry.servings / recipe.servings — e.g. a 4-serving recipe planned at
 * 2 servings halves every ingredient. Entries whose recipe isn't in
 * recipesById (not loaded / deleted) are skipped, not thrown on; that's
 * reported back via skippedEntries so the screen can show a hint.
 */
export function buildShoppingList(
  entries: MealPlanEntry[],
  recipesById: Map<string, Recipe>,
  selectedDates: ReadonlySet<string>
): ShoppingListResult {
  const totals = new Map<string, Accumulated>();
  let skippedEntries = false;

  for (const entry of entries) {
    if (!selectedDates.has(entry.date)) {
      continue;
    }
    const recipe = recipesById.get(entry.recipe_id);
    if (!recipe) {
      skippedEntries = true;
      continue;
    }
    const factor = entry.servings / recipe.servings;
    for (const ingredient of recipe.ingredients) {
      const amount = ingredient.unit === 'g' ? ingredient.grams * factor : ingredient.pieces * factor;
      const key = itemKey(ingredient.name, ingredient.unit);
      const existing = totals.get(key);
      if (existing) {
        existing.amount += amount;
      } else {
        // First occurrence wins the display name (original casing, trimmed).
        totals.set(key, { displayName: ingredient.name.trim(), unit: ingredient.unit, amount });
      }
    }
  }

  const items: ShoppingItem[] = Array.from(totals.entries()).map(([key, acc]) => ({
    key,
    name: acc.displayName,
    unit: acc.unit,
    // Round ONCE, at the very end — summing first avoids e.g. three 0.4g
    // contributions each rounding to 0 and the total silently vanishing.
    amount: acc.unit === 'g' ? Math.max(1, Math.round(acc.amount)) : Math.round(acc.amount * 100) / 100,
  }));

  items.sort((a, b) => normalizeItemName(a.name).localeCompare(normalizeItemName(b.name)) || a.unit.localeCompare(b.unit));

  return { items, skippedEntries };
}

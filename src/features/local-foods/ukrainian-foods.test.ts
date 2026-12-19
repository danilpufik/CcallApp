import { LOCAL_FOODS } from './ukrainian-foods';

// Atwater 4/9/4: calories should roughly equal 4·protein + 9·fat + 4·carbs
// per 100 g. These are hand-compiled approximate values (see the file's own
// header comment), so a generous tolerance — whichever is larger of a flat
// 25 kcal or 20% of the stated calories — is expected, not a bug.
function atwaterKcal(food: { proteinPer100g: number; fatPer100g: number; carbsPer100g: number }): number {
  return food.proteinPer100g * 4 + food.fatPer100g * 9 + food.carbsPer100g * 4;
}

describe('LOCAL_FOODS', () => {
  it('has unique ids', () => {
    const ids = LOCAL_FOODS.map((food) => food.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has non-negative, finite numeric fields', () => {
    const offenders = LOCAL_FOODS.filter(
      (food) =>
        ![food.caloriesPer100g, food.proteinPer100g, food.fatPer100g, food.carbsPer100g, food.defaultPortionG].every(
          (value) => Number.isFinite(value) && value >= 0
        )
    );
    expect(offenders.map((food) => food.id)).toEqual([]);
  });

  it('keeps defaultPortionG within (0, 1000]', () => {
    const offenders = LOCAL_FOODS.filter((food) => !(food.defaultPortionG > 0 && food.defaultPortionG <= 1000));
    expect(offenders.map((food) => food.id)).toEqual([]);
  });

  it('has non-empty Ukrainian and English names', () => {
    const offenders = LOCAL_FOODS.filter((food) => food.nameUk.trim().length === 0 || food.nameEn.trim().length === 0);
    expect(offenders.map((food) => food.id)).toEqual([]);
  });

  it('keeps aliases lower-case', () => {
    const offenders = LOCAL_FOODS.filter((food) => food.aliases.some((alias) => alias !== alias.toLowerCase()));
    expect(offenders.map((food) => food.id)).toEqual([]);
  });

  it('keeps stated calories consistent with Atwater 4/9/4 within tolerance', () => {
    const offenders = LOCAL_FOODS.filter((food) => {
      const tolerance = Math.max(25, 0.2 * food.caloriesPer100g);
      return Math.abs(atwaterKcal(food) - food.caloriesPer100g) > tolerance;
    }).map((food) => ({
      id: food.id,
      stated: food.caloriesPer100g,
      atwater: Math.round(atwaterKcal(food) * 10) / 10,
    }));
    // Per the task: never silently adjust the data file — report offenders
    // instead of weakening this assertion.
    expect(offenders).toEqual([]);
  });
});

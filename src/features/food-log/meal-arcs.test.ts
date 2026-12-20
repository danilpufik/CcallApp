import { computeMealArcs, MEAL_SHARES } from './meal-arcs';
import type { MealType } from './use-today-food-logs';

const ZERO_MEALS: Record<MealType, number> = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
const GAP = 0.045;

describe('computeMealArcs', () => {
  it('returns an empty array when there is no target', () => {
    expect(computeMealArcs({ caloriesByMeal: ZERO_MEALS, target: 0, gapRad: GAP })).toEqual([]);
    expect(computeMealArcs({ caloriesByMeal: ZERO_MEALS, target: -100, gapRad: GAP })).toEqual([]);
    expect(computeMealArcs({ caloriesByMeal: ZERO_MEALS, target: NaN, gapRad: GAP })).toEqual([]);
  });

  it('plannedKcal always sums to exactly the target', () => {
    for (const target of [2000, 1500, 1, 7, 10, 2188, 33]) {
      const arcs = computeMealArcs({ caloriesByMeal: ZERO_MEALS, target, gapRad: GAP });
      const sum = arcs.reduce((total, arc) => total + arc.plannedKcal, 0);
      expect(sum).toBe(target);
    }
  });

  it('gives any rounding remainder to the last arc (snack)', () => {
    const arcs = computeMealArcs({ caloriesByMeal: ZERO_MEALS, target: 10, gapRad: GAP });
    expect(arcs.map((arc) => arc.plannedKcal)).toEqual([3, 4, 3, 0]);
  });

  it('keeps shares proportional to MEAL_SHARES for a round target', () => {
    const arcs = computeMealArcs({ caloriesByMeal: ZERO_MEALS, target: 2000, gapRad: GAP });
    expect(arcs.map((arc) => arc.plannedKcal)).toEqual([600, 700, 500, 200]);
    expect(Object.values(MEAL_SHARES).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it('track angles are monotonic, gapped, and span exactly [0, π]', () => {
    const arcs = computeMealArcs({ caloriesByMeal: ZERO_MEALS, target: 2000, gapRad: GAP });
    expect(arcs[0]!.trackStart).toBeCloseTo(0);
    for (let i = 0; i < arcs.length; i++) {
      const arc = arcs[i]!;
      expect(arc.trackEnd).toBeGreaterThan(arc.trackStart);
      expect(arc.trackEnd).toBeLessThanOrEqual(Math.PI + 1e-9);
      if (i > 0) {
        expect(arc.trackStart).toBeCloseTo(arcs[i - 1]!.trackEnd + GAP);
      }
    }
    expect(arcs[arcs.length - 1]!.trackEnd).toBeCloseTo(Math.PI);
  });

  it('fillFraction/fillEnd reflect eaten calories within a meal, clamped to [0, 1]', () => {
    const arcs = computeMealArcs({ caloriesByMeal: { breakfast: 300, lunch: 0, dinner: 0, snack: 0 }, target: 2000, gapRad: GAP });
    const breakfast = arcs[0]!;
    expect(breakfast.plannedKcal).toBe(600);
    expect(breakfast.fillFraction).toBeCloseTo(0.5);
    expect(breakfast.fillEnd).toBeCloseTo(breakfast.trackStart + (breakfast.trackEnd - breakfast.trackStart) * 0.5);
  });

  it('a meal exceeding its planned share fills fully without overflowing its own arc', () => {
    const arcs = computeMealArcs({ caloriesByMeal: { breakfast: 5000, lunch: 0, dinner: 0, snack: 0 }, target: 2000, gapRad: GAP });
    const breakfast = arcs[0]!;
    expect(breakfast.fillFraction).toBe(1);
    expect(breakfast.fillEnd).toBeCloseTo(breakfast.trackEnd);
  });

  it('a zero-planned arc (rounds to 0 kcal) is empty unless something was logged for it', () => {
    const arcsEmpty = computeMealArcs({ caloriesByMeal: ZERO_MEALS, target: 10, gapRad: GAP });
    expect(arcsEmpty[3]!.plannedKcal).toBe(0);
    expect(arcsEmpty[3]!.fillFraction).toBe(0);

    const arcsLogged = computeMealArcs({ caloriesByMeal: { breakfast: 0, lunch: 0, dinner: 0, snack: 5 }, target: 10, gapRad: GAP });
    expect(arcsLogged[3]!.plannedKcal).toBe(0);
    expect(arcsLogged[3]!.fillFraction).toBe(1);
  });

  it('never produces NaN/Infinity even with garbage per-meal input', () => {
    const arcs = computeMealArcs({
      caloriesByMeal: { breakfast: NaN, lunch: Infinity, dinner: -50, snack: 0 },
      target: 2000,
      gapRad: GAP,
    });
    for (const arc of arcs) {
      expect(Number.isFinite(arc.plannedKcal)).toBe(true);
      expect(Number.isFinite(arc.eatenKcal)).toBe(true);
      expect(Number.isFinite(arc.fillFraction)).toBe(true);
      expect(Number.isFinite(arc.trackStart)).toBe(true);
      expect(Number.isFinite(arc.trackEnd)).toBe(true);
      expect(Number.isFinite(arc.fillEnd)).toBe(true);
    }
  });
});

import { ingredientNutrition, perServing, portionForLog, recipeTotals } from './recipe-nutrition';
import type { Nutrition, RecipeIngredient } from './recipe-types';

// 150g rice at 130 kcal/100g, 2.7g protein, 28g carbs, 0.3g fat per 100g.
const RICE: RecipeIngredient = {
  id: 'rice',
  name: 'Rice',
  unit: 'g',
  grams: 150,
  per100g: { calories: 130, protein: 2.7, carbs: 28, fat: 0.3 },
};
// 2 eggs, each 78 kcal, 6.3g protein, 0.4g carbs, 5.3g fat.
const EGGS: RecipeIngredient = {
  id: 'eggs',
  name: 'Eggs',
  unit: 'piece',
  pieces: 2,
  pieceWeightG: 55,
  perPiece: { calories: 78, protein: 6.3, carbs: 0.4, fat: 5.3 },
};
// 0.5 avocado, 160 kcal, 2g protein, 8.6g carbs, 14.6g fat per whole avocado.
const AVOCADO: RecipeIngredient = {
  id: 'avocado',
  name: 'Avocado',
  unit: 'piece',
  pieces: 0.5,
  pieceWeightG: 100,
  perPiece: { calories: 160, protein: 2, carbs: 8.6, fat: 14.6 },
};

// Hand-computed decimal values compared field-by-field with toBeCloseTo —
// a plain toEqual on the whole object is unsafe here because e.g.
// 2.7 * 1.5 === 4.050000000000001 in IEEE-754, not the decimal 4.05.
function expectNutritionCloseTo(actual: Nutrition, expected: Nutrition): void {
  expect(actual.calories).toBeCloseTo(expected.calories, 9);
  expect(actual.protein).toBeCloseTo(expected.protein, 9);
  expect(actual.carbs).toBeCloseTo(expected.carbs, 9);
  expect(actual.fat).toBeCloseTo(expected.fat, 9);
}

describe('ingredientNutrition', () => {
  it('scales a g-unit ingredient by grams/100 (hand-computed)', () => {
    // 150/100 = 1.5 -> 130*1.5=195, 2.7*1.5=4.05, 28*1.5=42, 0.3*1.5=0.45
    expectNutritionCloseTo(ingredientNutrition(RICE), { calories: 195, protein: 4.05, carbs: 42, fat: 0.45 });
  });

  it('scales a piece-unit ingredient by pieces (hand-computed)', () => {
    // 78*2=156, 6.3*2=12.6, 0.4*2=0.8, 5.3*2=10.6
    expectNutritionCloseTo(ingredientNutrition(EGGS), { calories: 156, protein: 12.6, carbs: 0.8, fat: 10.6 });
  });

  it('handles a fractional piece count (0.5)', () => {
    // 160*0.5=80, 2*0.5=1, 8.6*0.5=4.3, 14.6*0.5=7.3
    expectNutritionCloseTo(ingredientNutrition(AVOCADO), { calories: 80, protein: 1, carbs: 4.3, fat: 7.3 });
  });
});

describe('recipeTotals', () => {
  it('sums rice + eggs with no intermediate rounding (hand-computed)', () => {
    // calories: 195+156=351; protein: 4.05+12.6=16.65; carbs: 42+0.8=42.8; fat: 0.45+10.6=11.05
    expectNutritionCloseTo(recipeTotals([RICE, EGGS]), { calories: 351, protein: 16.65, carbs: 42.8, fat: 11.05 });
  });

  it('returns all-zero totals for an empty ingredient list', () => {
    expect(recipeTotals([])).toEqual({ calories: 0, protein: 0, carbs: 0, fat: 0 });
  });
});

describe('perServing', () => {
  const totals: Nutrition = { calories: 351, protein: 16.65, carbs: 42.8, fat: 11.05 };

  it('divides by servings = 1 (identity)', () => {
    expectNutritionCloseTo(perServing(totals, 1), totals);
  });

  it('divides by servings = 4 (hand-computed)', () => {
    // 351/4=87.75; 16.65/4=4.1625; 42.8/4=10.7; 11.05/4=2.7625
    expectNutritionCloseTo(perServing(totals, 4), { calories: 87.75, protein: 4.1625, carbs: 10.7, fat: 2.7625 });
  });
});

describe('portionForLog', () => {
  // Rice+eggs+avocado totals (servings=1), portion fractions 0.5 / 1 / 2.
  // totals: calories 195+156+80=431; protein 4.05+12.6+1=17.65;
  //         carbs 42+0.8+4.3=47.1; fat 0.45+10.6+7.3=18.35
  const totals = recipeTotals([RICE, EGGS, AVOCADO]);
  const perServingValues = perServing(totals, 1);

  it('rounds to whole numbers for a 1x portion (hand-computed)', () => {
    expect(portionForLog(perServingValues, 1)).toEqual({ calories: 431, protein: 18, carbs: 47, fat: 18 });
  });

  it('rounds to whole numbers for a 0.5x portion (hand-computed)', () => {
    // 431*0.5=215.5->216; 17.65*0.5=8.825->9; 47.1*0.5=23.55->24; 18.35*0.5=9.175->9
    expect(portionForLog(perServingValues, 0.5)).toEqual({ calories: 216, protein: 9, carbs: 24, fat: 9 });
  });

  it('rounds to whole numbers for a 2x portion (hand-computed)', () => {
    // 431*2=862; 17.65*2=35.3->35; 47.1*2=94.2->94; 18.35*2=36.7->37
    expect(portionForLog(perServingValues, 2)).toEqual({ calories: 862, protein: 35, carbs: 94, fat: 37 });
  });

  it('divides across 4 servings before scaling by portions (hand-computed)', () => {
    const perServing4 = perServing(totals, 4);
    // perServing4: calories 107.75; protein 4.4125; carbs 11.775; fat 4.5875
    // x1: round(107.75)=108, round(4.4125)=4, round(11.775)=12, round(4.5875)=5
    expect(portionForLog(perServing4, 1)).toEqual({ calories: 108, protein: 4, carbs: 12, fat: 5 });
  });
});

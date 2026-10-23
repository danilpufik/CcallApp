import {
  buildIngredientFromPer100g,
  buildIngredientFromRecentEntry,
  isValidGrams,
  isValidIngredientName,
  isValidPer100gInput,
  isValidPieceWeight,
  isValidPieces,
  normalizeIngredientName,
} from './ingredient-form';

describe('isValidIngredientName', () => {
  it('accepts a 1-character name', () => expect(isValidIngredientName('x')).toBe(true));
  it('accepts an 80-character name', () => expect(isValidIngredientName('a'.repeat(80))).toBe(true));
  it('rejects an 81-character name', () => expect(isValidIngredientName('a'.repeat(81))).toBe(false));
  it('rejects an empty/whitespace-only name', () => expect(isValidIngredientName('   ')).toBe(false));
});

describe('isValidGrams', () => {
  it('accepts the lower bound (1)', () => expect(isValidGrams(1)).toBe(true));
  it('accepts the upper bound (5000)', () => expect(isValidGrams(5000)).toBe(true));
  it('rejects 0', () => expect(isValidGrams(0)).toBe(false));
  it('rejects 5001', () => expect(isValidGrams(5001)).toBe(false));
});

describe('isValidPieces', () => {
  it('accepts the lower bound (0.25)', () => expect(isValidPieces(0.25)).toBe(true));
  it('accepts the upper bound (100)', () => expect(isValidPieces(100)).toBe(true));
  it('accepts a value on the 0.25 step (2.75)', () => expect(isValidPieces(2.75)).toBe(true));
  it('rejects below the lower bound (0.2)', () => expect(isValidPieces(0.2)).toBe(false));
  it('rejects above the upper bound (100.25)', () => expect(isValidPieces(100.25)).toBe(false));
  it('rejects a value off the 0.25 step (1.3)', () => expect(isValidPieces(1.3)).toBe(false));
});

describe('isValidPieceWeight', () => {
  it('accepts the lower bound (1)', () => expect(isValidPieceWeight(1)).toBe(true));
  it('accepts the upper bound (2000)', () => expect(isValidPieceWeight(2000)).toBe(true));
  it('rejects 0', () => expect(isValidPieceWeight(0)).toBe(false));
  it('rejects 2001', () => expect(isValidPieceWeight(2001)).toBe(false));
});

describe('isValidPer100gInput', () => {
  const base = { calories: 100, protein: 10, carbs: 10, fat: 10 };
  it('accepts the calories upper bound (900)', () => expect(isValidPer100gInput({ ...base, calories: 900 })).toBe(true));
  it('rejects above the calories upper bound (901)', () => expect(isValidPer100gInput({ ...base, calories: 901 })).toBe(false));
  it('accepts the macro upper bound (100)', () => expect(isValidPer100gInput({ ...base, protein: 100 })).toBe(true));
  it('rejects above the macro upper bound (100.1)', () => expect(isValidPer100gInput({ ...base, fat: 100.1 })).toBe(false));
  it('rejects a negative value', () => expect(isValidPer100gInput({ ...base, carbs: -1 })).toBe(false));
});

describe('buildIngredientFromPer100g', () => {
  const per100g = { calories: 130, protein: 2.7, carbs: 28, fat: 0.3 };

  it('builds a g-unit ingredient unchanged (per100g rounded to 1 decimal)', () => {
    const ingredient = buildIngredientFromPer100g('id-1', 'Rice', per100g, { unit: 'g', grams: 150 });
    expect(ingredient).toEqual({ id: 'id-1', name: 'Rice', unit: 'g', grams: 150, per100g: { calories: 130, protein: 2.7, carbs: 28, fat: 0.3 } });
  });

  it('builds a piece-unit ingredient, computing perPiece from per100g x pieceWeightG/100 (hand-computed)', () => {
    // pieceWeightG=55 -> factor 0.55: 130*0.55=71.5, 2.7*0.55=1.485->1.5 (roundTo1), 28*0.55=15.4, 0.3*0.55=0.165->0.2
    const ingredient = buildIngredientFromPer100g('id-2', 'Egg', per100g, { unit: 'piece', pieces: 3, pieceWeightG: 55 });
    expect(ingredient).toEqual({
      id: 'id-2',
      name: 'Egg',
      unit: 'piece',
      pieces: 3,
      pieceWeightG: 55,
      perPiece: { calories: 71.5, protein: 1.5, carbs: 15.4, fat: 0.2 },
    });
  });

  it('rounds the stored per100g itself to 1 decimal, even for a g-unit ingredient', () => {
    const ingredient = buildIngredientFromPer100g('id-3', 'X', { calories: 130.26, protein: 2.74, carbs: 28, fat: 0.3 }, { unit: 'g', grams: 100 });
    expect(ingredient.unit).toBe('g');
    if (ingredient.unit === 'g') {
      expect(ingredient.per100g).toEqual({ calories: 130.3, protein: 2.7, carbs: 28, fat: 0.3 });
    }
  });
});

describe('buildIngredientFromRecentEntry', () => {
  it('stores the recorded absolute values as exactly 1 piece, with pieceWeightG null', () => {
    const ingredient = buildIngredientFromRecentEntry('id-4', 'Leftover soup', { calories: 220, protein_g: 8, carbs_g: 20, fat_g: 10 });
    expect(ingredient).toEqual({
      id: 'id-4',
      name: 'Leftover soup',
      unit: 'piece',
      pieces: 1,
      pieceWeightG: null,
      perPiece: { calories: 220, protein: 8, carbs: 20, fat: 10 },
    });
  });
});

describe('normalizeIngredientName', () => {
  it('trims whitespace', () => {
    expect(normalizeIngredientName('  Сир  ')).toBe('Сир');
  });

  it('truncates to the 80-char limit so the ingredient stays valid', () => {
    const long = 'а'.repeat(120);
    const result = normalizeIngredientName(long);
    expect(result).toHaveLength(80);
    expect(isValidIngredientName(result)).toBe(true);
  });

  it('returns an empty string for missing input', () => {
    expect(normalizeIngredientName(undefined)).toBe('');
    expect(normalizeIngredientName(null)).toBe('');
  });
});

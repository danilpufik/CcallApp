import { groupByMeal } from './meal-sections';
import type { FoodLog } from './use-today-food-logs';

function makeEntry(overrides: Partial<FoodLog> & Pick<FoodLog, 'id' | 'meal_type' | 'calories'>): FoodLog {
  return {
    user_id: 'u1',
    date: '2026-10-05',
    name: 'test',
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    created_at: '2026-10-05T00:00:00.000Z',
    ...overrides,
  };
}

describe('groupByMeal', () => {
  it('returns all 4 sections in order with 0 calories each for an empty array', () => {
    expect(groupByMeal([])).toEqual([
      { meal: 'breakfast', entries: [], calories: 0 },
      { meal: 'lunch', entries: [], calories: 0 },
      { meal: 'dinner', entries: [], calories: 0 },
      { meal: 'snack', entries: [], calories: 0 },
    ]);
  });

  it('groups mixed entries into the right sections and sums calories per section', () => {
    const breakfast1 = makeEntry({ id: 'b1', meal_type: 'breakfast', calories: 200 });
    const breakfast2 = makeEntry({ id: 'b2', meal_type: 'breakfast', calories: 150 });
    const lunch1 = makeEntry({ id: 'l1', meal_type: 'lunch', calories: 500 });
    const snack1 = makeEntry({ id: 's1', meal_type: 'snack', calories: 80 });

    const result = groupByMeal([breakfast1, lunch1, breakfast2, snack1]);

    expect(result).toEqual([
      { meal: 'breakfast', entries: [breakfast1, breakfast2], calories: 350 },
      { meal: 'lunch', entries: [lunch1], calories: 500 },
      { meal: 'dinner', entries: [], calories: 0 },
      { meal: 'snack', entries: [snack1], calories: 80 },
    ]);
  });

  it('preserves the original relative order of entries within a section', () => {
    const first = makeEntry({ id: 'first', meal_type: 'dinner', calories: 100 });
    const second = makeEntry({ id: 'second', meal_type: 'dinner', calories: 200 });
    const third = makeEntry({ id: 'third', meal_type: 'dinner', calories: 300 });

    const result = groupByMeal([third, first, second]);
    const dinnerSection = result.find((section) => section.meal === 'dinner')!;

    expect(dinnerSection.entries.map((entry) => entry.id)).toEqual(['third', 'first', 'second']);
  });
});

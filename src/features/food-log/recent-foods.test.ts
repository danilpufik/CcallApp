import { dedupeRecentFoods } from './recent-foods';
import type { FoodLog } from './use-today-food-logs';

function log(overrides: Partial<FoodLog>): FoodLog {
  return {
    id: 'id',
    user_id: 'u1',
    date: '2026-01-01',
    meal_type: 'breakfast',
    name: 'Oatmeal',
    calories: 200,
    protein_g: 10,
    carbs_g: 30,
    fat_g: 5,
    created_at: '2026-01-01T08:00:00.000Z',
    ...overrides,
  };
}

describe('dedupeRecentFoods', () => {
  it('keeps the newest-first order for distinct entries', () => {
    const newest = log({ id: 'a', name: 'Toast', created_at: '2026-01-03T00:00:00.000Z' });
    const older = log({ id: 'b', name: 'Oatmeal', created_at: '2026-01-02T00:00:00.000Z' });
    const oldest = log({ id: 'c', name: 'Yogurt', created_at: '2026-01-01T00:00:00.000Z' });
    expect(dedupeRecentFoods([newest, older, oldest], 20).map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });

  it('collapses duplicates (same name/macros), keeping only the newest occurrence', () => {
    const newer = log({ id: 'a', created_at: '2026-01-02T00:00:00.000Z' });
    const older = log({ id: 'b', created_at: '2026-01-01T00:00:00.000Z' });
    expect(dedupeRecentFoods([newer, older], 20)).toEqual([newer]);
  });

  it('treats a name differing only by case/whitespace as the same entry', () => {
    const newer = log({ id: 'a', name: '  Oatmeal  ' });
    const older = log({ id: 'b', name: 'oatmeal' });
    expect(dedupeRecentFoods([newer, older], 20)).toEqual([newer]);
  });

  it('keeps different portions of the same food (different macros) as separate entries', () => {
    const small = log({ id: 'a', calories: 100, protein_g: 5, carbs_g: 15, fat_g: 2 });
    const large = log({ id: 'b', calories: 200, protein_g: 10, carbs_g: 30, fat_g: 5 });
    expect(dedupeRecentFoods([small, large], 20).map((e) => e.id)).toEqual(['a', 'b']);
  });

  it('respects the limit', () => {
    const entries = Array.from({ length: 30 }, (_, i) => log({ id: String(i), name: `Food ${i}` }));
    expect(dedupeRecentFoods(entries, 20)).toHaveLength(20);
  });
});

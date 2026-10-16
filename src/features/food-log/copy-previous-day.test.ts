import { mapEntriesForCopy } from './copy-previous-day';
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

describe('mapEntriesForCopy', () => {
  it('maps each entry to a NewFoodLog, dropping id/date/user_id/created_at', () => {
    const entries = [log({ id: 'a' })];
    expect(mapEntriesForCopy(entries, 50)).toEqual([
      { meal_type: 'breakfast', name: 'Oatmeal', calories: 200, protein_g: 10, carbs_g: 30, fat_g: 5 },
    ]);
  });

  it('preserves input order', () => {
    const entries = [log({ id: 'a', name: 'First' }), log({ id: 'b', name: 'Second' }), log({ id: 'c', name: 'Third' })];
    expect(mapEntriesForCopy(entries, 50).map((e) => e.name)).toEqual(['First', 'Second', 'Third']);
  });

  it('truncates to the given limit', () => {
    const entries = Array.from({ length: 60 }, (_, i) => log({ id: String(i), name: `Food ${i}` }));
    expect(mapEntriesForCopy(entries, 50)).toHaveLength(50);
  });

  it('keeps the first `limit` entries, not the last', () => {
    const entries = Array.from({ length: 60 }, (_, i) => log({ id: String(i), name: `Food ${i}` }));
    expect(mapEntriesForCopy(entries, 50)[0].name).toBe('Food 0');
  });
});

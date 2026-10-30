import { parseWorkoutRow, totalBurned } from './workout-types';
import type { WorkoutLog } from './workout-types';

const BASE_ROW = {
  id: 'w1',
  user_id: 'u1',
  date: '2026-10-28',
  activity_key: 'running',
  duration_min: 30,
  calories_burned: 280,
  weight_kg_used: 70,
  created_at: '2026-10-28T08:00:00.000Z',
};

describe('parseWorkoutRow', () => {
  it('parses a well-formed row', () => {
    expect(parseWorkoutRow(BASE_ROW)).toEqual({
      id: 'w1',
      user_id: 'u1',
      date: '2026-10-28',
      activity_key: 'running',
      duration_min: 30,
      calories_burned: 280,
      weight_kg_used: 70,
      created_at: '2026-10-28T08:00:00.000Z',
    });
  });

  it('accepts weight_kg_used: null', () => {
    const row = parseWorkoutRow({ ...BASE_ROW, weight_kg_used: null });
    expect(row?.weight_kg_used).toBeNull();
  });

  it('coerces a string duration_min/calories_burned (PostgREST numeric-as-string)', () => {
    const row = parseWorkoutRow({ ...BASE_ROW, duration_min: '45', calories_burned: '400' });
    expect(row).toMatchObject({ duration_min: 45, calories_burned: 400 });
  });

  it('coerces a string weight_kg_used', () => {
    const row = parseWorkoutRow({ ...BASE_ROW, weight_kg_used: '72.5' });
    expect(row?.weight_kg_used).toBe(72.5);
  });

  it('rejects the whole row for an invalid date', () => {
    expect(parseWorkoutRow({ ...BASE_ROW, date: '28/10/2026' })).toBeNull();
  });

  it('rejects the whole row for duration_min out of the 1-1440 range', () => {
    expect(parseWorkoutRow({ ...BASE_ROW, duration_min: 0 })).toBeNull();
    expect(parseWorkoutRow({ ...BASE_ROW, duration_min: 1441 })).toBeNull();
  });

  it('rejects the whole row for calories_burned out of the 0-10000 range', () => {
    expect(parseWorkoutRow({ ...BASE_ROW, calories_burned: -1 })).toBeNull();
    expect(parseWorkoutRow({ ...BASE_ROW, calories_burned: 10001 })).toBeNull();
  });

  it('rejects the whole row for an out-of-range weight_kg_used', () => {
    expect(parseWorkoutRow({ ...BASE_ROW, weight_kg_used: 0 })).toBeNull();
    expect(parseWorkoutRow({ ...BASE_ROW, weight_kg_used: 700 })).toBeNull();
  });

  it('rejects the whole row for an empty activity_key', () => {
    expect(parseWorkoutRow({ ...BASE_ROW, activity_key: '' })).toBeNull();
  });

  it('accepts an activity_key not in the current catalog (forward/backward compatible)', () => {
    const row = parseWorkoutRow({ ...BASE_ROW, activity_key: 'some_future_activity' });
    expect(row?.activity_key).toBe('some_future_activity');
  });

  it('rejects a non-object input', () => {
    expect(parseWorkoutRow(null)).toBeNull();
    expect(parseWorkoutRow('row')).toBeNull();
  });
});

describe('totalBurned', () => {
  function makeLog(calories: number): WorkoutLog {
    return { ...BASE_ROW, id: `w-${calories}`, calories_burned: calories };
  }

  it('sums calories_burned across logs', () => {
    expect(totalBurned([makeLog(200), makeLog(150)])).toBe(350);
  });

  it('returns 0 for an empty list', () => {
    expect(totalBurned([])).toBe(0);
  });
});

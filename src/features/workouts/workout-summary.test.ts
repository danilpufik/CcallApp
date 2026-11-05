import { summarizeWorkouts } from './workout-summary';
import type { WorkoutLog } from './workout-types';

function makeLog(overrides: Partial<WorkoutLog> & Pick<WorkoutLog, 'id' | 'activity_key' | 'duration_min' | 'calories_burned'>): WorkoutLog {
  return {
    user_id: 'u1',
    date: '2026-10-05',
    weight_kg_used: null,
    created_at: '2026-10-05T00:00:00.000Z',
    ...overrides,
  };
}

describe('summarizeWorkouts', () => {
  it('returns burned 0, first null, extraCount 0 for an empty list', () => {
    expect(summarizeWorkouts([])).toEqual({ burned: 0, first: null, extraCount: 0 });
  });

  it('returns the single entry as first with extraCount 0', () => {
    const log = makeLog({ id: 'a', activity_key: 'running', duration_min: 30, calories_burned: 280 });
    expect(summarizeWorkouts([log])).toEqual({
      burned: 280,
      first: { activityKey: 'running', durationMin: 30 },
      extraCount: 0,
    });
  });

  it('sums calories across multiple entries and reports extraCount = length - 1', () => {
    const log1 = makeLog({ id: 'a', activity_key: 'running', duration_min: 30, calories_burned: 280 });
    const log2 = makeLog({ id: 'b', activity_key: 'yoga', duration_min: 45, calories_burned: 60 });
    const log3 = makeLog({ id: 'c', activity_key: 'cycling', duration_min: 20, calories_burned: 140 });
    expect(summarizeWorkouts([log1, log2, log3])).toEqual({
      burned: 480,
      first: { activityKey: 'running', durationMin: 30 },
      extraCount: 2,
    });
  });
});

import { applyWorkoutAdd, applyWorkoutDelete, workoutScopeId } from './workout-mutations';
import type { WorkoutLog } from './workout-types';

// workout-mutations.ts also imports '@/lib/supabase' for
// registerWorkoutMutationDefaults's mutationFn (not exercised by these
// pure-function tests) — mocked so this test doesn't have to load the real
// module's AsyncStorage/native import, same convention as
// water-log-mutations.test.ts.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const SAMPLE: WorkoutLog = {
  id: 'a',
  user_id: 'u1',
  date: '2026-10-28',
  activity_key: 'running',
  duration_min: 30,
  calories_burned: 280,
  weight_kg_used: 70,
  created_at: '2026-10-28T08:00:00.000Z',
};

describe('workoutScopeId', () => {
  it('builds a stable id from userId and date', () => {
    expect(workoutScopeId('u1', '2026-10-28')).toBe('workouts:u1:2026-10-28');
  });
});

describe('applyWorkoutAdd', () => {
  it('appends the new entry to an empty list', () => {
    expect(applyWorkoutAdd([], SAMPLE)).toEqual([SAMPLE]);
  });

  it('appends without disturbing existing entries', () => {
    const other: WorkoutLog = { ...SAMPLE, id: 'b', activity_key: 'walking' };
    expect(applyWorkoutAdd([other], SAMPLE)).toEqual([other, SAMPLE]);
  });
});

describe('applyWorkoutDelete', () => {
  it('removes the matching entry', () => {
    expect(applyWorkoutDelete([SAMPLE], 'a')).toEqual([]);
  });

  it('leaves the list unchanged if no entry matches the id', () => {
    expect(applyWorkoutDelete([SAMPLE], 'missing')).toEqual([SAMPLE]);
  });
});

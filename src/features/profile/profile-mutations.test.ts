import { mergeProfilePatch, profileScopeId } from './profile-mutations';
import type { Profile } from './use-profile';

// profile-mutations.ts also imports '@/lib/supabase' for
// registerProfileMutationDefaults's mutationFn (not exercised by these
// pure-function tests) — mocked (and hoisted above these imports by Jest's
// babel transform regardless of this placement) so this test doesn't have
// to load the real module's AsyncStorage/native import.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const PROFILE: Profile = {
  id: 'u1',
  age: 30,
  sex: 'male',
  height_cm: 180,
  weight_kg: 80,
  goal_weight_kg: 75,
  timeframe_weeks: 10,
  activity_level: 'moderate',
  units_preference: 'metric',
  daily_calorie_target: 2200,
  daily_protein_g: 150,
  daily_carbs_g: 220,
  daily_fat_g: 70,
  created_at: '2026-01-01T00:00:00.000Z',
};

describe('profileScopeId', () => {
  it('builds a stable id from userId', () => {
    expect(profileScopeId('u1')).toBe('profile:u1');
  });
});

describe('mergeProfilePatch', () => {
  it('merges the patch onto the existing profile', () => {
    expect(mergeProfilePatch(PROFILE, { goal_weight_kg: 70, daily_calorie_target: 2000 })).toEqual({
      ...PROFILE,
      goal_weight_kg: 70,
      daily_calorie_target: 2000,
    });
  });

  it('returns undefined unchanged when there is no cached profile yet', () => {
    expect(mergeProfilePatch(undefined, { goal_weight_kg: 70 })).toBeUndefined();
  });
});

import { applyWaterLogAdd, applyWaterLogDelete, waterScopeId } from './water-log-mutations';
import type { WaterLog } from './use-water-logs';

// water-log-mutations.ts also imports '@/lib/supabase' for
// registerWaterMutationDefaults's mutationFn (not exercised by these
// pure-function tests) — mocked (and hoisted above these imports by Jest's
// babel transform regardless of this placement) so this test doesn't have
// to load the real module's AsyncStorage/native import.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const SAMPLE: WaterLog = {
  id: 'a',
  user_id: 'u1',
  date: '2026-01-01',
  amount_ml: 250,
  created_at: '2026-01-01T08:00:00.000Z',
};

describe('waterScopeId', () => {
  it('builds a stable id from userId and date', () => {
    expect(waterScopeId('u1', '2026-01-01')).toBe('water:u1:2026-01-01');
  });
});

describe('applyWaterLogAdd', () => {
  it('appends the new entry to an empty list', () => {
    expect(applyWaterLogAdd([], SAMPLE)).toEqual([SAMPLE]);
  });

  it('appends without disturbing existing entries', () => {
    const other: WaterLog = { ...SAMPLE, id: 'b', amount_ml: 500 };
    expect(applyWaterLogAdd([other], SAMPLE)).toEqual([other, SAMPLE]);
  });
});

describe('applyWaterLogDelete', () => {
  it('removes the matching entry', () => {
    expect(applyWaterLogDelete([SAMPLE], 'a')).toEqual([]);
  });

  it('leaves the list unchanged if no entry matches the id', () => {
    expect(applyWaterLogDelete([SAMPLE], 'missing')).toEqual([SAMPLE]);
  });
});

import { QueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import {
  WEIGHT_LOG_KEY,
  applyWeightUpsert,
  buildWeightLogVariables,
  registerWeightLogMutationDefaults,
  weightScopeId,
} from './weight-log-mutations';
import type { WeightLog } from './use-weight-logs';

// weight-log-mutations.ts also imports '@/lib/supabase' for
// registerWeightLogMutationDefaults's mutationFn — mocked with an explicit
// factory (and hoisted above these imports by Jest's babel transform
// regardless of this placement) so this test doesn't have to load the real
// module's AsyncStorage/native import.
jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));

const EXISTING: WeightLog = {
  id: 'w1',
  user_id: 'u1',
  date: '2026-01-01',
  weight_kg: 70,
  created_at: '2026-01-01T08:00:00.000Z',
};

describe('weightScopeId', () => {
  it('builds a stable id from userId', () => {
    expect(weightScopeId('u1')).toBe('weight:u1');
  });
});

describe('applyWeightUpsert', () => {
  it('inserts into an empty list', () => {
    const result = applyWeightUpsert([], 'u1', '2026-01-02', 71);
    expect(result).toEqual([
      { id: 'optimistic:2026-01-02', user_id: 'u1', date: '2026-01-02', weight_kg: 71, created_at: expect.any(String) },
    ]);
  });

  it('replaces the entry for an existing date, keeping its id and created_at', () => {
    const result = applyWeightUpsert([EXISTING], 'u1', '2026-01-01', 72);
    expect(result).toEqual([{ ...EXISTING, weight_kg: 72 }]);
  });

  it('inserts a new date while keeping ascending date order', () => {
    const earlier: WeightLog = { ...EXISTING, id: 'w0', date: '2025-12-30' };
    const result = applyWeightUpsert([EXISTING], 'u1', '2025-12-30', 69);
    // same effect as inserting `earlier` before EXISTING, just via upsert
    expect(result.map((entry) => entry.date)).toEqual([earlier.date, EXISTING.date]);
  });

  it('keeps entries sorted ascending when the new date falls after existing ones', () => {
    const result = applyWeightUpsert([EXISTING], 'u1', '2026-01-05', 73);
    expect(result.map((entry) => entry.date)).toEqual(['2026-01-01', '2026-01-05']);
  });
});

describe('buildWeightLogVariables', () => {
  it('captures the current local date at call time when no date is given', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 0, 1, 23, 59, 0));
    expect(buildWeightLogVariables('u1', 70)).toEqual({ userId: 'u1', date: '2026-01-01', weightKg: 70 });
    jest.useRealTimers();
  });

  it('uses the given date instead of today when one is explicitly passed (a past-date entry)', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 0, 5));
    expect(buildWeightLogVariables('u1', 70, '2026-01-01')).toEqual({ userId: 'u1', date: '2026-01-01', weightKg: 70 });
    jest.useRealTimers();
  });
});

describe('optimistic update applies to every cached days-variant (item 4: not just 90)', () => {
  it('updates a 7-day AND a 90-day cached ["weight-logs", userId, days] query simultaneously', async () => {
    const upsertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ upsert: upsertMock });

    const client = new QueryClient({
      defaultOptions: { queries: { gcTime: Infinity }, mutations: { networkMode: 'online', gcTime: Infinity } },
    });
    registerWeightLogMutationDefaults(client);
    client.setQueryData(['weight-logs', 'u1', 7], [EXISTING]);
    client.setQueryData(['weight-logs', 'u1', 90], [EXISTING]);

    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: WEIGHT_LOG_KEY, scope: { id: weightScopeId('u1') } });
    await mutation.execute({ userId: 'u1', date: '2026-01-02', weightKg: 71 });

    const expected = [EXISTING, expect.objectContaining({ date: '2026-01-02', weight_kg: 71 })];
    expect(client.getQueryData(['weight-logs', 'u1', 7])).toEqual(expected);
    expect(client.getQueryData(['weight-logs', 'u1', 90])).toEqual(expected);
  });
});

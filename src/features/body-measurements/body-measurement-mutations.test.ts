import { QueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import {
  BODY_MEASUREMENT_UPSERT_KEY,
  applyBodyMeasurementDelete,
  applyBodyMeasurementUpsert,
  bodyMeasurementScopeId,
  registerBodyMeasurementMutationDefaults,
} from './body-measurement-mutations';
import type { BodyMeasurement } from './use-body-measurements';

// Mocked with an explicit factory (hoisted above these imports by Jest's
// babel transform regardless of placement) so this test doesn't have to
// load the real module's AsyncStorage/native import — see
// weight-log-mutations.test.ts for the same rationale.
jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));

const EXISTING: BodyMeasurement = {
  id: 'm1',
  user_id: 'u1',
  date: '2026-11-08',
  waist_cm: 80,
  hips_cm: 95,
  chest_cm: null,
  created_at: '2026-11-08T08:00:00.000Z',
};

describe('bodyMeasurementScopeId', () => {
  it('builds a stable id from userId', () => {
    expect(bodyMeasurementScopeId('u1')).toBe('body-measurements:u1');
  });
});

describe('applyBodyMeasurementUpsert', () => {
  it('inserts into an empty list', () => {
    const result = applyBodyMeasurementUpsert([], 'u1', '2026-11-09', 81, null, null);
    expect(result).toEqual([
      { id: 'optimistic:2026-11-09', user_id: 'u1', date: '2026-11-09', waist_cm: 81, hips_cm: null, chest_cm: null, created_at: expect.any(String) },
    ]);
  });

  it('replaces the entry for an existing date, keeping its id and created_at', () => {
    const result = applyBodyMeasurementUpsert([EXISTING], 'u1', '2026-11-08', 82, 96, 100);
    expect(result).toEqual([{ ...EXISTING, waist_cm: 82, hips_cm: 96, chest_cm: 100 }]);
  });

  it('keeps entries sorted ascending when the new date falls before existing ones', () => {
    const result = applyBodyMeasurementUpsert([EXISTING], 'u1', '2026-11-01', 79, null, null);
    expect(result.map((entry) => entry.date)).toEqual(['2026-11-01', '2026-11-08']);
  });

  it('keeps entries sorted ascending when the new date falls after existing ones', () => {
    const result = applyBodyMeasurementUpsert([EXISTING], 'u1', '2026-11-15', 83, null, null);
    expect(result.map((entry) => entry.date)).toEqual(['2026-11-08', '2026-11-15']);
  });
});

describe('applyBodyMeasurementDelete', () => {
  it('removes the entry with the matching id', () => {
    expect(applyBodyMeasurementDelete([EXISTING], 'm1')).toEqual([]);
  });

  it('leaves the list unchanged when the id is not found', () => {
    expect(applyBodyMeasurementDelete([EXISTING], 'missing')).toEqual([EXISTING]);
  });
});

describe('optimistic update applies to every cached days-variant (not just one window)', () => {
  it('updates a 30-day AND a 90-day cached ["body-measurements", userId, days] query simultaneously', async () => {
    const upsertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ upsert: upsertMock });

    const client = new QueryClient({
      defaultOptions: { queries: { gcTime: Infinity }, mutations: { networkMode: 'online', gcTime: Infinity } },
    });
    registerBodyMeasurementMutationDefaults(client);
    client.setQueryData(['body-measurements', 'u1', 30], [EXISTING]);
    client.setQueryData(['body-measurements', 'u1', 90], [EXISTING]);

    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: BODY_MEASUREMENT_UPSERT_KEY, scope: { id: bodyMeasurementScopeId('u1') } });
    await mutation.execute({ userId: 'u1', date: '2026-11-09', waistCm: 81, hipsCm: null, chestCm: null });

    const expected = [EXISTING, expect.objectContaining({ date: '2026-11-09', waist_cm: 81 })];
    expect(client.getQueryData(['body-measurements', 'u1', 30])).toEqual(expected);
    expect(client.getQueryData(['body-measurements', 'u1', 90])).toEqual(expected);
  });
});

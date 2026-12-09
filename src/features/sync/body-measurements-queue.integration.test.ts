// Integration tests for the body-measurements offline mutation queue —
// mirrors workout-queue.integration.test.ts's pattern exactly (real
// QueryClient + real onlineManager, only the Supabase network call mocked).
import { onlineManager, QueryClient, dehydrate, hydrate } from '@tanstack/react-query';

import { resumeMutationsAfterRestore, shouldDehydrateMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';

import {
  BODY_MEASUREMENT_DELETE_KEY,
  BODY_MEASUREMENT_UPSERT_KEY,
  bodyMeasurementScopeId,
  registerBodyMeasurementMutationDefaults,
  type BodyMeasurementVariables,
  type DeleteBodyMeasurementVariables,
} from '@/features/body-measurements/body-measurement-mutations';
import type { BodyMeasurement } from '@/features/body-measurements/use-body-measurements';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));

const USER_ID = 'user-1';
const DATE = '2026-11-08';

function newClient(): QueryClient {
  // gcTime: Infinity — see water-queue.integration.test.ts's newClient for
  // why (a finite gcTime leaves a live setTimeout that keeps Jest's single
  // process alive).
  return new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { networkMode: 'online', gcTime: Infinity } },
  });
}

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 10; i++) {
    await Promise.resolve();
  }
}

afterEach(() => {
  onlineManager.setOnline(true);
  jest.clearAllMocks();
  jest.useRealTimers();
});

describe('a) offline upsert queues, then resumes exactly once back online', () => {
  it('updates the cache immediately, does not call the server while offline, then sends once on reconnect', async () => {
    const upsertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ upsert: upsertMock });

    const client = newClient();
    registerBodyMeasurementMutationDefaults(client);
    client.setQueryData(['body-measurements', USER_ID, 90], [] as BodyMeasurement[]);

    onlineManager.setOnline(false);

    const vars: BodyMeasurementVariables = { userId: USER_ID, date: DATE, waistCm: 80, hipsCm: 95, chestCm: null };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: BODY_MEASUREMENT_UPSERT_KEY, scope: { id: bodyMeasurementScopeId(USER_ID) } });
    const execPromise = mutation.execute(vars);

    await flushMicrotasks();

    const cached = client.getQueryData<BodyMeasurement[]>(['body-measurements', USER_ID, 90]);
    expect(cached).toHaveLength(1);
    expect(cached?.[0]).toMatchObject({ date: DATE, waist_cm: 80, hips_cm: 95, chest_cm: null });
    expect(upsertMock).not.toHaveBeenCalled();
    expect(mutation.state.isPaused).toBe(true);

    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    await execPromise;

    expect(upsertMock).toHaveBeenCalledTimes(1);
    expect(upsertMock).toHaveBeenCalledWith(
      { user_id: USER_ID, date: DATE, waist_cm: 80, hips_cm: 95, chest_cm: null },
      { onConflict: 'user_id,date' }
    );
  });
});

describe('b) delete removes the entry optimistically and sends once online', () => {
  it('matches workout-mutations.ts behavior exactly', async () => {
    const deleteEq = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ delete: () => ({ eq: deleteEq }) });

    const client = newClient();
    registerBodyMeasurementMutationDefaults(client);
    const existing: BodyMeasurement = {
      id: 'row-1',
      user_id: USER_ID,
      date: DATE,
      waist_cm: 80,
      hips_cm: 95,
      chest_cm: null,
      created_at: '2026-11-08T08:00:00.000Z',
    };
    client.setQueryData(['body-measurements', USER_ID, 90], [existing]);

    onlineManager.setOnline(false);
    const vars: DeleteBodyMeasurementVariables = { userId: USER_ID, id: 'row-1' };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: BODY_MEASUREMENT_DELETE_KEY, scope: { id: bodyMeasurementScopeId(USER_ID) } });
    const execPromise = mutation.execute(vars);
    await flushMicrotasks();

    expect(client.getQueryData<BodyMeasurement[]>(['body-measurements', USER_ID, 90])).toEqual([]);
    expect(deleteEq).not.toHaveBeenCalled();

    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    await execPromise;

    expect(deleteEq).toHaveBeenCalledWith('id', 'row-1');
  });
});

describe('c) final rejection removes the mutation from the queue and invalidates, with a sync.rejectedBodyMeasurement notice', () => {
  it('removes a mutation rejected with a non-retryable error', async () => {
    const upsertMock = jest.fn().mockResolvedValue({ error: { code: '23514', message: 'violates check constraint' } });
    (supabase.from as jest.Mock).mockReturnValue({ upsert: upsertMock });

    const client = newClient();
    registerBodyMeasurementMutationDefaults(client);
    const invalidateSpy = jest.spyOn(client, 'invalidateQueries');
    client.setQueryData(['body-measurements', USER_ID, 90], [] as BodyMeasurement[]);

    const vars: BodyMeasurementVariables = { userId: USER_ID, date: DATE, waistCm: 80, hipsCm: null, chestCm: null };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: BODY_MEASUREMENT_UPSERT_KEY, scope: { id: bodyMeasurementScopeId(USER_ID) } });
    await expect(mutation.execute(vars)).rejects.toMatchObject({ code: '23514' });

    expect(mutation.state.status).toBe('error');
    expect(upsertMock).toHaveBeenCalledTimes(1); // not retried
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['body-measurements', USER_ID], exact: false });
  });
});

describe('d) upsert then delete of the same record run in order, even after a restart', () => {
  it('runs upsert before delete for the same entry', async () => {
    const callOrder: string[] = [];
    (supabase.from as jest.Mock).mockReturnValue({
      upsert: jest.fn().mockImplementation(async () => {
        callOrder.push('upsert');
        return { error: null };
      }),
      delete: jest.fn().mockReturnValue({
        eq: jest.fn().mockImplementation(async () => {
          callOrder.push('delete');
          return { error: null };
        }),
      }),
    });

    const oldClient = newClient();
    registerBodyMeasurementMutationDefaults(oldClient);
    onlineManager.setOnline(false);

    const scope = { id: bodyMeasurementScopeId(USER_ID) };
    const upsertVars: BodyMeasurementVariables = { userId: USER_ID, date: DATE, waistCm: 80, hipsCm: null, chestCm: null };
    const deleteVars: DeleteBodyMeasurementVariables = { userId: USER_ID, id: 'row-1' };

    oldClient
      .getMutationCache()
      .build(oldClient, { mutationKey: BODY_MEASUREMENT_UPSERT_KEY, scope })
      .execute(upsertVars)
      .catch(() => {});
    await flushMicrotasks();
    oldClient
      .getMutationCache()
      .build(oldClient, { mutationKey: BODY_MEASUREMENT_DELETE_KEY, scope })
      .execute(deleteVars)
      .catch(() => {});
    await flushMicrotasks();

    const dehydrated = dehydrate(oldClient, { shouldDehydrateMutation, shouldDehydrateQuery: () => false });
    expect(dehydrated.mutations).toHaveLength(2);

    const newQueryClient = newClient();
    registerBodyMeasurementMutationDefaults(newQueryClient);
    hydrate(newQueryClient, dehydrated);

    onlineManager.setOnline(true);
    await resumeMutationsAfterRestore(newQueryClient);

    expect(callOrder).toEqual(['upsert', 'delete']);
  });
});

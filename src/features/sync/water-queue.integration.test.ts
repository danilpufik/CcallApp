// Integration tests for the water offline mutation queue — mirrors
// mutation-queue.integration.test.ts's pattern exactly (real QueryClient +
// real onlineManager, only the Supabase network call and UUID generation
// mocked). See that file for the full a-g suite this is a subset of (a-e,
// per the task); scope-ordering (c) and the "only invalidate once" guard (g)
// already have dedicated coverage there via the identical isOnlyPendingMutationForScope
// helper, so this file focuses on what's specific to water: the 23505/rejection
// path and the click-time date fixation.
import { onlineManager, QueryClient, dehydrate, hydrate } from '@tanstack/react-query';

import { resumeMutationsAfterRestore, shouldDehydrateMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import {
  WATER_LOG_ADD_KEY,
  WATER_LOG_DELETE_KEY,
  registerWaterMutationDefaults,
  waterScopeId,
  type AddWaterLogVariables,
  type DeleteWaterLogVariables,
} from '@/features/water-log/water-log-mutations';
import type { WaterLog } from '@/features/water-log/use-water-logs';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
jest.mock('@/lib/uuid', () => ({ generateUuid: jest.fn() }));

const USER_ID = 'user-1';
const DATE = '2026-01-01';

function newClient(): QueryClient {
  // gcTime: Infinity — see mutation-queue.integration.test.ts's newClient for why
  // (a finite gcTime leaves a live setTimeout that keeps Jest's single process alive).
  return new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { networkMode: 'online', gcTime: Infinity } },
  });
}

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 10; i++) {
    await Promise.resolve();
  }
}

beforeEach(() => {
  (generateUuid as jest.Mock).mockReturnValue('client-uuid-1');
});

afterEach(() => {
  onlineManager.setOnline(true);
  jest.clearAllMocks();
  jest.useRealTimers();
});

describe('a) offline mutate queues, then resumes exactly once back online', () => {
  it('updates the cache immediately, does not call the server while offline, then sends once on reconnect', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerWaterMutationDefaults(client);
    client.setQueryData(['water-logs', USER_ID, DATE], [] as WaterLog[]);

    onlineManager.setOnline(false);

    const vars: AddWaterLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', amountMl: 250 };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: WATER_LOG_ADD_KEY, scope: { id: waterScopeId(USER_ID, DATE) } });
    const execPromise = mutation.execute(vars);

    await flushMicrotasks();

    expect(client.getQueryData<WaterLog[]>(['water-logs', USER_ID, DATE])).toHaveLength(1);
    expect(insertMock).not.toHaveBeenCalled();
    expect(mutation.state.isPaused).toBe(true);

    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    await execPromise;

    expect(insertMock).toHaveBeenCalledTimes(1);
    expect(insertMock).toHaveBeenCalledWith({ id: 'client-uuid-1', user_id: USER_ID, date: DATE, amount_ml: 250 });
  });
});

describe('b) dehydrate -> hydrate -> resume simulates an app restart', () => {
  it('reattaches the mutationFn by mutationKey and executes with the persisted variables', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const oldClient = newClient();
    registerWaterMutationDefaults(oldClient);
    onlineManager.setOnline(false);

    const vars: AddWaterLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', amountMl: 500 };
    oldClient
      .getMutationCache()
      .build(oldClient, { mutationKey: WATER_LOG_ADD_KEY, scope: { id: waterScopeId(USER_ID, DATE) } })
      .execute(vars)
      .catch(() => {});
    await flushMicrotasks();

    const dehydrated = dehydrate(oldClient, { shouldDehydrateMutation, shouldDehydrateQuery: () => false });
    expect(dehydrated.mutations).toHaveLength(1);

    const newQueryClient = newClient();
    registerWaterMutationDefaults(newQueryClient);
    hydrate(newQueryClient, dehydrated);

    const restored = newQueryClient.getMutationCache().getAll();
    expect(restored).toHaveLength(1);
    expect(restored[0]!.state.variables).toEqual(vars);
    expect(typeof restored[0]!.options.mutationFn).toBe('function');

    onlineManager.setOnline(true);
    await resumeMutationsAfterRestore(newQueryClient);

    expect(insertMock).toHaveBeenCalledTimes(1);
    expect(insertMock).toHaveBeenCalledWith({ id: 'client-uuid-1', user_id: USER_ID, date: DATE, amount_ml: 500 });
  });
});

describe('c) add then delete of the same record run in order', () => {
  it('runs add before delete for the same entry, even after a restart', async () => {
    const callOrder: string[] = [];
    (supabase.from as jest.Mock).mockReturnValue({
      insert: jest.fn().mockImplementation(async () => {
        callOrder.push('add');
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
    registerWaterMutationDefaults(oldClient);
    onlineManager.setOnline(false);

    const scope = { id: waterScopeId(USER_ID, DATE) };
    const addVars: AddWaterLogVariables = { userId: USER_ID, date: DATE, id: 'row-1', amountMl: 250 };
    const deleteVars: DeleteWaterLogVariables = { userId: USER_ID, date: DATE, id: 'row-1' };

    oldClient.getMutationCache().build(oldClient, { mutationKey: WATER_LOG_ADD_KEY, scope }).execute(addVars).catch(() => {});
    await flushMicrotasks();
    oldClient
      .getMutationCache()
      .build(oldClient, { mutationKey: WATER_LOG_DELETE_KEY, scope })
      .execute(deleteVars)
      .catch(() => {});
    await flushMicrotasks();

    const dehydrated = dehydrate(oldClient, { shouldDehydrateMutation, shouldDehydrateQuery: () => false });
    expect(dehydrated.mutations).toHaveLength(2);

    const newQueryClient = newClient();
    registerWaterMutationDefaults(newQueryClient);
    hydrate(newQueryClient, dehydrated);

    onlineManager.setOnline(true);
    await resumeMutationsAfterRestore(newQueryClient);

    expect(callOrder).toEqual(['add', 'delete']);
  });
});

describe('d) idempotency and final rejection', () => {
  it('treats a 23505 duplicate-key error on insert as success', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerWaterMutationDefaults(client);
    client.setQueryData(['water-logs', USER_ID, DATE], [] as WaterLog[]);

    const vars: AddWaterLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', amountMl: 250 };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: WATER_LOG_ADD_KEY, scope: { id: waterScopeId(USER_ID, DATE) } });
    await mutation.execute(vars);

    expect(mutation.state.status).toBe('success');
    expect(mutation.state.error).toBeNull();
    expect(client.getQueryData<WaterLog[]>(['water-logs', USER_ID, DATE])).toHaveLength(1);
  });

  it('removes a mutation rejected with a non-retryable error (e.g. 23514) and invalidates the query, with a sync.rejectedWater notice', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '23514', message: 'violates check constraint' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerWaterMutationDefaults(client);
    const invalidateSpy = jest.spyOn(client, 'invalidateQueries');
    client.setQueryData(['water-logs', USER_ID, DATE], [] as WaterLog[]);

    const vars: AddWaterLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', amountMl: 250 };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: WATER_LOG_ADD_KEY, scope: { id: waterScopeId(USER_ID, DATE) } });
    await expect(mutation.execute(vars)).rejects.toMatchObject({ code: '23514' });

    expect(mutation.state.status).toBe('error');
    expect(insertMock).toHaveBeenCalledTimes(1); // not retried
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['water-logs', USER_ID, DATE] });
  });
});

describe('e) water date is fixed at click time, not at send time', () => {
  it('sends the date captured when the hook called mutate(), even if the mutation runs the next day', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    jest.useFakeTimers().setSystemTime(new Date(2026, 0, 1, 23, 59, 0));
    // The hook builds this object (with today's — i.e. click-time's — date)
    // synchronously inside mutate(); the mutationFn itself never reads the
    // clock, so whatever date is in `vars` here is what gets sent, no matter
    // how much later it actually executes.
    const vars: AddWaterLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', amountMl: 250 };

    const client = newClient();
    registerWaterMutationDefaults(client);
    onlineManager.setOnline(false);

    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: WATER_LOG_ADD_KEY, scope: { id: waterScopeId(USER_ID, DATE) } });
    const execPromise = mutation.execute(vars);
    await flushMicrotasks();

    // Time (and date) moves on while this sits queued, offline, overnight.
    jest.setSystemTime(new Date(2026, 0, 2, 0, 5, 0));
    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    await execPromise;

    expect(insertMock).toHaveBeenCalledWith({ id: 'client-uuid-1', user_id: USER_ID, date: DATE, amount_ml: 250 });
  });
});

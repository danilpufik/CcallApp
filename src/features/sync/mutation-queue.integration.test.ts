// Integration tests for the offline mutation queue (stage 2): a real
// QueryClient + a real onlineManager, with only the Supabase network calls
// and UUID generation mocked. query-core itself runs fine in plain Node.
import { onlineManager, QueryClient, dehydrate, hydrate } from '@tanstack/react-query';

import { resumeMutationsAfterRestore, shouldDehydrateMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import {
  FOOD_LOG_ADD_KEY,
  FOOD_LOG_DELETE_KEY,
  FOOD_LOG_UPDATE_KEY,
  foodLogScopeId,
  registerFoodLogMutationDefaults,
  type AddFoodLogVariables,
  type DeleteFoodLogVariables,
  type UpdateFoodLogVariables,
} from '@/features/food-log/food-log-mutations';
import type { FoodLog } from '@/features/food-log/use-today-food-logs';
import {
  WEIGHT_LOG_KEY,
  buildWeightLogVariables,
  registerWeightLogMutationDefaults,
  weightScopeId,
} from '@/features/weight-log/weight-log-mutations';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
jest.mock('@/lib/uuid', () => ({ generateUuid: jest.fn() }));

const USER_ID = 'user-1';
const DATE = '2026-01-01';
const ENTRY = { meal_type: 'breakfast' as const, name: 'Oatmeal', calories: 200, protein_g: 10, carbs_g: 30, fat_g: 5 };

function newClient(): QueryClient {
  // gcTime: Infinity — query-core only arms its garbage-collection timer for a
  // finite gcTime. With the 5-minute default, every query/mutation created here
  // leaves a live setTimeout that nothing clears, so Jest never exits when it
  // runs in a single process (as it does on a 2-core CI runner).
  return new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { networkMode: 'online', gcTime: Infinity } },
  });
}

// Deliberately NOT setImmediate-based: several of these tests run under
// jest.useFakeTimers(), which (in "modern" mode) also fakes setImmediate —
// a setImmediate-based flush would then simply never fire. Chaining
// microtasks instead works regardless, since fake timers never touch the
// promise microtask queue.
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
    registerFoodLogMutationDefaults(client);
    client.setQueryData(['food-logs', USER_ID, DATE], [] as FoodLog[]);

    onlineManager.setOnline(false);

    const vars: AddFoodLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: FOOD_LOG_ADD_KEY, scope: { id: foodLogScopeId(USER_ID, DATE) } });
    const execPromise = mutation.execute(vars);

    await flushMicrotasks();

    expect(client.getQueryData<FoodLog[]>(['food-logs', USER_ID, DATE])).toHaveLength(1);
    expect(insertMock).not.toHaveBeenCalled();
    expect(mutation.state.isPaused).toBe(true);

    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    await execPromise;

    expect(insertMock).toHaveBeenCalledTimes(1);
    expect(insertMock).toHaveBeenCalledWith({ id: 'client-uuid-1', user_id: USER_ID, date: DATE, ...ENTRY });
  });
});

describe('b) dehydrate -> hydrate -> resume simulates an app restart', () => {
  it('reattaches the mutationFn by mutationKey and executes with the persisted variables', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const oldClient = newClient();
    registerFoodLogMutationDefaults(oldClient);
    onlineManager.setOnline(false);

    const vars: AddFoodLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', entry: ENTRY };
    oldClient
      .getMutationCache()
      .build(oldClient, { mutationKey: FOOD_LOG_ADD_KEY, scope: { id: foodLogScopeId(USER_ID, DATE) } })
      .execute(vars)
      .catch(() => {});
    await flushMicrotasks();

    const dehydrated = dehydrate(oldClient, { shouldDehydrateMutation, shouldDehydrateQuery: () => false });
    expect(dehydrated.mutations).toHaveLength(1);

    // Fresh client + fresh registration, exactly like a cold app restart.
    const newQueryClient = newClient();
    registerFoodLogMutationDefaults(newQueryClient);
    hydrate(newQueryClient, dehydrated);

    const restored = newQueryClient.getMutationCache().getAll();
    expect(restored).toHaveLength(1);
    expect(restored[0]!.state.variables).toEqual(vars);
    // The dehydrated payload never carries mutationFn — confirm it was
    // reattached via setMutationDefaults, not somehow serialized.
    expect(typeof restored[0]!.options.mutationFn).toBe('function');

    onlineManager.setOnline(true);
    await resumeMutationsAfterRestore(newQueryClient);

    expect(insertMock).toHaveBeenCalledTimes(1);
    expect(insertMock).toHaveBeenCalledWith({ id: 'client-uuid-1', user_id: USER_ID, date: DATE, ...ENTRY });
  });
});

describe('c) scope ordering survives hydration', () => {
  it('runs add, then update, then delete for the same record, in that order, even after a restart', async () => {
    const callOrder: string[] = [];
    (supabase.from as jest.Mock).mockReturnValue({
      insert: jest.fn().mockImplementation(async () => {
        callOrder.push('add');
        return { error: null };
      }),
      update: jest.fn().mockReturnValue({
        eq: jest.fn().mockImplementation(async () => {
          callOrder.push('update');
          return { error: null };
        }),
      }),
      delete: jest.fn().mockReturnValue({
        eq: jest.fn().mockImplementation(async () => {
          callOrder.push('delete');
          return { error: null };
        }),
      }),
    });

    const oldClient = newClient();
    registerFoodLogMutationDefaults(oldClient);
    onlineManager.setOnline(false);

    const scope = { id: foodLogScopeId(USER_ID, DATE) };
    const addVars: AddFoodLogVariables = { userId: USER_ID, date: DATE, id: 'row-1', entry: ENTRY };
    const updateVars: UpdateFoodLogVariables = { userId: USER_ID, date: DATE, id: 'row-1', entry: { ...ENTRY, calories: 250 } };
    const deleteVars: DeleteFoodLogVariables = { userId: USER_ID, date: DATE, id: 'row-1' };

    // Built and executed in this order — matches how the UI would fire them
    // one after another (add, then edit, then delete the same row).
    oldClient.getMutationCache().build(oldClient, { mutationKey: FOOD_LOG_ADD_KEY, scope }).execute(addVars).catch(() => {});
    await flushMicrotasks();
    oldClient
      .getMutationCache()
      .build(oldClient, { mutationKey: FOOD_LOG_UPDATE_KEY, scope })
      .execute(updateVars)
      .catch(() => {});
    await flushMicrotasks();
    oldClient
      .getMutationCache()
      .build(oldClient, { mutationKey: FOOD_LOG_DELETE_KEY, scope })
      .execute(deleteVars)
      .catch(() => {});
    await flushMicrotasks();

    const dehydrated = dehydrate(oldClient, { shouldDehydrateMutation, shouldDehydrateQuery: () => false });
    expect(dehydrated.mutations).toHaveLength(3);

    const newQueryClient = newClient();
    registerFoodLogMutationDefaults(newQueryClient);
    hydrate(newQueryClient, dehydrated);

    onlineManager.setOnline(true);
    await resumeMutationsAfterRestore(newQueryClient);

    expect(callOrder).toEqual(['add', 'update', 'delete']);
  });
});

describe('d) idempotency and final rejection', () => {
  it('treats a 23505 duplicate-key error on insert as success', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerFoodLogMutationDefaults(client);
    client.setQueryData(['food-logs', USER_ID, DATE], [] as FoodLog[]);

    const vars: AddFoodLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: FOOD_LOG_ADD_KEY, scope: { id: foodLogScopeId(USER_ID, DATE) } });
    await mutation.execute(vars);

    expect(mutation.state.status).toBe('success');
    expect(mutation.state.error).toBeNull();
    // Optimistic row from onMutate is still there — a 23505 must not remove it.
    expect(client.getQueryData<FoodLog[]>(['food-logs', USER_ID, DATE])).toHaveLength(1);
  });

  it('removes a mutation rejected with a non-retryable error (e.g. 23514) and invalidates the query', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '23514', message: 'violates check constraint' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerFoodLogMutationDefaults(client);
    const invalidateSpy = jest.spyOn(client, 'invalidateQueries');
    client.setQueryData(['food-logs', USER_ID, DATE], [] as FoodLog[]);

    const vars: AddFoodLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: FOOD_LOG_ADD_KEY, scope: { id: foodLogScopeId(USER_ID, DATE) } });
    await expect(mutation.execute(vars)).rejects.toMatchObject({ code: '23514' });

    expect(mutation.state.status).toBe('error');
    expect(insertMock).toHaveBeenCalledTimes(1); // not retried
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['food-logs', USER_ID, DATE] });
  });
});

describe('e) retry behavior by error class', () => {
  it('retries a network error with backoff and does not give up', async () => {
    jest.useFakeTimers();
    // Realistic shape: supabase.from(...).insert(...) RESOLVES with a plain
    // { error } object for a client-side network failure (confirmed in
    // postgrest-js's PostgrestBuilder — code is deliberately left ''), it
    // does not throw a TypeError. See network-error.ts's isNetworkError.
    const insertMock = jest
      .fn()
      .mockResolvedValueOnce({ error: { message: 'FetchError: Network request failed', code: '' } })
      .mockResolvedValueOnce({ error: { message: 'FetchError: Network request failed', code: '' } })
      .mockResolvedValueOnce({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerFoodLogMutationDefaults(client);
    client.setQueryData(['food-logs', USER_ID, DATE], [] as FoodLog[]);

    const vars: AddFoodLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: FOOD_LOG_ADD_KEY, scope: { id: foodLogScopeId(USER_ID, DATE) } });
    const execPromise = mutation.execute(vars);

    await jest.advanceTimersByTimeAsync(1000); // first retry delay (2^0 * 1s)
    await jest.advanceTimersByTimeAsync(2000); // second retry delay (2^1 * 1s)
    await execPromise;

    expect(insertMock).toHaveBeenCalledTimes(3);
    expect(mutation.state.status).toBe('success');
  });

  it('retries a 401/JWT-expired error and does not discard the mutation', async () => {
    jest.useFakeTimers();
    const insertMock = jest
      .fn()
      .mockResolvedValueOnce({ error: { message: 'JWT expired', status: 401 } })
      .mockResolvedValueOnce({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerFoodLogMutationDefaults(client);
    client.setQueryData(['food-logs', USER_ID, DATE], [] as FoodLog[]);

    const vars: AddFoodLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: FOOD_LOG_ADD_KEY, scope: { id: foodLogScopeId(USER_ID, DATE) } });
    const execPromise = mutation.execute(vars);

    await jest.advanceTimersByTimeAsync(1000);
    await execPromise;

    expect(insertMock).toHaveBeenCalledTimes(2);
    expect(mutation.state.status).toBe('success');
  });

  it('does not retry a rejected-classified error', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '42501', message: 'permission denied' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerFoodLogMutationDefaults(client);
    client.setQueryData(['food-logs', USER_ID, DATE], [] as FoodLog[]);

    const vars: AddFoodLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: FOOD_LOG_ADD_KEY, scope: { id: foodLogScopeId(USER_ID, DATE) } });
    await expect(mutation.execute(vars)).rejects.toMatchObject({ code: '42501' });

    expect(insertMock).toHaveBeenCalledTimes(1);
  });
});

describe('f) weight date is fixed at click time, not at send time', () => {
  it('sends the date captured when buildWeightLogVariables was called, even if the mutation runs the next day', async () => {
    const upsertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ upsert: upsertMock });

    jest.useFakeTimers().setSystemTime(new Date(2026, 0, 1, 23, 59, 0));
    const vars = buildWeightLogVariables(USER_ID, 70);
    expect(vars.date).toBe('2026-01-01');

    const client = newClient();
    registerWeightLogMutationDefaults(client);
    onlineManager.setOnline(false);

    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: WEIGHT_LOG_KEY, scope: { id: weightScopeId(USER_ID) } });
    const execPromise = mutation.execute(vars);
    await flushMicrotasks();

    // Time (and date) moves on while this sits queued, offline, overnight.
    jest.setSystemTime(new Date(2026, 0, 2, 0, 5, 0));
    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    await execPromise;

    expect(upsertMock).toHaveBeenCalledWith(
      { user_id: USER_ID, date: '2026-01-01', weight_kg: 70 },
      { onConflict: 'user_id,date' }
    );
  });
});

describe('g) onSettled only invalidates once nothing else for that resource is still in flight', () => {
  it('does not invalidate while a sibling mutation for the same record is still pending', async () => {
    // One resolver per .eq() call — the second update's mutationFn only
    // actually runs once it's resumed behind the first, so a single
    // reusable variable would get silently overwritten before anyone
    // resolves the first call's promise.
    const pendingResolvers: (() => void)[] = [];
    const updateMock = jest.fn().mockReturnValue({
      eq: jest.fn().mockImplementation(
        () =>
          new Promise((resolve) => {
            pendingResolvers.push(() => resolve({ error: null }));
          })
      ),
    });
    (supabase.from as jest.Mock).mockReturnValue({ update: updateMock });

    const client = newClient();
    registerFoodLogMutationDefaults(client);
    const invalidateSpy = jest.spyOn(client, 'invalidateQueries');
    client.setQueryData(['food-logs', USER_ID, DATE], [] as FoodLog[]);

    const scope = { id: foodLogScopeId(USER_ID, DATE) };
    const firstVars: UpdateFoodLogVariables = { userId: USER_ID, date: DATE, id: 'row-1', entry: ENTRY };
    const secondVars: UpdateFoodLogVariables = {
      userId: USER_ID,
      date: DATE,
      id: 'row-1',
      entry: { ...ENTRY, calories: 300 },
    };

    const firstMutation = client.getMutationCache().build(client, { mutationKey: FOOD_LOG_UPDATE_KEY, scope });
    const firstExec = firstMutation.execute(firstVars);
    await flushMicrotasks(); // first update is now "in flight" (its eq() promise is unresolved)

    // A second update for the same record is queued right behind it — still
    // pending (same scope ⇒ serialized), so `canRun` keeps it from starting yet.
    const secondMutation = client.getMutationCache().build(client, { mutationKey: FOOD_LOG_UPDATE_KEY, scope });
    const secondExec = secondMutation.execute(secondVars);
    await flushMicrotasks();

    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(pendingResolvers).toHaveLength(1); // only the first has actually reached its mutationFn so far

    pendingResolvers[0]!();
    await firstExec;
    await flushMicrotasks();

    // First one settled, but the second is still pending for this resource — still no invalidate.
    expect(invalidateSpy).not.toHaveBeenCalled();

    // Settling the first resumed the second (same scope ⇒ serialized) — it
    // has now reached its own mutationFn and is waiting on its own .eq().
    expect(pendingResolvers).toHaveLength(2);
    pendingResolvers[1]!();
    await secondExec;

    // Four invalidations per settle: food-logs itself, daily-totals (the
    // Progress screen's analytics), food-log-week-dates (the Today week
    // strip's dots) and logged-dates (the streak badge) — the last three
    // all from invalidateDailyTotals in food-log-mutations.ts — each
    // exactly once, not duplicated by the sibling mutation that was still
    // in flight a moment ago.
    expect(invalidateSpy).toHaveBeenCalledTimes(4);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['food-logs', USER_ID, DATE] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['daily-totals', USER_ID], exact: false });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['food-log-week-dates', USER_ID], exact: false });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['logged-dates', USER_ID], exact: false });
  });
});

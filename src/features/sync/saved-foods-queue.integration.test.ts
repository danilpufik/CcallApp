// Integration tests for the saved-foods offline mutation queue — mirrors
// water-queue.integration.test.ts's pattern (real QueryClient + real
// onlineManager, only the Supabase network call and UUID generation mocked).
import { onlineManager, QueryClient, dehydrate, hydrate } from '@tanstack/react-query';

import { resumeMutationsAfterRestore, shouldDehydrateMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import {
  SAVED_FOOD_ADD_KEY,
  registerSavedFoodMutationDefaults,
  savedFoodScopeId,
  type AddSavedFoodVariables,
} from '@/features/saved-foods/saved-food-mutations';
import type { SavedFood } from '@/features/saved-foods/use-saved-foods';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
jest.mock('@/lib/uuid', () => ({ generateUuid: jest.fn() }));

const USER_ID = 'user-1';
const ENTRY = {
  name: 'Oatmeal',
  brand: null,
  barcode: null,
  calories_per_100g: 380,
  protein_per_100g: 13,
  carbs_per_100g: 60,
  fat_per_100g: 7,
  is_custom: true,
};

function newClient(): QueryClient {
  // gcTime: Infinity — see water-queue.integration.test.ts's newClient for why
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

describe('a) offline add queues, then resumes exactly once back online', () => {
  it('updates the cache immediately, does not call the server while offline, then sends once on reconnect', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerSavedFoodMutationDefaults(client);
    client.setQueryData(['saved-foods', USER_ID], [] as SavedFood[]);

    onlineManager.setOnline(false);

    const vars: AddSavedFoodVariables = { userId: USER_ID, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: SAVED_FOOD_ADD_KEY, scope: { id: savedFoodScopeId(USER_ID) } });
    const execPromise = mutation.execute(vars);

    await flushMicrotasks();

    expect(client.getQueryData<SavedFood[]>(['saved-foods', USER_ID])).toHaveLength(1);
    expect(insertMock).not.toHaveBeenCalled();
    expect(mutation.state.isPaused).toBe(true);

    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    await execPromise;

    expect(insertMock).toHaveBeenCalledTimes(1);
    expect(insertMock).toHaveBeenCalledWith({ id: 'client-uuid-1', user_id: USER_ID, ...ENTRY });
  });
});

describe('b) final rejection removes the mutation from the queue', () => {
  it('removes a mutation rejected with a non-retryable error and invalidates the query', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '23514', message: 'violates check constraint' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerSavedFoodMutationDefaults(client);
    const invalidateSpy = jest.spyOn(client, 'invalidateQueries');
    client.setQueryData(['saved-foods', USER_ID], [] as SavedFood[]);

    const vars: AddSavedFoodVariables = { userId: USER_ID, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: SAVED_FOOD_ADD_KEY, scope: { id: savedFoodScopeId(USER_ID) } });
    await expect(mutation.execute(vars)).rejects.toMatchObject({ code: '23514' });

    expect(mutation.state.status).toBe('error');
    expect(insertMock).toHaveBeenCalledTimes(1); // not retried
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['saved-foods', USER_ID] });
  });
});

describe('c) idempotency', () => {
  it('treats a 23505 error (duplicate PK, or the unique barcode index) on insert as success', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerSavedFoodMutationDefaults(client);
    client.setQueryData(['saved-foods', USER_ID], [] as SavedFood[]);

    const vars: AddSavedFoodVariables = { userId: USER_ID, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: SAVED_FOOD_ADD_KEY, scope: { id: savedFoodScopeId(USER_ID) } });
    await mutation.execute(vars);

    expect(mutation.state.status).toBe('success');
    expect(mutation.state.error).toBeNull();
    expect(client.getQueryData<SavedFood[]>(['saved-foods', USER_ID])).toHaveLength(1);
  });
});

describe('d) dehydrate -> hydrate -> resume simulates an app restart', () => {
  it('reattaches the mutationFn by mutationKey and executes with the persisted variables', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const oldClient = newClient();
    registerSavedFoodMutationDefaults(oldClient);
    onlineManager.setOnline(false);

    const vars: AddSavedFoodVariables = { userId: USER_ID, id: 'client-uuid-1', entry: ENTRY };
    oldClient
      .getMutationCache()
      .build(oldClient, { mutationKey: SAVED_FOOD_ADD_KEY, scope: { id: savedFoodScopeId(USER_ID) } })
      .execute(vars)
      .catch(() => {});
    await flushMicrotasks();

    const dehydrated = dehydrate(oldClient, { shouldDehydrateMutation, shouldDehydrateQuery: () => false });
    expect(dehydrated.mutations).toHaveLength(1);

    const newQueryClient = newClient();
    registerSavedFoodMutationDefaults(newQueryClient);
    hydrate(newQueryClient, dehydrated);

    const restored = newQueryClient.getMutationCache().getAll();
    expect(restored).toHaveLength(1);
    expect(restored[0]!.state.variables).toEqual(vars);
    expect(typeof restored[0]!.options.mutationFn).toBe('function');

    onlineManager.setOnline(true);
    await resumeMutationsAfterRestore(newQueryClient);

    expect(insertMock).toHaveBeenCalledTimes(1);
    expect(insertMock).toHaveBeenCalledWith({ id: 'client-uuid-1', user_id: USER_ID, ...ENTRY });
  });
});

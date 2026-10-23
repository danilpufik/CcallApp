// Integration tests for the recipes offline mutation queue — mirrors
// saved-foods-queue.integration.test.ts's pattern (real QueryClient + real
// onlineManager, only the Supabase network call and UUID generation mocked).
import { onlineManager, QueryClient, dehydrate, hydrate } from '@tanstack/react-query';

import { isOnlyPendingMutationForScope, resumeMutationsAfterRestore, shouldDehydrateMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import {
  RECIPE_ADD_KEY,
  RECIPE_DELETE_KEY,
  registerRecipeMutationDefaults,
  recipeScopeId,
  type AddRecipeVariables,
  type DeleteRecipeVariables,
} from '@/features/recipes/recipe-mutations';
import type { Recipe } from '@/features/recipes/recipe-types';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
jest.mock('@/lib/uuid', () => ({ generateUuid: jest.fn() }));

const USER_ID = 'user-1';
const ENTRY = {
  name: 'Omelette',
  servings: 2,
  notes: null,
  ingredients: [
    { id: 'ing-1', name: 'Eggs', unit: 'piece' as const, pieces: 3, pieceWeightG: 55, perPiece: { calories: 78, protein: 6.3, carbs: 0.4, fat: 5.3 } },
  ],
};

function newClient(): QueryClient {
  // gcTime: Infinity — see saved-foods-queue.integration.test.ts's newClient
  // for why (a finite gcTime leaves a live setTimeout that keeps Jest's
  // single process alive).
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
    registerRecipeMutationDefaults(client);
    client.setQueryData(['recipes', USER_ID], [] as Recipe[]);

    onlineManager.setOnline(false);

    const vars: AddRecipeVariables = { userId: USER_ID, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client.getMutationCache().build(client, { mutationKey: RECIPE_ADD_KEY, scope: { id: recipeScopeId(USER_ID) } });
    const execPromise = mutation.execute(vars);

    await flushMicrotasks();

    expect(client.getQueryData<Recipe[]>(['recipes', USER_ID])).toHaveLength(1);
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
    registerRecipeMutationDefaults(client);
    const invalidateSpy = jest.spyOn(client, 'invalidateQueries');
    client.setQueryData(['recipes', USER_ID], [] as Recipe[]);

    const vars: AddRecipeVariables = { userId: USER_ID, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client.getMutationCache().build(client, { mutationKey: RECIPE_ADD_KEY, scope: { id: recipeScopeId(USER_ID) } });
    await expect(mutation.execute(vars)).rejects.toMatchObject({ code: '23514' });

    expect(mutation.state.status).toBe('error');
    expect(insertMock).toHaveBeenCalledTimes(1); // not retried
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['recipes', USER_ID] });
  });
});

describe('c) idempotency', () => {
  it('treats a 23505 error (duplicate client-generated PK) on insert as success', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerRecipeMutationDefaults(client);
    client.setQueryData(['recipes', USER_ID], [] as Recipe[]);

    const vars: AddRecipeVariables = { userId: USER_ID, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client.getMutationCache().build(client, { mutationKey: RECIPE_ADD_KEY, scope: { id: recipeScopeId(USER_ID) } });
    await mutation.execute(vars);

    expect(mutation.state.status).toBe('success');
    expect(mutation.state.error).toBeNull();
    expect(client.getQueryData<Recipe[]>(['recipes', USER_ID])).toHaveLength(1);
  });
});

describe('d) dehydrate -> hydrate -> resume simulates an app restart', () => {
  it('reattaches the mutationFn by mutationKey and executes with the persisted variables', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const oldClient = newClient();
    registerRecipeMutationDefaults(oldClient);
    onlineManager.setOnline(false);

    const vars: AddRecipeVariables = { userId: USER_ID, id: 'client-uuid-1', entry: ENTRY };
    oldClient
      .getMutationCache()
      .build(oldClient, { mutationKey: RECIPE_ADD_KEY, scope: { id: recipeScopeId(USER_ID) } })
      .execute(vars)
      .catch(() => {});
    await flushMicrotasks();

    const dehydrated = dehydrate(oldClient, { shouldDehydrateMutation, shouldDehydrateQuery: () => false });
    expect(dehydrated.mutations).toHaveLength(1);

    const newQueryClient = newClient();
    registerRecipeMutationDefaults(newQueryClient);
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

describe('e) a delete queued behind a still-pending add shares its scope', () => {
  it('isOnlyPendingMutationForScope sees both as pending, so settling one alone must not invalidate', async () => {
    // Never resolves — simulates the add's network call still being in
    // flight (or queued behind the scope lock) when the delete is queued
    // right behind it. Mutation.execute() dispatches status 'pending'
    // immediately (after onMutate), BEFORE awaiting the scope's canRun()
    // gate (see node_modules/@tanstack/query-core's mutation.js, execute()) —
    // so both mutations reach 'pending' even though only one can actually
    // call its mutationFn at a time within the same scope.
    const insertMock = jest.fn(() => new Promise(() => {}));
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerRecipeMutationDefaults(client);
    client.setQueryData(['recipes', USER_ID], [] as Recipe[]);

    const scope = { id: recipeScopeId(USER_ID) };
    const addVars: AddRecipeVariables = { userId: USER_ID, id: 'client-uuid-1', entry: ENTRY };
    const addMutation = client.getMutationCache().build(client, { mutationKey: RECIPE_ADD_KEY, scope });
    addMutation.execute(addVars).catch(() => {}); // left pending forever; never awaited
    await flushMicrotasks();
    expect(addMutation.state.status).toBe('pending');

    const deleteVars: DeleteRecipeVariables = { userId: USER_ID, id: 'client-uuid-1' };
    const deleteMutation = client.getMutationCache().build(client, { mutationKey: RECIPE_DELETE_KEY, scope });
    deleteMutation.execute(deleteVars).catch(() => {}); // queued behind add's scope lock; never awaited either
    await flushMicrotasks();
    expect(deleteMutation.state.status).toBe('pending');

    // With both pending in the same scope, a mutation settling here must see
    // itself as NOT the only one pending — invalidating anyway would refetch
    // and clobber the sibling's still-unconfirmed optimistic update.
    expect(isOnlyPendingMutationForScope(client, scope.id)).toBe(false);
  });
});

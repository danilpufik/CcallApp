// Integration tests for the meal-plan offline mutation queue — mirrors
// recipes-queue.integration.test.ts's pattern (real QueryClient + real
// onlineManager, only the Supabase network call and UUID generation mocked).
import { onlineManager, QueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import {
  RECIPE_ADD_KEY,
  RECIPE_DELETE_KEY,
  registerRecipeMutationDefaults,
  recipeScopeId,
  type AddRecipeVariables,
} from '@/features/recipes/recipe-mutations';
import type { Recipe } from '@/features/recipes/recipe-types';
import {
  PLAN_ADD_KEY,
  planScopeId,
  registerPlanMutationDefaults,
  type AddPlanEntryVariables,
} from '@/features/meal-plan/plan-mutations';
import type { MealPlanEntry } from '@/features/meal-plan/plan-types';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
jest.mock('@/lib/uuid', () => ({ generateUuid: jest.fn() }));

const USER_ID = 'user-1';
const WEEK_START = '2026-10-19';
const RECIPE_ENTRY = { name: 'Omelette', servings: 2, notes: null, ingredients: [] };
const PLAN_ENTRY = { recipe_id: 'recipe-uuid-1', date: '2026-10-20', meal_type: 'lunch' as const, servings: 1.5 };

function newClient(): QueryClient {
  // gcTime: Infinity — see recipes-queue.integration.test.ts's newClient for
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

describe('a) offline add queues, then resumes exactly once back online', () => {
  it('updates the cache immediately, does not call the server while offline, then sends once on reconnect', async () => {
    (generateUuid as jest.Mock).mockReturnValue('plan-uuid-1');
    const insertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerPlanMutationDefaults(client);
    client.setQueryData(['meal-plan', USER_ID, WEEK_START], [] as MealPlanEntry[]);

    onlineManager.setOnline(false);

    const vars: AddPlanEntryVariables = { userId: USER_ID, id: 'plan-uuid-1', weekStart: WEEK_START, entry: PLAN_ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: PLAN_ADD_KEY, scope: { id: planScopeId(USER_ID) } });
    const execPromise = mutation.execute(vars);
    await flushMicrotasks();

    expect(client.getQueryData<MealPlanEntry[]>(['meal-plan', USER_ID, WEEK_START])).toHaveLength(1);
    expect(insertMock).not.toHaveBeenCalled();
    expect(mutation.state.isPaused).toBe(true);

    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    await execPromise;

    expect(insertMock).toHaveBeenCalledTimes(1);
    expect(insertMock).toHaveBeenCalledWith({ id: 'plan-uuid-1', user_id: USER_ID, ...PLAN_ENTRY });
  });
});

describe('b) a recipe created offline and a plan entry queued right behind it execute in that order', () => {
  it('sends the recipe insert before the plan-entry insert, because both share the recipes scope', async () => {
    const callOrder: string[] = [];
    const recipeInsert = jest.fn(() => {
      callOrder.push('recipe');
      return Promise.resolve({ error: null });
    });
    const planInsert = jest.fn(() => {
      callOrder.push('plan');
      return Promise.resolve({ error: null });
    });
    (supabase.from as jest.Mock).mockImplementation((table: string) =>
      table === 'recipes' ? { insert: recipeInsert } : { insert: planInsert }
    );

    const client = newClient();
    registerRecipeMutationDefaults(client);
    registerPlanMutationDefaults(client);
    const scope = { id: recipeScopeId(USER_ID) }; // == planScopeId(USER_ID), same scope id by design
    expect(planScopeId(USER_ID)).toBe(recipeScopeId(USER_ID));

    onlineManager.setOnline(false);

    const recipeVars: AddRecipeVariables = { userId: USER_ID, id: 'recipe-uuid-1', entry: RECIPE_ENTRY };
    const recipeMutation = client.getMutationCache().build(client, { mutationKey: RECIPE_ADD_KEY, scope });
    const recipeExec = recipeMutation.execute(recipeVars);
    await flushMicrotasks();

    // The plan entry references the recipe that was JUST queued above —
    // queued strictly after it, in the same scope.
    const planVars: AddPlanEntryVariables = { userId: USER_ID, id: 'plan-uuid-1', weekStart: WEEK_START, entry: PLAN_ENTRY };
    const planMutation = client.getMutationCache().build(client, { mutationKey: PLAN_ADD_KEY, scope });
    const planExec = planMutation.execute(planVars);
    await flushMicrotasks();

    expect(recipeInsert).not.toHaveBeenCalled();
    expect(planInsert).not.toHaveBeenCalled();

    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    await Promise.all([recipeExec, planExec]);

    expect(callOrder).toEqual(['recipe', 'plan']);
  });
});

describe('c) final rejection (FK violation) rolls back the optimistic entry', () => {
  it('restores the previous cache snapshot on a non-retryable 23503 error', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '23503', message: 'violates foreign key constraint' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerPlanMutationDefaults(client);
    const queryKey = ['meal-plan', USER_ID, WEEK_START];
    client.setQueryData(queryKey, [] as MealPlanEntry[]);

    const vars: AddPlanEntryVariables = { userId: USER_ID, id: 'plan-uuid-1', weekStart: WEEK_START, entry: PLAN_ENTRY };
    const mutation = client.getMutationCache().build(client, { mutationKey: PLAN_ADD_KEY, scope: { id: planScopeId(USER_ID) } });
    await expect(mutation.execute(vars)).rejects.toMatchObject({ code: '23503' });

    expect(mutation.state.status).toBe('error');
    expect(insertMock).toHaveBeenCalledTimes(1); // not retried
    // Rolled all the way back to empty — not just "still has the bad entry".
    expect(client.getQueryData<MealPlanEntry[]>(queryKey)).toEqual([]);
  });
});

describe('d) deleting a recipe purges its plan entries from every cached week', () => {
  it('removes matching entries optimistically and leaves unrelated entries untouched', async () => {
    const deleteEq = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ delete: () => ({ eq: deleteEq }) });

    const client = newClient();
    registerRecipeMutationDefaults(client);
    client.setQueryData(['recipes', USER_ID], [] as Recipe[]);

    const deletedRecipeEntry: MealPlanEntry = {
      id: 'plan-1',
      user_id: USER_ID,
      recipe_id: 'recipe-to-delete',
      date: '2026-10-20',
      meal_type: 'lunch',
      servings: 1,
      created_at: '2026-10-18T00:00:00.000Z',
    };
    const otherEntry: MealPlanEntry = { ...deletedRecipeEntry, id: 'plan-2', recipe_id: 'other-recipe' };
    client.setQueryData(['meal-plan', USER_ID, '2026-10-19'], [deletedRecipeEntry, otherEntry]);
    client.setQueryData(['meal-plan', USER_ID, '2026-10-26'], [{ ...deletedRecipeEntry, id: 'plan-3', date: '2026-10-27' }]);

    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: RECIPE_DELETE_KEY, scope: { id: recipeScopeId(USER_ID) } });
    await mutation.execute({ userId: USER_ID, id: 'recipe-to-delete' });

    expect(client.getQueryData(['meal-plan', USER_ID, '2026-10-19'])).toEqual([otherEntry]);
    expect(client.getQueryData(['meal-plan', USER_ID, '2026-10-26'])).toEqual([]);
  });
});

describe('e) idempotency', () => {
  it('treats a 23505 error (duplicate client-generated PK) on insert as success', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerPlanMutationDefaults(client);
    client.setQueryData(['meal-plan', USER_ID, WEEK_START], [] as MealPlanEntry[]);

    const vars: AddPlanEntryVariables = { userId: USER_ID, id: 'plan-uuid-1', weekStart: WEEK_START, entry: PLAN_ENTRY };
    const mutation = client.getMutationCache().build(client, { mutationKey: PLAN_ADD_KEY, scope: { id: planScopeId(USER_ID) } });
    await mutation.execute(vars);

    expect(mutation.state.status).toBe('success');
    expect(mutation.state.error).toBeNull();
    expect(client.getQueryData<MealPlanEntry[]>(['meal-plan', USER_ID, WEEK_START])).toHaveLength(1);
  });
});

describe('f) rollback is targeted, not a whole-list snapshot', () => {
  it('keeps an unrelated optimistic entry when another entry is rejected, and restores a rejected delete', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '23503', message: 'violates foreign key constraint' } });
    const deleteEq = jest.fn().mockResolvedValue({ error: { code: '42501', message: 'denied' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock, delete: () => ({ eq: deleteEq }) });

    const client = newClient();
    registerPlanMutationDefaults(client);
    const queryKey = ['meal-plan', USER_ID, WEEK_START];
    const survivor: MealPlanEntry = {
      id: 'survivor',
      user_id: USER_ID,
      recipe_id: 'recipe-x',
      date: '2026-10-21',
      meal_type: 'dinner',
      servings: 1,
      created_at: '2026-10-18T00:00:00.000Z',
    };
    client.setQueryData(queryKey, [survivor]);
    const scope = { id: planScopeId(USER_ID) };

    const addVars: AddPlanEntryVariables = { userId: USER_ID, id: 'rejected-add', weekStart: WEEK_START, entry: PLAN_ENTRY };
    const addMutation = client.getMutationCache().build(client, { mutationKey: PLAN_ADD_KEY, scope });
    await expect(addMutation.execute(addVars)).rejects.toMatchObject({ code: '23503' });
    expect(client.getQueryData<MealPlanEntry[]>(queryKey)).toEqual([survivor]);

    const deleteMutation = client.getMutationCache().build(client, { mutationKey: ['plan-delete'], scope });
    await expect(deleteMutation.execute({ userId: USER_ID, id: 'survivor', weekStart: WEEK_START })).rejects.toMatchObject({
      code: '42501',
    });
    expect(client.getQueryData<MealPlanEntry[]>(queryKey)).toEqual([survivor]);
  });
});

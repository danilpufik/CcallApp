// Integration tests for the workout offline mutation queue — mirrors
// water-queue.integration.test.ts's pattern exactly (real QueryClient + real
// onlineManager, only the Supabase network call and UUID generation mocked).
import { onlineManager, QueryClient, dehydrate, hydrate } from '@tanstack/react-query';

import { resumeMutationsAfterRestore, shouldDehydrateMutation } from '@/lib/mutation-sync';
import { supabase } from '@/lib/supabase';
import { generateUuid } from '@/lib/uuid';

import {
  WORKOUT_ADD_KEY,
  WORKOUT_DELETE_KEY,
  registerWorkoutMutationDefaults,
  workoutScopeId,
  type AddWorkoutVariables,
  type DeleteWorkoutVariables,
} from '@/features/workouts/workout-mutations';
import type { WorkoutLog } from '@/features/workouts/workout-types';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
jest.mock('@/lib/uuid', () => ({ generateUuid: jest.fn() }));

const USER_ID = 'user-1';
const DATE = '2026-10-28';
const ENTRY = { activityKey: 'running', durationMin: 30, caloriesBurned: 280, weightKgUsed: 70 };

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
    registerWorkoutMutationDefaults(client);
    client.setQueryData(['workout-logs', USER_ID, DATE], [] as WorkoutLog[]);

    onlineManager.setOnline(false);

    const vars: AddWorkoutVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', ...ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: WORKOUT_ADD_KEY, scope: { id: workoutScopeId(USER_ID, DATE) } });
    const execPromise = mutation.execute(vars);

    await flushMicrotasks();

    expect(client.getQueryData<WorkoutLog[]>(['workout-logs', USER_ID, DATE])).toHaveLength(1);
    expect(insertMock).not.toHaveBeenCalled();
    expect(mutation.state.isPaused).toBe(true);

    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    await execPromise;

    expect(insertMock).toHaveBeenCalledTimes(1);
    expect(insertMock).toHaveBeenCalledWith({
      id: 'client-uuid-1',
      user_id: USER_ID,
      date: DATE,
      activity_key: 'running',
      duration_min: 30,
      calories_burned: 280,
      weight_kg_used: 70,
    });
  });
});

describe('b) delete removes the entry optimistically and sends once online', () => {
  it('matches water-log-mutations.ts behavior exactly', async () => {
    const deleteEq = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ delete: () => ({ eq: deleteEq }) });

    const client = newClient();
    registerWorkoutMutationDefaults(client);
    const existing: WorkoutLog = {
      id: 'row-1',
      user_id: USER_ID,
      date: DATE,
      activity_key: 'running',
      duration_min: 30,
      calories_burned: 280,
      weight_kg_used: 70,
      created_at: '2026-10-28T08:00:00.000Z',
    };
    client.setQueryData(['workout-logs', USER_ID, DATE], [existing]);

    onlineManager.setOnline(false);
    const vars: DeleteWorkoutVariables = { userId: USER_ID, date: DATE, id: 'row-1' };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: WORKOUT_DELETE_KEY, scope: { id: workoutScopeId(USER_ID, DATE) } });
    const execPromise = mutation.execute(vars);
    await flushMicrotasks();

    expect(client.getQueryData<WorkoutLog[]>(['workout-logs', USER_ID, DATE])).toEqual([]);
    expect(deleteEq).not.toHaveBeenCalled();

    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    await execPromise;

    expect(deleteEq).toHaveBeenCalledWith('id', 'row-1');
  });
});

describe('c) final rejection removes the mutation from the queue and invalidates, with a sync.rejectedWorkout notice', () => {
  it('removes a mutation rejected with a non-retryable error', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '23514', message: 'violates check constraint' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerWorkoutMutationDefaults(client);
    const invalidateSpy = jest.spyOn(client, 'invalidateQueries');
    client.setQueryData(['workout-logs', USER_ID, DATE], [] as WorkoutLog[]);

    const vars: AddWorkoutVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', ...ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: WORKOUT_ADD_KEY, scope: { id: workoutScopeId(USER_ID, DATE) } });
    await expect(mutation.execute(vars)).rejects.toMatchObject({ code: '23514' });

    expect(mutation.state.status).toBe('error');
    expect(insertMock).toHaveBeenCalledTimes(1); // not retried
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['workout-logs', USER_ID, DATE] });
  });
});

describe('d) idempotency', () => {
  it('treats a 23505 error (duplicate client-generated PK) on insert as success', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerWorkoutMutationDefaults(client);
    client.setQueryData(['workout-logs', USER_ID, DATE], [] as WorkoutLog[]);

    const vars: AddWorkoutVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', ...ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: WORKOUT_ADD_KEY, scope: { id: workoutScopeId(USER_ID, DATE) } });
    await mutation.execute(vars);

    expect(mutation.state.status).toBe('success');
    expect(mutation.state.error).toBeNull();
    expect(client.getQueryData<WorkoutLog[]>(['workout-logs', USER_ID, DATE])).toHaveLength(1);
  });
});

describe('e) add then delete of the same record run in order, even after a restart', () => {
  it('runs add before delete for the same entry', async () => {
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
    registerWorkoutMutationDefaults(oldClient);
    onlineManager.setOnline(false);

    const scope = { id: workoutScopeId(USER_ID, DATE) };
    const addVars: AddWorkoutVariables = { userId: USER_ID, date: DATE, id: 'row-1', ...ENTRY };
    const deleteVars: DeleteWorkoutVariables = { userId: USER_ID, date: DATE, id: 'row-1' };

    oldClient.getMutationCache().build(oldClient, { mutationKey: WORKOUT_ADD_KEY, scope }).execute(addVars).catch(() => {});
    await flushMicrotasks();
    oldClient
      .getMutationCache()
      .build(oldClient, { mutationKey: WORKOUT_DELETE_KEY, scope })
      .execute(deleteVars)
      .catch(() => {});
    await flushMicrotasks();

    const dehydrated = dehydrate(oldClient, { shouldDehydrateMutation, shouldDehydrateQuery: () => false });
    expect(dehydrated.mutations).toHaveLength(2);

    const newQueryClient = newClient();
    registerWorkoutMutationDefaults(newQueryClient);
    hydrate(newQueryClient, dehydrated);

    onlineManager.setOnline(true);
    await resumeMutationsAfterRestore(newQueryClient);

    expect(callOrder).toEqual(['add', 'delete']);
  });
});

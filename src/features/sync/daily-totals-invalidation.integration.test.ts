// Confirms that food-log mutations invalidate the Progress screen's
// useDailyTotals cache too, alongside food-logs itself — same real
// QueryClient pattern as mutation-queue.integration.test.ts.
import { QueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import {
  FOOD_LOG_ADD_KEY,
  foodLogScopeId,
  registerFoodLogMutationDefaults,
  type AddFoodLogVariables,
} from '@/features/food-log/food-log-mutations';
import type { FoodLog } from '@/features/food-log/use-today-food-logs';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
jest.mock('@/lib/uuid', () => ({ generateUuid: jest.fn() }));

const USER_ID = 'user-1';
const DATE = '2026-01-01';
const ENTRY = { meal_type: 'breakfast' as const, name: 'Oatmeal', calories: 200, protein_g: 10, carbs_g: 30, fat_g: 5 };

function newClient(): QueryClient {
  // gcTime: Infinity — a finite gcTime leaves a live setTimeout that keeps
  // Jest's single process alive (see mutation-queue.integration.test.ts).
  return new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { networkMode: 'online', gcTime: Infinity } },
  });
}

describe('food-log mutations invalidate daily-totals', () => {
  it('invalidates the daily-totals cache (by userId prefix) when a food-log add settles', async () => {
    const insertMock = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ insert: insertMock });

    const client = newClient();
    registerFoodLogMutationDefaults(client);
    client.setQueryData(['food-logs', USER_ID, DATE], [] as FoodLog[]);
    client.setQueryData(['daily-totals', USER_ID, 30], [{ date: DATE, calories: 200, protein_g: 10, carbs_g: 30, fat_g: 5, entries: 1 }]);

    const invalidateSpy = jest.spyOn(client, 'invalidateQueries');

    const vars: AddFoodLogVariables = { userId: USER_ID, date: DATE, id: 'client-uuid-1', entry: ENTRY };
    const mutation = client
      .getMutationCache()
      .build(client, { mutationKey: FOOD_LOG_ADD_KEY, scope: { id: foodLogScopeId(USER_ID, DATE) } });
    await mutation.execute(vars);

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['food-logs', USER_ID, DATE] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['daily-totals', USER_ID], exact: false });
  });
});

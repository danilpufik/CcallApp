import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { MutationCache, QueryClient } from '@tanstack/react-query';

import { registerBodyMeasurementMutationDefaults } from '@/features/body-measurements/body-measurement-mutations';
import { registerFoodLogMutationDefaults } from '@/features/food-log/food-log-mutations';
import { registerMealTemplateMutationDefaults } from '@/features/meal-templates/meal-template-mutations';
import { registerPlanMutationDefaults } from '@/features/meal-plan/plan-mutations';
import { registerProfileMutationDefaults } from '@/features/profile/profile-mutations';
import { registerRecipeMutationDefaults } from '@/features/recipes/recipe-mutations';
import { registerSavedFoodMutationDefaults } from '@/features/saved-foods/saved-food-mutations';
import { registerWaterMutationDefaults } from '@/features/water-log/water-log-mutations';
import { registerWeightLogMutationDefaults } from '@/features/weight-log/weight-log-mutations';
import { registerWorkoutMutationDefaults } from '@/features/workouts/workout-mutations';
import { pushSyncNotice } from '@/features/sync/sync-notices';

import { classifyMutationError } from './mutation-errors';
import { PERSIST_MAX_AGE } from './query-persistence';

export { PERSIST_MAX_AGE, PERSIST_BUSTER, shouldPersistQuery } from './query-persistence';
export { resumeMutationsAfterRestore, shouldDehydrateMutation } from './mutation-sync';

// Keyed by mutationKey[0] (see each feature's *-mutations.ts) — picks which
// "we couldn't save your X" notice to show for a 'rejected' (final, non-
// retryable) mutation failure. Network/auth failures retry silently instead
// of reaching here; see classifyMutationError.
const REJECTION_NOTICE_KEYS: Record<string, string> = {
  'food-log-add': 'sync.rejectedFood',
  'food-log-update': 'sync.rejectedFood',
  'food-log-delete': 'sync.rejectedFood',
  'weight-log': 'sync.rejectedWeight',
  'profile-update': 'sync.rejectedProfile',
  'water-add': 'sync.rejectedWater',
  'water-delete': 'sync.rejectedWater',
  'saved-food-add': 'sync.rejectedSavedFood',
  'saved-food-update': 'sync.rejectedSavedFood',
  'saved-food-delete': 'sync.rejectedSavedFood',
  'recipe-add': 'sync.rejectedRecipe',
  'recipe-update': 'sync.rejectedRecipe',
  'recipe-delete': 'sync.rejectedRecipe',
  'plan-add': 'sync.rejectedPlanEntry',
  'plan-update': 'sync.rejectedPlanEntry',
  'plan-delete': 'sync.rejectedPlanEntry',
  'workout-add': 'sync.rejectedWorkout',
  'workout-delete': 'sync.rejectedWorkout',
  'body-measurement-upsert': 'sync.rejectedBodyMeasurement',
  'body-measurement-delete': 'sync.rejectedBodyMeasurement',
  'meal-template-add': 'sync.rejectedMealTemplate',
  'meal-template-delete': 'sync.rejectedMealTemplate',
};

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (classifyMutationError(error) !== 'rejected') {
        return;
      }
      const key = mutation.options.mutationKey?.[0] as string | undefined;
      const noticeKey = key ? REJECTION_NOTICE_KEYS[key] : undefined;
      if (noticeKey) {
        pushSyncNotice(noticeKey);
      }
    },
  }),
  defaultOptions: {
    queries: {
      gcTime: PERSIST_MAX_AGE,
    },
    mutations: {
      // Queued mutations must survive at least as long as the persisted
      // cache itself. Empirically (see node_modules/@tanstack/query-core's
      // Removable.optionalRemove) a *pending* mutation without observers
      // reschedules its own GC instead of being removed, so this mostly
      // guards intent/future-proofing rather than a confirmed 5-minute data
      // loss — see the stage-2 report for the full trace.
      gcTime: PERSIST_MAX_AGE,
      // Back to the default: with the queue now in place (persisted +
      // resumed on reconnect — see resumeMutationsAfterRestore), a mutation
      // can safely pause while offline instead of needing to fail fast.
      networkMode: 'online',
    },
  },
});

// Registers mutationFn + onMutate/onSettled for every queued mutation type,
// keyed by mutationKey. Must happen before PersistQueryClientProvider
// restores the persisted cache (see _layout.tsx) — a mutation rebuilt by
// hydrate() carries only its mutationKey/variables/state, never the
// function itself, and relies on this registration to get one.
registerFoodLogMutationDefaults(queryClient);
registerWeightLogMutationDefaults(queryClient);
registerProfileMutationDefaults(queryClient);
registerWaterMutationDefaults(queryClient);
registerSavedFoodMutationDefaults(queryClient);
registerRecipeMutationDefaults(queryClient);
registerMealTemplateMutationDefaults(queryClient);
registerPlanMutationDefaults(queryClient);
registerWorkoutMutationDefaults(queryClient);
registerBodyMeasurementMutationDefaults(queryClient);

export const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'rq-cache',
  throttleTime: 1000,
});

export function clearPersistedCache(): void {
  queryClient.clear();
  persister.removeClient();
}

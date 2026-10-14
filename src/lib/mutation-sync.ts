import type { Mutation, QueryClient } from '@tanstack/react-query';

import { classifyMutationError } from './mutation-errors';

/**
 * Overrides the TanStack default (`mutation.state.isPaused`), which only
 * persists a mutation that was paused by networkMode/scope-queueing at the
 * moment the cache was written to disk. A mutation that was actively
 * attempting (or sleeping between retries) when the app got killed is
 * `pending` but NOT `isPaused`, and the default would silently drop it from
 * the dehydrated snapshot — losing a queued change outright. Persisting
 * every `pending` mutation, paused or not, is what `resumeMutationsAfterRestore`
 * below relies on to recover it.
 */
export function shouldDehydrateMutation(mutation: Mutation): boolean {
  return mutation.state.status === 'pending';
}

/** Shared retry policy for all queued mutations: keep retrying network and
 * auth (expired-JWT) failures indefinitely with capped backoff; give up
 * immediately on a 'rejected' (genuine server refusal) error. */
export function shouldRetryMutation(_failureCount: number, error: unknown): boolean {
  return classifyMutationError(error) !== 'rejected';
}

export function mutationRetryDelay(failureCount: number): number {
  return Math.min(1000 * 2 ** failureCount, 30000);
}

/**
 * Called once restoration finishes (PersistQueryClientProvider's onSuccess).
 * `client.resumePausedMutations()` only picks up mutations with
 * `isPaused: true` — see shouldDehydrateMutation's comment above for why a
 * restored mutation can legitimately be `pending` with `isPaused: false`.
 * Those are swept up here explicitly: `mutation.continue()` on a mutation
 * with no live retryer (true for anything just rebuilt from disk) falls
 * through to re-running it from its persisted variables, and the scope
 * mechanism (canRun()) still serializes it correctly behind anything ahead
 * of it in the same scope regardless of which one we call continue() on
 * first.
 */
export async function resumeMutationsAfterRestore(client: QueryClient): Promise<void> {
  const stuckPending = client
    .getMutationCache()
    .getAll()
    .filter((mutation) => mutation.state.status === 'pending' && !mutation.state.isPaused);

  await Promise.all([
    client.resumePausedMutations(),
    ...stuckPending.map((mutation) => mutation.continue().catch(() => {})),
  ]);
}

/**
 * True when no OTHER mutation for this resource (matched by scope id) is
 * still in flight. Meant to be called from a mutation's own onSettled: at
 * that point the settling mutation itself is still `status: 'pending'` (the
 * dispatch to 'success'/'error' happens after onSettled callbacks run), so
 * it always counts itself — hence comparing to 1, not 0. Guards against
 * invalidateQueries() refetching and clobbering an optimistic update that a
 * still-queued sibling mutation (e.g. an update queued right behind this
 * delete) hasn't applied to the server yet.
 */
export function isOnlyPendingMutationForScope(client: QueryClient, scopeId: string): boolean {
  const pendingInScope = client
    .getMutationCache()
    .getAll()
    .filter((mutation) => mutation.options.scope?.id === scopeId && mutation.state.status === 'pending');
  return pendingInScope.length <= 1;
}

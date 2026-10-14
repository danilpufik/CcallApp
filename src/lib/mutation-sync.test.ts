import { QueryClient } from '@tanstack/react-query';

import { isOnlyPendingMutationForScope, mutationRetryDelay, shouldDehydrateMutation, shouldRetryMutation } from './mutation-sync';

// gcTime: Infinity — query-core only schedules its garbage-collection timer
// for a finite gcTime. Without this, every mutation built below arms a
// default 5-minute setTimeout that nothing clears, so Jest never exits when
// it runs in a single process (which is what it does on a 2-core CI runner).
function makeClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } } });
}

function buildMutation(client: QueryClient, scopeId: string | undefined, state: { status: 'pending' | 'success' | 'error'; isPaused: boolean }) {
  const mutation = client
    .getMutationCache()
    .build<unknown, Error, unknown, unknown>(client, { mutationKey: ['test'], scope: scopeId ? { id: scopeId } : undefined });
  // Test-only: force the state this test needs without running a real mutationFn.
  mutation.state = { ...mutation.state, ...state };
  return mutation;
}

describe('shouldDehydrateMutation', () => {
  it('persists a pending mutation that is paused', () => {
    const client = makeClient();
    const mutation = buildMutation(client, undefined, { status: 'pending', isPaused: true });
    expect(shouldDehydrateMutation(mutation)).toBe(true);
  });

  it('persists a pending mutation that is NOT paused (the case TanStack\'s own default drops)', () => {
    const client = makeClient();
    const mutation = buildMutation(client, undefined, { status: 'pending', isPaused: false });
    expect(shouldDehydrateMutation(mutation)).toBe(true);
  });

  it('does not persist a settled (success) mutation', () => {
    const client = makeClient();
    const mutation = buildMutation(client, undefined, { status: 'success', isPaused: false });
    expect(shouldDehydrateMutation(mutation)).toBe(false);
  });

  it('does not persist a settled (error) mutation', () => {
    const client = makeClient();
    const mutation = buildMutation(client, undefined, { status: 'error', isPaused: false });
    expect(shouldDehydrateMutation(mutation)).toBe(false);
  });
});

describe('shouldRetryMutation', () => {
  it('retries a network-classified error', () => {
    expect(shouldRetryMutation(0, new TypeError('Network request failed'))).toBe(true);
  });

  it('retries an auth-classified error', () => {
    expect(shouldRetryMutation(0, new Error('JWT expired'))).toBe(true);
  });

  it('does not retry a rejected-classified error', () => {
    expect(shouldRetryMutation(0, new Error('violates check constraint'))).toBe(false);
  });
});

describe('mutationRetryDelay', () => {
  it('grows exponentially and caps at 30s', () => {
    expect(mutationRetryDelay(0)).toBe(1000);
    expect(mutationRetryDelay(1)).toBe(2000);
    expect(mutationRetryDelay(10)).toBe(30000);
  });
});

describe('isOnlyPendingMutationForScope', () => {
  it('is true when the only pending mutation in the scope is itself', () => {
    const client = makeClient();
    buildMutation(client, 'scope-a', { status: 'pending', isPaused: false });
    expect(isOnlyPendingMutationForScope(client, 'scope-a')).toBe(true);
  });

  it('is false when another mutation in the same scope is still pending', () => {
    const client = makeClient();
    buildMutation(client, 'scope-a', { status: 'pending', isPaused: true });
    buildMutation(client, 'scope-a', { status: 'pending', isPaused: false });
    expect(isOnlyPendingMutationForScope(client, 'scope-a')).toBe(false);
  });

  it('ignores mutations in a different scope', () => {
    const client = makeClient();
    buildMutation(client, 'scope-a', { status: 'pending', isPaused: false });
    buildMutation(client, 'scope-b', { status: 'pending', isPaused: false });
    expect(isOnlyPendingMutationForScope(client, 'scope-a')).toBe(true);
  });

  it('ignores settled mutations in the same scope', () => {
    const client = makeClient();
    buildMutation(client, 'scope-a', { status: 'success', isPaused: false });
    buildMutation(client, 'scope-a', { status: 'pending', isPaused: false });
    expect(isOnlyPendingMutationForScope(client, 'scope-a')).toBe(true);
  });
});

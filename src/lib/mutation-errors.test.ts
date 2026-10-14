import { AppError } from './app-error';
import { classifyMutationError } from './mutation-errors';

function namedError(name: string, message: string, extra?: Record<string, unknown>): Error {
  return Object.assign(new Error(message), { name, ...extra });
}

describe('classifyMutationError', () => {
  it.each(['Network request failed', 'Failed to fetch', 'Load failed'])(
    'classifies a TypeError with message %s as network',
    (message) => {
      expect(classifyMutationError(new TypeError(message))).toBe('network');
    }
  );

  it('classifies a supabase-js AuthRetryableFetchError as network', () => {
    expect(classifyMutationError(namedError('AuthRetryableFetchError', 'fetch failed', { status: 0 }))).toBe(
      'network'
    );
  });

  it('classifies status 401 as auth', () => {
    expect(classifyMutationError(namedError('AuthApiError', 'Unauthorized', { status: 401 }))).toBe('auth');
  });

  it('classifies code PGRST301 as auth', () => {
    expect(classifyMutationError(namedError('PostgrestError', 'JWT invalid', { code: 'PGRST301' }))).toBe('auth');
  });

  it('classifies a message containing "JWT expired" as auth', () => {
    expect(classifyMutationError(new Error('JWT expired'))).toBe('auth');
  });

  it('classifies a PostgrestError with a check-constraint code as rejected', () => {
    expect(classifyMutationError(namedError('PostgrestError', 'violates check constraint', { code: '23514' }))).toBe(
      'rejected'
    );
  });

  it('classifies a PostgrestError with an RLS-denial code as rejected', () => {
    expect(classifyMutationError(namedError('PostgrestError', 'permission denied', { code: '42501' }))).toBe(
      'rejected'
    );
  });

  it('classifies an AppError as rejected (never retried, never network)', () => {
    expect(classifyMutationError(new AppError('errors.userNotFound'))).toBe('rejected');
  });

  it('classifies a plain unrelated error as rejected', () => {
    expect(classifyMutationError(new Error('Invalid input'))).toBe('rejected');
  });

  it('classifies a non-Error value as rejected', () => {
    expect(classifyMutationError('boom')).toBe('rejected');
  });

  // The real runtime shape from `const { error } = await supabase.from(...)...`
  // (no .throwOnError()) is a plain object, never an Error instance — see
  // network-error.ts's isNetworkError comment. These mirror that exactly.
  it('classifies a plain-object PostgREST network failure (empty code) as network', () => {
    expect(classifyMutationError({ message: 'FetchError: Network request failed', code: '' })).toBe('network');
  });

  it('classifies a plain-object 401 status as auth', () => {
    expect(classifyMutationError({ message: 'Unauthorized', status: 401 })).toBe('auth');
  });

  it('classifies a plain-object check-constraint rejection as rejected', () => {
    expect(classifyMutationError({ message: 'violates check constraint', code: '23514' })).toBe('rejected');
  });

  // Giving up DELETES the queued change, so anything that is not positively a
  // server refusal must be retried. These mirror what postgrest-js returns
  // (without .throwOnError()) for a gateway failure: `{ message: <body> }`
  // with NO code field at all (PostgrestBuilder.processResponse).
  it('classifies a plain-object error with no code (e.g. a 503 text body) as network, not rejected', () => {
    expect(classifyMutationError({ message: 'upstream connect error or disconnect/reset before headers' })).toBe(
      'network'
    );
  });

  it('classifies a plain-object error with a non-JSON HTML body and no code as network', () => {
    expect(classifyMutationError({ message: '<html><body>Bad Gateway</body></html>' })).toBe('network');
  });

  it.each(['08006', '08001', '53300', '57P03', '40001', '40P01', 'PGRST000', 'PGRST001', 'PGRST002'])(
    'classifies the transient-unavailability code %s as network',
    (code) => {
      expect(classifyMutationError({ message: 'database unavailable', code })).toBe('network');
    }
  );

  it.each(['23505', '23514', '23503', '42501', '22P02', 'PGRST116'])(
    'still classifies the genuine server-refusal code %s as rejected',
    (code) => {
      expect(classifyMutationError({ message: 'refused', code })).toBe('rejected');
    }
  );

  it('does not retry forever on a bug in our own code (a real Error with no code and no network text)', () => {
    expect(classifyMutationError(new TypeError("Cannot read properties of undefined (reading 'id')"))).toBe(
      'rejected'
    );
  });
});

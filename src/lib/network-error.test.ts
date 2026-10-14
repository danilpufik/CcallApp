import { AppError } from './app-error';
import { isNetworkError } from './network-error';

function namedError(name: string, message: string): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

describe('isNetworkError', () => {
  it.each(['Network request failed', 'Failed to fetch', 'Load failed'])(
    'is true for a TypeError with message %s',
    (message) => {
      expect(isNetworkError(new TypeError(message))).toBe(true);
    }
  );

  it('is true for any error whose message mentions "network"', () => {
    expect(isNetworkError(new Error('A network error occurred'))).toBe(true);
  });

  it('is true for a supabase-js AuthRetryableFetchError (duck-typed by name)', () => {
    expect(isNetworkError(namedError('AuthRetryableFetchError', 'Service temporarily unavailable'))).toBe(true);
  });

  it('is true for a supabase-js FunctionsFetchError (duck-typed by name)', () => {
    expect(isNetworkError(namedError('FunctionsFetchError', 'Failed to send a request to the Edge Function'))).toBe(
      true
    );
  });

  it('is false for a PostgrestError-shaped object carrying a code', () => {
    const error = Object.assign(new Error('duplicate key value violates unique constraint'), {
      name: 'PostgrestError',
      code: '23505',
    });
    expect(isNetworkError(error)).toBe(false);
  });

  it('is false for a permission-denied PostgrestError even though unrelated to network', () => {
    const error = Object.assign(new Error('permission denied for table profiles'), {
      name: 'PostgrestError',
      code: '42501',
    });
    expect(isNetworkError(error)).toBe(false);
  });

  it('is false for an AppError, even if its message happens to be set', () => {
    expect(isNetworkError(new AppError('errors.userNotFound'))).toBe(false);
  });

  it('is false for a plain unrelated error', () => {
    expect(isNetworkError(new Error('Invalid input'))).toBe(false);
  });

  // This codebase never calls .throwOnError() — it always destructures
  // `{ error } = await supabase.from(...)...` — so the real runtime shape of
  // every Supabase/PostgREST failure is a plain object, not an Error
  // instance (confirmed in postgrest-js's PostgrestBuilder source). A plain
  // `instanceof Error` check would silently misclassify every one of these.
  it('is true for a plain-object (non-Error) PostgREST network failure with an empty code', () => {
    expect(
      isNetworkError({
        message: 'FetchError: Network request failed',
        details: '',
        hint: '',
        code: '',
      })
    ).toBe(true);
  });

  it('is false for a plain-object (non-Error) PostgrestError carrying a real code', () => {
    expect(
      isNetworkError({
        message: 'duplicate key value violates unique constraint',
        details: '',
        hint: '',
        code: '23505',
      })
    ).toBe(false);
  });

  it('is false for a non-Error value', () => {
    expect(isNetworkError('network request failed')).toBe(false);
    expect(isNetworkError(null)).toBe(false);
    expect(isNetworkError(undefined)).toBe(false);
  });
});

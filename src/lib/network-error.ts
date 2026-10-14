import { AppError } from './app-error';

const NETWORK_MESSAGE_PATTERNS = ['network request failed', 'failed to fetch', 'load failed', 'network'];

// Error class names that duck-type-match supabase-js's network-failure
// errors (AuthRetryableFetchError, FunctionsFetchError) without importing
// those transitive packages directly.
const NETWORK_ERROR_NAMES = new Set(['AuthRetryableFetchError', 'FunctionsFetchError']);

function hasStringMessage(value: unknown): value is { message: string; name?: unknown; code?: unknown } {
  return typeof value === 'object' && value !== null && typeof (value as { message?: unknown }).message === 'string';
}

/**
 * True for a network/connectivity failure (fetch couldn't reach the
 * server at all); false for a server response that failed for some other
 * reason (a PostgREST error with a `code`, or an AppError we threw
 * ourselves). Used in stage 2 to distinguish "retry when back online" from
 * "the server rejected this".
 *
 * Deliberately does NOT require `error instanceof Error`: this codebase
 * always destructures `{ error } = await supabase.from(...)...` rather than
 * calling `.throwOnError()`, and postgrest-js's PostgrestBuilder returns
 * that `error` as a plain parsed-JSON object in that case (confirmed in
 * node_modules/@supabase/postgrest-js/src/PostgrestBuilder.ts) — never a
 * real `PostgrestError` instance. A client-side fetch failure there also
 * comes back as a plain object with `code: ''` (its code/hint are
 * deliberately left blank per that same source), not a thrown `TypeError`.
 */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof AppError) {
    return false;
  }
  if (!hasStringMessage(error)) {
    return false;
  }
  // A non-empty `code` is a real server-side rejection code (e.g. '23505',
  // '42501') — not a network failure. postgrest-js leaves `code` as an empty
  // string specifically for client-side network errors, so only a non-empty
  // value counts here.
  if (typeof error.code === 'string' && error.code.length > 0) {
    return false;
  }
  if (typeof error.name === 'string' && NETWORK_ERROR_NAMES.has(error.name)) {
    return true;
  }
  const message = error.message.toLowerCase();
  return NETWORK_MESSAGE_PATTERNS.some((pattern) => message.includes(pattern));
}

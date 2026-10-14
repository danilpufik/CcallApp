import { isNetworkError } from './network-error';

export type MutationErrorClass = 'network' | 'auth' | 'rejected';

const AUTH_EXPIRED_PATTERN = /jwt expired/i;

// Deliberately duck-typed rather than requiring `error instanceof Error` —
// see network-error.ts's isNetworkError for why: a PostgREST-origin error in
// this codebase is always a plain object, never a real Error instance.
function isAuthExpiredError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const status = (error as { status?: unknown }).status;
  const code = (error as { code?: unknown }).code;
  const message = (error as { message?: unknown }).message;
  if (status === 401) {
    return true;
  }
  if (code === 'PGRST301') {
    return true;
  }
  return typeof message === 'string' && AUTH_EXPIRED_PATTERN.test(message);
}

// SQLSTATE classes / PostgREST codes that mean "the database or gateway is
// momentarily unavailable", not "the server refused this change": connection
// exceptions (08xxx), insufficient resources (53xxx), cannot-connect-now
// (57P03 and neighbours), serialization failure / deadlock (40001, 40P01), and
// PostgREST's own "could not connect / schema cache not ready" codes.
const TRANSIENT_CODE_PATTERN = /^(08\w{3}|53\w{3}|57P0\d|40001|40P01|PGRST00[0-2])$/;

function nonEmptyCode(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && code.length > 0 ? code : null;
}

/**
 * Classifies a mutation failure so the queue knows whether to keep retrying
 * (network/auth — both temporary) or give up (rejected — the server
 * permanently refused this change, e.g. a check constraint or RLS denial).
 *
 * Giving up DELETES the user's queued change, so 'rejected' is reserved for
 * errors that positively look like a server refusal: a real Postgres/PostgREST
 * `code` that is not a transient-unavailability code. Anything postgrest-js
 * returns WITHOUT a code is a transport/gateway failure, not a verdict on the
 * data — e.g. a 502/503/520 or a paused Supabase project comes back as
 * `{ message: <non-JSON body> }` with no code at all (see PostgrestBuilder.
 * processResponse) — so it is retried. A genuine `Error` instance that
 * matches nothing above (a bug in our own code) is 'rejected', not retried
 * forever.
 * 'auth' covers an expired JWT specifically; if the session is truly dead,
 * that surfaces as SIGNED_OUT separately, which already clears the queue.
 */
export function classifyMutationError(error: unknown): MutationErrorClass {
  if (isNetworkError(error)) {
    return 'network';
  }
  if (isAuthExpiredError(error)) {
    return 'auth';
  }
  const code = nonEmptyCode(error);
  if (code !== null) {
    return TRANSIENT_CODE_PATTERN.test(code) ? 'network' : 'rejected';
  }
  const isPostgrestShapedObject =
    typeof error === 'object' &&
    error !== null &&
    !(error instanceof Error) &&
    typeof (error as { message?: unknown }).message === 'string';
  return isPostgrestShapedObject ? 'network' : 'rejected';
}

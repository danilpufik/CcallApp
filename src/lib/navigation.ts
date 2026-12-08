import type { Href, ImperativeRouter } from 'expo-router';

/**
 * `router.back()` with a safe fallback — on web, a user who reloads the
 * page (or opens a deep link) directly on a stack screen has no history to
 * go back to, so a bare `back()` does nothing. Replaces to `fallback`
 * ('/' — the signed-in root) whenever there's nothing to go back to.
 */
export function goBackOr(router: ImperativeRouter, fallback: Href = '/'): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}

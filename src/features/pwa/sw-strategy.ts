// Mirrors the caching strategy implemented in `public/sw.js`. That file is
// served to the browser as a plain static asset (no bundler touches
// `public/**`), so it cannot `import` this module — the two must be kept in
// sync by hand. This copy exists purely so the decision logic has a jest
// test; `public/sw.js`'s own comments point back here.
export type SwCacheStrategy = 'network-only' | 'cache-first' | 'network-first';

export function strategyForRequest(
  pathname: string,
  options: { method: string; isNavigation: boolean; sameOrigin: boolean }
): SwCacheStrategy {
  if (options.method !== 'GET' || !options.sameOrigin) {
    return 'network-only';
  }
  if (pathname.startsWith('/_expo/static/')) {
    return 'cache-first';
  }
  if (options.isNavigation) {
    return 'network-first';
  }
  return 'network-only';
}

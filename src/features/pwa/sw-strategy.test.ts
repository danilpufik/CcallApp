import { strategyForRequest } from './sw-strategy';

describe('strategyForRequest', () => {
  it('never caches non-GET requests', () => {
    expect(strategyForRequest('/_expo/static/js/web/entry.js', { method: 'POST', isNavigation: false, sameOrigin: true })).toBe('network-only');
  });

  it('never caches cross-origin requests (Supabase, Open Food Facts, ...)', () => {
    expect(strategyForRequest('/rest/v1/food_logs', { method: 'GET', isNavigation: false, sameOrigin: false })).toBe('network-only');
  });

  it('uses cache-first for hashed static bundles', () => {
    expect(strategyForRequest('/_expo/static/js/web/entry-abc123.js', { method: 'GET', isNavigation: false, sameOrigin: true })).toBe('cache-first');
    expect(strategyForRequest('/_expo/static/css/global-abc123.css', { method: 'GET', isNavigation: false, sameOrigin: true })).toBe('cache-first');
  });

  it('uses network-first for page navigations', () => {
    expect(strategyForRequest('/settings', { method: 'GET', isNavigation: true, sameOrigin: true })).toBe('network-first');
  });

  it('falls back to network-only for other same-origin GETs (manifest, icons, sw.js itself)', () => {
    expect(strategyForRequest('/manifest.json', { method: 'GET', isNavigation: false, sameOrigin: true })).toBe('network-only');
    expect(strategyForRequest('/icon-192.png', { method: 'GET', isNavigation: false, sameOrigin: true })).toBe('network-only');
  });
});

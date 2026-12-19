// Mera PWA service worker.
//
// Bump CACHE_VERSION on every deploy that changes SHELL_URLS below (the
// hashed /_expo/static/** files always get a new cache entry automatically
// because their URL itself changes, so they don't need a version bump).
var CACHE_VERSION = 'mera-v1';

// The minimal offline "app shell" — just enough to boot the JS router so a
// previously-visited page can re-render from its own runtime-cached data
// (TanStack Query's persisted cache) while fully offline. Individual route
// HTML/JS/CSS still come from the runtime cache (see `onFetch` below) once
// they've been visited at least once online.
var SHELL_URLS = ['/', '/manifest.json'];

// Decision logic duplicated from `src/features/pwa/sw-strategy.ts` (jest
// tested there) — this file is a plain static asset, not bundled by Metro,
// so it cannot `import` that module. Keep the two in sync by hand.
function strategyForRequest(pathname, options) {
  if (options.method !== 'GET' || !options.sameOrigin) {
    return 'network-only';
  }
  if (pathname.indexOf('/_expo/static/') === 0) {
    return 'cache-first';
  }
  if (options.isNavigation) {
    return 'network-first';
  }
  return 'network-only';
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(function (cache) {
      return cache.addAll(SHELL_URLS);
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) {
            return key !== CACHE_VERSION;
          })
          .map(function (key) {
            return caches.delete(key);
          })
      );
    })
  );
  // Deliberately NOT calling `clients.claim()` here: claiming immediately
  // would hand already-open tabs to the new worker mid-session, which can
  // serve a newer shell than the JS currently running in memory expects.
  // Letting each tab pick up the new worker on its own next full reload
  // (the standard SW lifecycle) avoids that mismatch.
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  var url = new URL(request.url);
  var strategy = strategyForRequest(url.pathname, {
    method: request.method,
    isNavigation: request.mode === 'navigate',
    sameOrigin: url.origin === self.location.origin,
  });

  if (strategy === 'network-only') {
    return; // let the browser handle it normally — most requests end up here
  }

  if (strategy === 'cache-first') {
    event.respondWith(
      caches.match(request).then(function (cached) {
        if (cached) {
          return cached;
        }
        return fetch(request).then(function (response) {
          // Only successful responses are cached — a transient 404/5xx must
          // never get pinned under an immutable hashed URL.
          if (response.ok) {
            var copy = response.clone();
            caches.open(CACHE_VERSION).then(function (cache) {
              cache.put(request, copy);
            });
          }
          return response;
        });
      })
    );
    return;
  }

  // network-first (navigations): try the network so users always get the
  // latest deployed page when online, cache a copy of what succeeded, and
  // only fall back to the cached shell if the network request fails
  // outright (offline).
  event.respondWith(
    fetch(request)
      .then(function (response) {
        // Same rule as above: never cache an error page as the offline shell.
        if (response.ok) {
          var copy = response.clone();
          caches.open(CACHE_VERSION).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      })
      .catch(function () {
        return caches.match(request).then(function (cached) {
          return cached || caches.match('/');
        });
      })
  );
});

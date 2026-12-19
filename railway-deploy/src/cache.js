'use strict';

class PlatformError extends Error {
  constructor(reason, message) {
    super(message);
    this.name = 'PlatformError';
    this.reason = reason;
  }
}

/**
 * Per-platform cache with TTL, request de-duplication, stale-on-error,
 * and error back-off.
 */
function createPlatformCache() {
  const store = new Map(); // key -> { value, fetchedAt, stale }
  const inFlight = new Map(); // key -> Promise

  function run(key, ttlMs, loader, staleMs = 10_000) {
    const now = Date.now();
    const hit = store.get(key);
    if (hit && !hit.stale && now - hit.fetchedAt < ttlMs) {
      return Promise.resolve(hit.value);
    }
    if (inFlight.has(key)) return inFlight.get(key);

    const p = loader()
      .then((value) => {
        store.set(key, { value, fetchedAt: Date.now(), stale: false });
        inFlight.delete(key);
        return value;
      })
      .catch((err) => {
        inFlight.delete(key);
        const prev = store.get(key);
        // stale-on-error: keep last good data if within stale window
        if (prev && now - prev.fetchedAt < staleMs + ttlMs) {
          const staleVal = { ...prev.value, stale: true };
          store.set(key, { value: staleVal, fetchedAt: prev.fetchedAt, stale: true });
          return staleVal;
        }
        throw err;
      });
    inFlight.set(key, p);
    return p;
  }

  return { run };
}

module.exports = { createPlatformCache, PlatformError };

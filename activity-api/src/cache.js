'use strict';

/** Error with a machine-readable reason the frontend can map to a friendly message. */
class PlatformError extends Error {
  constructor(reason, message) {
    super(message || reason);
    this.reason = reason;
  }
}

function errorResult(err) {
  const reason = err instanceof PlatformError ? err.reason : (err && err.name === 'TimeoutError' ? 'timeout' : 'unexpected');
  const message = err instanceof PlatformError ? err.message : 'The service could not be reached.';
  // Log the reason only: never URLs, headers or tokens.
  console.error(`[platform] failed: ${reason}`);
  return { status: 'error', reason, message, items: [], fetchedAt: new Date().toISOString() };
}

const markStale = (value, fail) => ({ ...value, stale: true, lastError: { reason: fail.reason } });

/**
 * Per-platform cache with:
 *  - TTL,
 *  - request de-duplication (one upstream call for concurrent visitors),
 *  - stale-on-error (keep showing the last good data if the platform fails),
 *  - short error back-off so a broken platform is not hammered.
 */
function createPlatformCache() {
  const entries = new Map();
  return async function run(name, ttlMs, loader, errorTtlMs = 60_000) {
    let e = entries.get(name);
    if (!e) {
      e = { value: null, at: 0, fail: null, failAt: 0, inflight: null };
      entries.set(name, e);
    }
    const now = Date.now();
    if (e.inflight) return e.inflight;
    if (e.value && now - e.at < ttlMs) return e.value;
    if (e.fail && now - e.failAt < errorTtlMs) return e.value ? markStale(e.value, e.fail) : e.fail;
    e.inflight = (async () => {
      try {
        const v = await loader();
        e.value = v; e.at = Date.now(); e.fail = null;
        return v;
      } catch (err) {
        const f = errorResult(err);
        e.fail = f; e.failAt = Date.now();
        return e.value ? markStale(e.value, f) : f;
      } finally {
        e.inflight = null;
      }
    })();
    return e.inflight;
  };
}

module.exports = { PlatformError, createPlatformCache };

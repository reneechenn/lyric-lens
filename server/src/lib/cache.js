/**
 * Tiny in-memory LRU cache with a time-to-live.
 * Map keeps insertion order, so the first key is always the least recently used.
 */
class LruCache {
  constructor({ max = 500, ttlMs = 1000 * 60 * 60 * 12 } = {}) {
    this.max = max;
    this.ttlMs = ttlMs;
    this.map = new Map();
  }

  get(key) {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    if (hit.expires < Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    // refresh recency
    this.map.delete(key);
    this.map.set(key, hit);
    return hit.value;
  }

  set(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, expires: Date.now() + this.ttlMs });
    while (this.map.size > this.max) {
      this.map.delete(this.map.keys().next().value);
    }
  }
}

/**
 * Wrap an async function so concurrent calls with the same key share one
 * promise and results are cached. Failed calls are not cached.
 */
function memoizeAsync(cache, keyFn, fn) {
  const inflight = new Map();
  return async (...args) => {
    const key = keyFn(...args);
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    if (inflight.has(key)) return inflight.get(key);
    const p = fn(...args)
      .then((value) => {
        cache.set(key, value);
        return value;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  };
}

module.exports = { LruCache, memoizeAsync };

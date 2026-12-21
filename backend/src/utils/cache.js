import { getRedisClient, isRedisConnected } from '../config/redis.js';

// Cache TTL constants matching assignment specification
export const CACHE_TTL = {
  ANALYTICS: 15 * 60, // 15 minutes (900 seconds)
  CATEGORIES: 60 * 60, // 1 hour (3600 seconds)
};

// Performance telemetry for demonstrating caching effectiveness
const telemetry = {
  hits: 0,
  misses: 0,
  invalidations: 0,
  writes: 0,
  hitDurationsMs: [],
  missDurationsMs: [],
  recentEvents: [], // capped ring buffer of last 25 cache operations
  startedAt: new Date().toISOString(),
};

const MAX_SAMPLES = 200;
const MAX_EVENTS = 25;

function pushBounded(arr, value, max) {
  arr.push(value);
  if (arr.length > max) arr.shift();
}

export function recordCacheEvent({ key, status, durationMs, ttlSeconds, scope }) {
  if (status === 'HIT') {
    telemetry.hits += 1;
    pushBounded(telemetry.hitDurationsMs, durationMs, MAX_SAMPLES);
  } else if (status === 'MISS') {
    telemetry.misses += 1;
    pushBounded(telemetry.missDurationsMs, durationMs, MAX_SAMPLES);
  } else if (status === 'INVALIDATE') {
    telemetry.invalidations += 1;
  }

  pushBounded(
    telemetry.recentEvents,
    {
      key,
      status,
      scope: scope || (key.startsWith('analytics:') ? 'analytics' : key.startsWith('categories:') ? 'categories' : 'other'),
      durationMs: Number(durationMs.toFixed(2)),
      ttlSeconds: ttlSeconds ?? null,
      timestamp: new Date().toISOString(),
    },
    MAX_EVENTS
  );
}

export async function cacheGet(key) {
  const redis = getRedisClient();
  if (!redis) return null;
  try {
    const raw = await redis.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.warn(`[Cache] GET failed for ${key}:`, err.message);
    return null;
  }
}

export async function cacheSet(key, value, ttlSeconds) {
  const redis = getRedisClient();
  if (!redis) return false;
  try {
    await redis.setEx(key, ttlSeconds, JSON.stringify(value));
    telemetry.writes += 1;
    return true;
  } catch (err) {
    console.warn(`[Cache] SET failed for ${key}:`, err.message);
    return false;
  }
}

export async function cacheDeleteByPattern(pattern) {
  const redis = getRedisClient();
  if (!redis) return 0;
  let deleted = 0;
  try {
    let cursor = 0;
    do {
      const reply = await redis.scan(cursor, { MATCH: pattern, COUNT: 100 });
      cursor = Number(reply.cursor);
      if (reply.keys.length > 0) {
        deleted += await redis.del(reply.keys);
      }
    } while (cursor !== 0);
  } catch (err) {
    console.warn(`[Cache] SCAN/DEL failed for ${pattern}:`, err.message);
  }
  return deleted;
}

export async function invalidateUserAnalytics(userId) {
  const start = performance.now();
  const userDeleted = await cacheDeleteByPattern(`analytics:user:${userId}:*`);
  // Admin global analytics must also refresh when any user's transaction mutates
  const globalDeleted = await cacheDeleteByPattern('analytics:scope:all:*');
  const total = userDeleted + globalDeleted;
  recordCacheEvent({
    key: `analytics:user:${userId}:*`,
    status: 'INVALIDATE',
    durationMs: performance.now() - start,
    scope: 'analytics',
  });
  return total;
}

export async function invalidateAllAnalytics() {
  const start = performance.now();
  const deleted = await cacheDeleteByPattern('analytics:*');
  recordCacheEvent({
    key: 'analytics:*',
    status: 'INVALIDATE',
    durationMs: performance.now() - start,
    scope: 'analytics',
  });
  return deleted;
}

export async function invalidateCategories() {
  const start = performance.now();
  const deleted = await cacheDeleteByPattern('categories:*');
  recordCacheEvent({
    key: 'categories:*',
    status: 'INVALIDATE',
    durationMs: performance.now() - start,
    scope: 'categories',
  });
  return deleted;
}

export async function flushAppCache() {
  const a = await invalidateAllAnalytics();
  const c = await invalidateCategories();
  return a + c;
}

function average(nums) {
  if (!nums.length) return 0;
  return Number((nums.reduce((sum, n) => sum + n, 0) / nums.length).toFixed(2));
}

export async function getCacheMetrics() {
  const redis = getRedisClient();
  const totalLookups = telemetry.hits + telemetry.misses;
  const hitRate = totalLookups > 0 ? Number(((telemetry.hits / totalLookups) * 100).toFixed(1)) : 0;
  const avgHitMs = average(telemetry.hitDurationsMs);
  const avgMissMs = average(telemetry.missDurationsMs);
  const speedup = avgHitMs > 0 && avgMissMs > 0 ? Number((avgMissMs / avgHitMs).toFixed(1)) : 0;

  let activeKeys = [];
  let keyCount = 0;
  if (redis) {
    try {
      const keys = [];
      let cursor = 0;
      do {
        const reply = await redis.scan(cursor, { MATCH: '*', COUNT: 100 });
        cursor = Number(reply.cursor);
        keys.push(...reply.keys);
      } while (cursor !== 0 && keys.length < 200);
      keyCount = keys.length;
      const sample = keys.slice(0, 12);
      activeKeys = await Promise.all(
        sample.map(async (k) => ({
          key: k,
          ttl: await redis.ttl(k),
        }))
      );
    } catch {
      // Ignore introspection errors
    }
  }

  return {
    redisConnected: isRedisConnected(),
    engine: isRedisConnected() ? 'Redis' : 'Disconnected',
    ttlPolicy: {
      analyticsSeconds: CACHE_TTL.ANALYTICS,
      analyticsLabel: '15 min',
      categoriesSeconds: CACHE_TTL.CATEGORIES,
      categoriesLabel: '1 hour',
    },
    hits: telemetry.hits,
    misses: telemetry.misses,
    writes: telemetry.writes,
    invalidations: telemetry.invalidations,
    totalLookups,
    hitRate,
    avgHitMs,
    avgMissMs,
    speedupFactor: speedup,
    keyCount,
    activeKeys,
    recentEvents: [...telemetry.recentEvents].reverse(),
    startedAt: telemetry.startedAt,
  };
}


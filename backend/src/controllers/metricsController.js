import { flushAppCache, getCacheMetrics } from '../utils/cache.js';

export async function cacheMetrics(_req, res, next) {
  try {
    const metrics = await getCacheMetrics();
    return res.json(metrics);
  } catch (err) {
    return next(err);
  }
}

export async function clearCache(_req, res, next) {
  try {
    const deletedKeys = await flushAppCache();
    const metrics = await getCacheMetrics();
    return res.json({ message: 'Cache invalidated', deletedKeys, metrics });
  } catch (err) {
    return next(err);
  }
}


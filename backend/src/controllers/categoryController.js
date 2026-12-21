import { z } from 'zod';
import { query } from '../config/db.js';
import {
  CACHE_TTL,
  cacheGet,
  cacheSet,
  invalidateCategories,
  recordCacheEvent,
} from '../utils/cache.js';

const categorySchema = z.object({
  name: z.string().min(2).max(80),
  type: z.enum(['income', 'expense']),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default('#64748B'),
  icon: z.string().min(1).max(40).optional().default('tag'),
});

export async function listCategories(req, res, next) {
  const start = performance.now();
  try {
    const typeFilter = req.query.type === 'income' || req.query.type === 'expense' ? req.query.type : 'all';
    const cacheKey = `categories:list:${typeFilter}`;

    const cached = await cacheGet(cacheKey);
    if (cached) {
      const durationMs = performance.now() - start;
      recordCacheEvent({
        key: cacheKey,
        status: 'HIT',
        durationMs,
        ttlSeconds: CACHE_TTL.CATEGORIES,
        scope: 'categories',
      });
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('X-Cache-Key', cacheKey);
      res.setHeader('X-Cache-TTL', String(CACHE_TTL.CATEGORIES));
      return res.json({ categories: cached, cached: true, ttl: CACHE_TTL.CATEGORIES });
    }

    const params = [];
    let sql = 'SELECT id, name, type, color, icon, created_at FROM categories';
    if (typeFilter !== 'all') {
      params.push(typeFilter);
      sql += ' WHERE type = $1';
    }
    sql += ' ORDER BY type ASC, name ASC';

    const result = await query(sql, params);
    await cacheSet(cacheKey, result.rows, CACHE_TTL.CATEGORIES);

    const durationMs = performance.now() - start;
    recordCacheEvent({
      key: cacheKey,
      status: 'MISS',
      durationMs,
      ttlSeconds: CACHE_TTL.CATEGORIES,
      scope: 'categories',
    });
    res.setHeader('X-Cache', 'MISS');
    res.setHeader('X-Cache-Key', cacheKey);
    res.setHeader('X-Cache-TTL', String(CACHE_TTL.CATEGORIES));
    return res.json({ categories: result.rows, cached: false, ttl: CACHE_TTL.CATEGORIES });
  } catch (err) {
    return next(err);
  }
}

export async function createCategory(req, res, next) {
  try {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed' });
    }

    const { name, type, color, icon } = parsed.data;
    const result = await query(
      `INSERT INTO categories (name, type, color, icon)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, type, color, icon, created_at`,
      [name, type, color, icon]
    );

    await invalidateCategories();
    return res.status(201).json({ category: result.rows[0] });
  } catch (err) {
    return next(err);
  }
}

export async function deleteCategory(req, res, next) {
  try {
    const result = await query('DELETE FROM categories WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found.' });
    }
    await invalidateCategories();
    return res.json({ message: 'Category deleted', id: result.rows[0].id });
  } catch (err) {
    return next(err);
  }
}


import { Router } from 'express';
import { cacheMetrics, clearCache } from '../controllers/metricsController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

// All authenticated users can view cache effectiveness metrics
router.get('/cache', cacheMetrics);

// Only admin can manually flush the entire Redis cache
router.post('/cache/flush', requireRole('admin'), clearCache);

export default router;


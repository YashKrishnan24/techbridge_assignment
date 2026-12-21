import { Router } from 'express';
import { getAnalytics } from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/auth.js';
import { analyticsLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// Accessible to all roles including read-only; rate-limited to 50 req/hour; cached 15m in Redis
router.get('/', authenticate, analyticsLimiter, getAnalytics);

export default router;


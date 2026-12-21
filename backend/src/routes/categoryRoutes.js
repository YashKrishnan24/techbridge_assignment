import { Router } from 'express';
import {
  createCategory,
  deleteCategory,
  listCategories,
} from '../controllers/categoryController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

// Cached in Redis for 1 hour (3600s)
router.get('/', listCategories);

// Only admin can manage global categories
router.post('/', requireRole('admin'), createCategory);
router.delete('/:id', requireRole('admin'), deleteCategory);

export default router;


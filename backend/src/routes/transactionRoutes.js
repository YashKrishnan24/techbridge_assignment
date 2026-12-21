import { Router } from 'express';
import {
  createTransaction,
  deleteTransaction,
  getTransactionById,
  listTransactions,
  updateTransaction,
} from '../controllers/transactionController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { transactionLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(authenticate, transactionLimiter);

// Accessible to all authenticated roles (admin, user, read-only)
router.get('/', listTransactions);
router.get('/:id', getTransactionById);

// Write operations restricted to admin and user (read-only is blocked with 403)
router.post('/', requireRole('admin', 'user'), createTransaction);
router.put('/:id', requireRole('admin', 'user'), updateTransaction);
router.delete('/:id', requireRole('admin', 'user'), deleteTransaction);

export default router;


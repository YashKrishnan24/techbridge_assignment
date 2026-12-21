import { Router } from 'express';
import { deleteUser, listUsers, updateUserRole } from '../controllers/userController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

// Strictly admin-only routes
router.use(authenticate, requireRole('admin'));

router.get('/', listUsers);
router.patch('/:id/role', updateUserRole);
router.delete('/:id', deleteUser);

export default router;


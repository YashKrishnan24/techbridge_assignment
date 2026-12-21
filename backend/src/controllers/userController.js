import { z } from 'zod';
import { query } from '../config/db.js';
import { invalidateAllAnalytics } from '../utils/cache.js';

const updateRoleSchema = z.object({
  role: z.enum(['admin', 'user', 'read-only']),
});

export async function listUsers(_req, res, next) {
  try {
    const result = await query(
      `SELECT
        u.id,
        u.name,
        u.email,
        u.role,
        u.created_at,
        COUNT(t.id)::int AS transaction_count,
        COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0)::float AS total_income,
        COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0)::float AS total_expense
       FROM users u
       LEFT JOIN transactions t ON t.user_id = u.id
       GROUP BY u.id
       ORDER BY u.created_at ASC`
    );

    const users = result.rows.map((u) => ({
      ...u,
      balance: Number((u.total_income - u.total_expense).toFixed(2)),
    }));

    return res.json({ users });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserRole(req, res, next) {
  try {
    const parsed = updateRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid role. Must be admin, user, or read-only.' });
    }

    if (req.params.id === req.user.id && parsed.data.role !== 'admin') {
      return res.status(400).json({ error: 'Admins cannot demote their own active account.' });
    }

    const result = await query(
      `UPDATE users SET role = $1 WHERE id = $2
       RETURNING id, name, email, role, created_at`,
      [parsed.data.role, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
}

export async function deleteUser(req, res, next) {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own active account.' });
    }

    const result = await query('DELETE FROM users WHERE id = $1 RETURNING id, email', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await invalidateAllAnalytics();
    return res.json({ message: 'User deleted.', user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
}


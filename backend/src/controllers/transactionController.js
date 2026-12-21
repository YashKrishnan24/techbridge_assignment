import { z } from 'zod';
import { query } from '../config/db.js';
import { invalidateUserAnalytics } from '../utils/cache.js';

const transactionSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount: z.coerce.number().positive('Amount must be greater than 0').max(100000000),
  description: z.string().min(2, 'Description is required').max(255),
  categoryId: z.string().uuid('Valid category ID required').nullable().optional(),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  notes: z.string().max(1000).nullable().optional(),
});

const updateTransactionSchema = transactionSchema.partial();

const ALLOWED_SORTS = {
  date: 't.transaction_date',
  amount: 't.amount',
  description: 't.description',
  category: 'c.name',
  created: 't.created_at',
};

export async function listTransactions(req, res, next) {
  try {
    const isAdmin = req.user.role === 'admin';
    const scopeAll = isAdmin && req.query.scope === 'all';

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const maxLimit = req.query.mode === 'virtual' ? 1000 : 100;
    const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const type = req.query.type === 'income' || req.query.type === 'expense' ? req.query.type : null;
    const categoryId = typeof req.query.categoryId === 'string' && req.query.categoryId.trim() ? req.query.categoryId.trim() : null;
    const startDate = typeof req.query.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.startDate) ? req.query.startDate : null;
    const endDate = typeof req.query.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.endDate) ? req.query.endDate : null;

    const sortColumn = ALLOWED_SORTS[req.query.sortBy] || ALLOWED_SORTS.date;
    const sortDir = req.query.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const conditions = [];
    const params = [];

    if (!scopeAll) {
      params.push(req.user.id);
      conditions.push(`t.user_id = $${params.length}`);
    } else if (req.query.userId) {
      params.push(req.query.userId);
      conditions.push(`t.user_id = $${params.length}`);
    }

    if (type) {
      params.push(type);
      conditions.push(`t.type = $${params.length}`);
    }

    if (categoryId) {
      params.push(categoryId);
      conditions.push(`t.category_id = $${params.length}`);
    }

    if (startDate) {
      params.push(startDate);
      conditions.push(`t.transaction_date >= $${params.length}`);
    }

    if (endDate) {
      params.push(endDate);
      conditions.push(`t.transaction_date <= $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(t.description ILIKE $${params.length} OR COALESCE(t.notes, '') ILIKE $${params.length} OR COALESCE(c.name, '') ILIKE $${params.length})`
      );
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    // Total count & summary for filtered dataset
    const summarySql = `
      SELECT
        COUNT(*)::int AS total_count,
        COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0)::float AS total_income,
        COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0)::float AS total_expense
      FROM transactions t
      LEFT JOIN categories c ON c.id = t.category_id
      ${whereClause}
    `;
    const summaryResult = await query(summarySql, params);
    const summary = summaryResult.rows[0];
    const total = summary.total_count;

    const listParams = [...params, limit, offset];
    const listSql = `
      SELECT
        t.id,
        t.user_id,
        u.name AS user_name,
        u.email AS user_email,
        t.category_id,
        c.name AS category_name,
        c.color AS category_color,
        c.icon AS category_icon,
        t.type,
        t.amount::float AS amount,
        t.description,
        t.notes,
        TO_CHAR(t.transaction_date, 'YYYY-MM-DD') AS transaction_date,
        t.created_at,
        t.updated_at
      FROM transactions t
      LEFT JOIN categories c ON c.id = t.category_id
      LEFT JOIN users u ON u.id = t.user_id
      ${whereClause}
      ORDER BY ${sortColumn} ${sortDir}, t.created_at DESC
      LIMIT $${listParams.length - 1} OFFSET $${listParams.length}
    `;
    const listResult = await query(listSql, listParams);

    return res.json({
      transactions: listResult.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary: {
        totalIncome: Number(summary.total_income.toFixed(2)),
        totalExpense: Number(summary.total_expense.toFixed(2)),
        net: Number((summary.total_income - summary.total_expense).toFixed(2)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getTransactionById(req, res, next) {
  try {
    const result = await query(
      `SELECT
        t.id, t.user_id, u.name AS user_name, u.email AS user_email,
        t.category_id, c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
        t.type, t.amount::float AS amount, t.description, t.notes,
        TO_CHAR(t.transaction_date, 'YYYY-MM-DD') AS transaction_date,
        t.created_at, t.updated_at
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN users u ON u.id = t.user_id
       WHERE t.id = $1`,
      [req.params.id]
    );

    const tx = result.rows[0];
    if (!tx) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    if (req.user.role !== 'admin' && tx.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: cannot access another user transaction.' });
    }

    return res.json({ transaction: tx });
  } catch (err) {
    return next(err);
  }
}

export async function createTransaction(req, res, next) {
  try {
    const parsed = transactionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Validation failed',
        issues: parsed.error.issues,
      });
    }

    const { type, amount, description, categoryId, transactionDate, notes } = parsed.data;
    const ownerId = req.user.role === 'admin' && req.body.userId ? req.body.userId : req.user.id;

    const inserted = await query(
      `INSERT INTO transactions (user_id, category_id, type, amount, description, notes, transaction_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [ownerId, categoryId || null, type, amount, description, notes || null, transactionDate]
    );

    // Fetch enriched record with category join
    const result = await query(
      `SELECT
        t.id, t.user_id, u.name AS user_name,
        t.category_id, c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
        t.type, t.amount::float AS amount, t.description, t.notes,
        TO_CHAR(t.transaction_date, 'YYYY-MM-DD') AS transaction_date,
        t.created_at, t.updated_at
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN users u ON u.id = t.user_id
       WHERE t.id = $1`,
      [inserted.rows[0].id]
    );

    await invalidateUserAnalytics(ownerId);
    return res.status(201).json({ transaction: result.rows[0] });
  } catch (err) {
    return next(err);
  }
}

export async function updateTransaction(req, res, next) {
  try {
    const parsed = updateTransactionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Validation failed',
        issues: parsed.error.issues,
      });
    }

    const existingRes = await query('SELECT id, user_id FROM transactions WHERE id = $1', [req.params.id]);
    const existing = existingRes.rows[0];
    if (!existing) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    if (req.user.role !== 'admin' && existing.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: cannot modify another user transaction.' });
    }

    const fieldMap = {
      type: 'type',
      amount: 'amount',
      description: 'description',
      categoryId: 'category_id',
      transactionDate: 'transaction_date',
      notes: 'notes',
    };

    const sets = [];
    const params = [];
    for (const [key, column] of Object.entries(fieldMap)) {
      if (parsed.data[key] !== undefined) {
        params.push(parsed.data[key]);
        sets.push(`${column} = $${params.length}`);
      }
    }

    if (sets.length === 0) {
      return res.status(400).json({ error: 'No valid fields provided for update.' });
    }

    params.push(req.params.id);
    await query(
      `UPDATE transactions SET ${sets.join(', ')} WHERE id = $${params.length}`,
      params
    );

    const updated = await query(
      `SELECT
        t.id, t.user_id, u.name AS user_name,
        t.category_id, c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
        t.type, t.amount::float AS amount, t.description, t.notes,
        TO_CHAR(t.transaction_date, 'YYYY-MM-DD') AS transaction_date,
        t.created_at, t.updated_at
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN users u ON u.id = t.user_id
       WHERE t.id = $1`,
      [req.params.id]
    );

    await invalidateUserAnalytics(existing.user_id);
    return res.json({ transaction: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
}

export async function deleteTransaction(req, res, next) {
  try {
    const existingRes = await query('SELECT id, user_id FROM transactions WHERE id = $1', [req.params.id]);
    const existing = existingRes.rows[0];
    if (!existing) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    if (req.user.role !== 'admin' && existing.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: cannot delete another user transaction.' });
    }

    await query('DELETE FROM transactions WHERE id = $1', [req.params.id]);
    await invalidateUserAnalytics(existing.user_id);

    return res.json({ message: 'Transaction deleted successfully.', id: req.params.id });
  } catch (err) {
    return next(err);
  }
}


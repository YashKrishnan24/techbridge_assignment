import { query } from '../config/db.js';
import {
  CACHE_TTL,
  cacheGet,
  cacheSet,
  recordCacheEvent,
} from '../utils/cache.js';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export async function getAnalytics(req, res, next) {
  const start = performance.now();
  try {
    const isAdmin = req.user.role === 'admin';
    const scopeAll = isAdmin && req.query.scope === 'all';
    const period = req.query.period === 'yearly' ? 'yearly' : 'monthly';
    const currentYear = new Date().getFullYear();
    const year = Math.min(2100, Math.max(2000, Number.parseInt(req.query.year, 10) || currentYear));

    // Optional single-month deep dive (1-12) when period === 'monthly'
    const rawMonth = Number.parseInt(req.query.month, 10);
    const month =
      period === 'monthly' && Number.isInteger(rawMonth) && rawMonth >= 1 && rawMonth <= 12
        ? rawMonth
        : null;

    const monthKey = month ? `:m${month}` : ':mall';
    const cacheKey = scopeAll
      ? `analytics:scope:all:${period}:${year}${period === 'monthly' ? monthKey : ''}`
      : `analytics:user:${req.user.id}:${period}:${year}${period === 'monthly' ? monthKey : ''}`;

    const cached = await cacheGet(cacheKey);
    if (cached) {
      const durationMs = performance.now() - start;
      recordCacheEvent({
        key: cacheKey,
        status: 'HIT',
        durationMs,
        ttlSeconds: CACHE_TTL.ANALYTICS,
        scope: 'analytics',
      });
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('X-Cache-Key', cacheKey);
      res.setHeader('X-Cache-TTL', String(CACHE_TTL.ANALYTICS));
      return res.json({
        ...cached,
        cache: {
          status: 'HIT',
          key: cacheKey,
          ttlSeconds: CACHE_TTL.ANALYTICS,
          durationMs: Number(durationMs.toFixed(2)),
        },
      });
    }

    const userFilter = scopeAll ? '' : 'WHERE t.user_id = $1';
    const userParams = scopeAll ? [] : [req.user.id];

    const yearCondition = scopeAll
      ? `WHERE EXTRACT(YEAR FROM t.transaction_date) = $1`
      : `WHERE t.user_id = $1 AND EXTRACT(YEAR FROM t.transaction_date) = $2`;
    const yearParams = scopeAll ? [year] : [req.user.id, year];

    const monthCondition = scopeAll
      ? `WHERE EXTRACT(YEAR FROM t.transaction_date) = $1 AND EXTRACT(MONTH FROM t.transaction_date) = $2`
      : `WHERE t.user_id = $1 AND EXTRACT(YEAR FROM t.transaction_date) = $2 AND EXTRACT(MONTH FROM t.transaction_date) = $3`;
    const monthParams = scopeAll ? [year, month] : [req.user.id, year, month];

    const summaryCondition = period === 'yearly' ? userFilter : month ? monthCondition : yearCondition;
    const summaryParams = period === 'yearly' ? userParams : month ? monthParams : yearParams;

    // 1. Summary KPIs
    const summaryRes = await query(
      `SELECT
        COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0)::float AS total_income,
        COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0)::float AS total_expense,
        COUNT(*)::int AS transaction_count,
        COALESCE(AVG(CASE WHEN t.type = 'expense' THEN t.amount END), 0)::float AS avg_expense,
        COALESCE(AVG(CASE WHEN t.type = 'income' THEN t.amount END), 0)::float AS avg_income
       FROM transactions t
       ${summaryCondition}`,
      summaryParams
    );
    const s = summaryRes.rows[0];
    const totalIncome = Number(s.total_income.toFixed(2));
    const totalExpense = Number(s.total_expense.toFixed(2));
    const balance = Number((totalIncome - totalExpense).toFixed(2));
    const savingsRate = totalIncome > 0 ? Number((((totalIncome - totalExpense) / totalIncome) * 100).toFixed(1)) : 0;

    // 2. Category breakdown (expenses + income)
    const categoryRes = await query(
      `SELECT
        COALESCE(c.id::text, 'uncategorized') AS category_id,
        COALESCE(c.name, 'Uncategorized') AS name,
        COALESCE(c.color, '#94A3B8') AS color,
        t.type,
        SUM(t.amount)::float AS total,
        COUNT(*)::int AS count
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       ${summaryCondition}
       GROUP BY c.id, c.name, c.color, t.type
       ORDER BY total DESC`,
      summaryParams
    );

    const expenseByCategory = categoryRes.rows
      .filter((r) => r.type === 'expense')
      .map((r) => ({
        categoryId: r.category_id,
        name: r.name,
        color: r.color,
        value: Number(r.total.toFixed(2)),
        count: r.count,
        percentage: totalExpense > 0 ? Number(((r.total / totalExpense) * 100).toFixed(1)) : 0,
      }));

    const incomeByCategory = categoryRes.rows
      .filter((r) => r.type === 'income')
      .map((r) => ({
        categoryId: r.category_id,
        name: r.name,
        color: r.color,
        value: Number(r.total.toFixed(2)),
        count: r.count,
        percentage: totalIncome > 0 ? Number(((r.total / totalIncome) * 100).toFixed(1)) : 0,
      }));

    // 3. Monthly trends for selected year (always full 12 months for context)
    const monthlyRes = await query(
      `SELECT
        EXTRACT(MONTH FROM t.transaction_date)::int AS month,
        COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0)::float AS income,
        COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0)::float AS expense
       FROM transactions t
       ${yearCondition}
       GROUP BY month
       ORDER BY month ASC`,
      yearParams
    );

    const monthlyMap = new Map(monthlyRes.rows.map((r) => [r.month, r]));
    const monthlyTrends = MONTH_NAMES.map((label, idx) => {
      const row = monthlyMap.get(idx + 1);
      const income = Number((row?.income || 0).toFixed(2));
      const expense = Number((row?.expense || 0).toFixed(2));
      return {
        month: label,
        monthIndex: idx + 1,
        income,
        expense,
        net: Number((income - expense).toFixed(2)),
      };
    });

    // 3b. Daily trends when a specific month is selected
    let dailyTrends = [];
    if (month) {
      const daysInMonth = new Date(year, month, 0).getDate();
      const dailyRes = await query(
        `SELECT
          EXTRACT(DAY FROM t.transaction_date)::int AS day,
          COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0)::float AS income,
          COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0)::float AS expense
         FROM transactions t
         ${monthCondition}
         GROUP BY day
         ORDER BY day ASC`,
        monthParams
      );
      const dailyMap = new Map(dailyRes.rows.map((r) => [r.day, r]));
      dailyTrends = Array.from({ length: daysInMonth }, (_, i) => {
        const d = i + 1;
        const row = dailyMap.get(d);
        const income = Number((row?.income || 0).toFixed(2));
        const expense = Number((row?.expense || 0).toFixed(2));
        return {
          day: String(d),
          dayIndex: d,
          income,
          expense,
          net: Number((income - expense).toFixed(2)),
        };
      });
    }

    // 4. Yearly overview across all years present
    const yearlyRes = await query(
      `SELECT
        EXTRACT(YEAR FROM t.transaction_date)::int AS year,
        COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0)::float AS income,
        COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0)::float AS expense
       FROM transactions t
       ${userFilter}
       GROUP BY year
       ORDER BY year ASC`,
      userParams
    );

    const yearlyTrends = yearlyRes.rows.map((r) => {
      const income = Number(r.income.toFixed(2));
      const expense = Number(r.expense.toFixed(2));
      return {
        year: String(r.year),
        income,
        expense,
        net: Number((income - expense).toFixed(2)),
      };
    });

    const availableYears = yearlyRes.rows.map((r) => r.year);
    if (!availableYears.includes(currentYear)) availableYears.push(currentYear);
    availableYears.sort((a, b) => b - a);

    // 5. Recent transactions preview (scoped to selected period/year/month)
    const recentRes = await query(
      `SELECT
        t.id, t.type, t.amount::float AS amount, t.description,
        TO_CHAR(t.transaction_date, 'YYYY-MM-DD') AS transaction_date,
        c.name AS category_name, c.color AS category_color, u.name AS user_name
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN users u ON u.id = t.user_id
       ${summaryCondition}
       ORDER BY t.transaction_date DESC, t.created_at DESC
       LIMIT 6`,
      summaryParams
    );

    const payload = {
      scope: scopeAll ? 'all' : 'personal',
      period,
      year,
      month,
      availableYears,
      summary: {
        totalIncome,
        totalExpense,
        balance,
        savingsRate,
        transactionCount: s.transaction_count,
        avgExpense: Number(s.avg_expense.toFixed(2)),
        avgIncome: Number(s.avg_income.toFixed(2)),
      },
      monthlyTrends,
      dailyTrends,
      yearlyTrends,
      expenseByCategory,
      incomeByCategory,
      recentTransactions: recentRes.rows,
      generatedAt: new Date().toISOString(),
    };

    await cacheSet(cacheKey, payload, CACHE_TTL.ANALYTICS);

    const durationMs = performance.now() - start;
    recordCacheEvent({
      key: cacheKey,
      status: 'MISS',
      durationMs,
      ttlSeconds: CACHE_TTL.ANALYTICS,
      scope: 'analytics',
    });
    res.setHeader('X-Cache', 'MISS');
    res.setHeader('X-Cache-Key', cacheKey);
    res.setHeader('X-Cache-TTL', String(CACHE_TTL.ANALYTICS));

    return res.json({
      ...payload,
      cache: {
        status: 'MISS',
        key: cacheKey,
        ttlSeconds: CACHE_TTL.ANALYTICS,
        durationMs: Number(durationMs.toFixed(2)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

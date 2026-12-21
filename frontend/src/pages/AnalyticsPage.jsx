import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, TrendingDown, TrendingUp } from 'lucide-react';
import { SpendingLineChart } from '../components/dashboard/SpendingLineChart';
import { IncomeExpenseBarChart } from '../components/dashboard/IncomeExpenseBarChart';
import { CategoryPieChart } from '../components/dashboard/CategoryPieChart';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api, extractErrorMessage } from '../services/api';
import { MONTH_OPTIONS, getMonthDateRange } from '../utils/format';

export default function AnalyticsPage() {
  const { isAdmin } = useAuth();
  const { formatCurrency } = useTheme();
  const currentYear = new Date().getFullYear();

  const [period, setPeriod] = useState('monthly');
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(null);
  const [scope, setScope] = useState('personal');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/analytics', {
        params: {
          period,
          year,
          month: period === 'monthly' && month ? month : undefined,
          scope: isAdmin ? scope : 'personal',
        },
      });
      setData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [period, year, month, scope, isAdmin]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // useMemo: compute peak month, lowest spend month, and average monthly metrics
  const insights = useMemo(() => {
    const months = (data?.monthlyTrends || []).filter((m) => m.income > 0 || m.expense > 0);
    if (months.length === 0) {
      return { avgMonthlyIncome: 0, avgMonthlyExpense: 0, highestSpendMonth: null, bestSavingsMonth: null };
    }
    const avgMonthlyIncome = months.reduce((s, m) => s + m.income, 0) / months.length;
    const avgMonthlyExpense = months.reduce((s, m) => s + m.expense, 0) / months.length;
    const highestSpendMonth = months.reduce((a, b) => (b.expense > a.expense ? b : a));
    const bestSavingsMonth = months.reduce((a, b) => (b.net > a.net ? b : a));
    return { avgMonthlyIncome, avgMonthlyExpense, highestSpendMonth, bestSavingsMonth };
  }, [data]);

  if (loading && !data) return <DashboardSkeleton />;

  const selectedMonthObj = period === 'monthly' && month ? MONTH_OPTIONS.find((m) => m.value === month) : null;
  const chartData =
    period === 'yearly'
      ? data?.yearlyTrends || []
      : selectedMonthObj
        ? data?.dailyTrends || []
        : data?.monthlyTrends || [];
  const xKey = period === 'yearly' ? 'year' : selectedMonthObj ? 'day' : 'month';
  const monthTxHref = selectedMonthObj
    ? (() => {
        const { startDate, endDate } = getMonthDateRange(year, selectedMonthObj.value);
        return `/transactions?startDate=${startDate}&endDate=${endDate}`;
      })()
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Financial Analytics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Deep-dive trends, category shares, and cached summary metrics (15 min Redis TTL).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111824] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="personal">My Analytics</option>
              <option value="all">All Users</option>
            </select>
          )}
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111824] p-0.5 text-xs">
            {['monthly', 'yearly'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-lg px-3 py-1.5 font-medium capitalize transition-colors ${
                  period === p ? 'bg-slate-900 text-white dark:bg-emerald-600' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          {period === 'monthly' && (
            <>
              <select
                value={month || ''}
                onChange={(e) => setMonth(e.target.value ? Number(e.target.value) : null)}
                aria-label="Month"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111824] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="">All Months</option>
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                aria-label="Year"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111824] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {(data?.availableYears || [currentYear]).map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Selected Month Deep-Dive Banner */}
      {selectedMonthObj && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular">
            <span className="font-semibold">
              {selectedMonthObj.label} {year} Deep Dive:
            </span>
            <span>Income: <strong>{formatCurrency(data?.summary?.totalIncome || 0)}</strong></span>
            <span>Expenses: <strong>{formatCurrency(data?.summary?.totalExpense || 0)}</strong></span>
            <span>Net: <strong>{formatCurrency(data?.summary?.balance || 0, { signed: true })}</strong></span>
            <span>Savings Rate: <strong>{data?.summary?.savingsRate || 0}%</strong></span>
          </div>
          {monthTxHref && (
            <Link
              to={monthTxHref}
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
            >
              Inspect {data?.summary?.transactionCount || 0} entries <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}

      {/* Calculated Insights Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-500" /> Avg Monthly Income
          </div>
          <p className="mt-2 text-xl font-semibold text-slate-900 dark:text-white tabular">
            {formatCurrency(insights.avgMonthlyIncome)}
          </p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <TrendingDown className="h-3.5 w-3.5 text-rose-500" /> Avg Monthly Expense
          </div>
          <p className="mt-2 text-xl font-semibold text-slate-900 dark:text-white tabular">
            {formatCurrency(insights.avgMonthlyExpense)}
          </p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Calendar className="h-3.5 w-3.5 text-amber-500" /> Peak Spend Month
          </div>
          <p className="mt-2 text-xl font-semibold text-slate-900 dark:text-white tabular">
            {insights.highestSpendMonth ? insights.highestSpendMonth.month : '—'}
          </p>
          {insights.highestSpendMonth && (
            <p className="text-[11px] text-slate-400 tabular">
              {formatCurrency(insights.highestSpendMonth.expense)}
            </p>
          )}
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Calendar className="h-3.5 w-3.5 text-indigo-500" /> Best Savings Month
          </div>
          <p className="mt-2 text-xl font-semibold text-slate-900 dark:text-white tabular">
            {insights.bestSavingsMonth ? insights.bestSavingsMonth.month : '—'}
          </p>
          {insights.bestSavingsMonth && (
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 tabular">
              {formatCurrency(insights.bestSavingsMonth.net, { signed: true })}
            </p>
          )}
        </div>
      </div>

      {/* Charts */}
      <SpendingLineChart
        data={chartData}
        xKey={xKey}
        height={320}
        title={
          selectedMonthObj
            ? `Daily Cash Flow — ${selectedMonthObj.label} ${year}`
            : period === 'yearly'
              ? 'Yearly Cash Flow Trajectory'
              : `Monthly Cash Flow Trajectory (${year})`
        }
        subtitle={
          selectedMonthObj
            ? 'Day-by-day income, expenses, and net savings'
            : 'Comparing income, expenses, and net savings'
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <IncomeExpenseBarChart
          data={chartData}
          xKey={xKey}
          height={290}
          title={selectedMonthObj ? `Daily Income vs Expenses — ${selectedMonthObj.short} ${year}` : 'Income vs Expenses'}
        />
        <CategoryPieChart
          data={data?.expenseByCategory || []}
          title="Expense Distribution"
          subtitle={
            selectedMonthObj
              ? `Category share in ${selectedMonthObj.label} ${year}`
              : 'Proportional breakdown across categories'
          }
          height={230}
        />
      </div>

      {/* Category Breakdown Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 dark:border-slate-800/80 px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Category-wise Expense Breakdown
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {selectedMonthObj ? `${selectedMonthObj.label} ${year} — ranked by expenditure` : 'Ranked by total expenditure'}
            </p>
          </div>
          {monthTxHref && (
            <Link
              to={monthTxHref}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              View transactions →
            </Link>
          )}
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
          {(data?.expenseByCategory || []).map((cat) => (
            <div key={cat.categoryId} className="px-5 py-3.5 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="font-medium text-slate-800 dark:text-slate-100">{cat.name}</span>
                  <span className="text-xs text-slate-400">{cat.count} entries</span>
                </div>
                <div className="flex items-center gap-3 tabular">
                  <span className="text-xs text-slate-400">{cat.percentage}%</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {formatCurrency(cat.value)}
                  </span>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, cat.percentage)}%`, backgroundColor: cat.color }}
                />
              </div>
            </div>
          ))}
          {(!data?.expenseByCategory || data.expenseByCategory.length === 0) && (
            <p className="px-5 py-10 text-center text-xs text-slate-400">No expense categories yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}


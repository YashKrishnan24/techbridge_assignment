import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  PiggyBank,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { KpiCard } from '../components/dashboard/KpiCard';
import { SpendingLineChart } from '../components/dashboard/SpendingLineChart';
import { IncomeExpenseBarChart } from '../components/dashboard/IncomeExpenseBarChart';
import { CategoryPieChart } from '../components/dashboard/CategoryPieChart';
import { CacheMetricsCard } from '../components/dashboard/CacheMetricsCard';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../components/ui/Toast';
import {
  api,
  extractErrorMessage,
  getLastTelemetry,
  subscribeTelemetry,
} from '../services/api';
import { MONTH_OPTIONS, formatDate, getMonthDateRange } from '../utils/format';

export default function DashboardPage() {
  const { user, isAdmin, isReadOnly } = useAuth();
  const { formatCurrency } = useTheme();
  const { push } = useToast();

  const currentYear = new Date().getFullYear();
  const [period, setPeriod] = useState('monthly');
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(null); // null = all months of selected year
  const [scope, setScope] = useState('personal');

  const [data, setData] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [lastCache, setLastCache] = useState(getLastTelemetry);
  const [loading, setLoading] = useState(true);
  const [benchmarking, setBenchmarking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => subscribeTelemetry((entry) => setLastCache(entry)), []);

  const fetchMetrics = useCallback(async () => {
    try {
      const res = await api.get('/metrics/cache');
      setMetrics(res.data);
    } catch {
      // Telemetry is optional on dashboard
    }
  }, []);

  const fetchAnalytics = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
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
        await fetchMetrics();
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load dashboard analytics.'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [period, year, month, scope, isAdmin, fetchMetrics]
  );

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleBenchmark = useCallback(async () => {
    setBenchmarking(true);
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
      const cacheInfo = res.data?.cache;
      await fetchMetrics();
      if (cacheInfo) {
        push(
          `Cache ${cacheInfo.status} in ${cacheInfo.durationMs}ms (TTL ${cacheInfo.ttlSeconds}s)`,
          cacheInfo.status === 'HIT' ? 'success' : 'info'
        );
      }
    } catch (err) {
      push(extractErrorMessage(err), 'error');
    } finally {
      setBenchmarking(false);
    }
  }, [period, year, month, scope, isAdmin, fetchMetrics, push]);

  if (loading && !data) return <DashboardSkeleton />;

  const summary = data?.summary || {
    totalIncome: 0,
    totalExpense: 0,
    balance: 0,
    savingsRate: 0,
    transactionCount: 0,
  };
  const selectedMonthObj = period === 'monthly' && month ? MONTH_OPTIONS.find((m) => m.value === month) : null;
  const periodLabel = period === 'yearly' ? 'All-time cumulative' : selectedMonthObj ? `${selectedMonthObj.label} ${year}` : `Across ${year}`;
  const chartData =
    period === 'yearly'
      ? data?.yearlyTrends || []
      : selectedMonthObj
        ? data?.dailyTrends || []
        : data?.monthlyTrends || [];
  const xKey = period === 'yearly' ? 'year' : selectedMonthObj ? 'day' : 'month';
  const viewAllHref = selectedMonthObj
    ? (() => {
        const { startDate, endDate } = getMonthDateRange(year, selectedMonthObj.value);
        return `/transactions?startDate=${startDate}&endDate=${endDate}`;
      })()
    : '/transactions';

  return (
    <div className="space-y-6">
      {/* Greeting & Controls Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {isReadOnly ? 'Read-only Overview' : isAdmin && scope === 'all' ? 'Platform-wide Overview' : 'Financial Overview'}
          </p>
          <h2 className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Good to see you, {user?.name?.split(' ')[0]}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111824] p-0.5 text-xs">
              {['personal', 'all'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScope(s)}
                  className={`rounded-lg px-3 py-1.5 font-medium capitalize transition-colors ${
                    scope === s
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {s === 'all' ? 'All Users' : 'My Data'}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111824] p-0.5 text-xs">
            {['monthly', 'yearly'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-lg px-3 py-1.5 font-medium capitalize transition-colors ${
                  period === p
                    ? 'bg-slate-900 text-white dark:bg-emerald-600'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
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
                className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111824] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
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
                className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111824] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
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

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Net Balance"
          value={formatCurrency(summary.balance)}
          subtitle={periodLabel}
          icon={Wallet}
          accent="indigo"
          trend={{
            positive: summary.balance >= 0,
            label: summary.balance >= 0 ? 'Positive' : 'Deficit',
          }}
        />
        <KpiCard
          title="Total Income"
          value={formatCurrency(summary.totalIncome)}
          subtitle={`Avg ${formatCurrency(summary.avgIncome || 0)} per entry`}
          icon={TrendingUp}
          accent="emerald"
        />
        <KpiCard
          title="Total Expenses"
          value={formatCurrency(summary.totalExpense)}
          subtitle={`Avg ${formatCurrency(summary.avgExpense || 0)} per entry`}
          icon={TrendingDown}
          accent="rose"
        />
        <KpiCard
          title="Savings Rate"
          value={`${summary.savingsRate}%`}
          subtitle={`${summary.transactionCount} transactions tracked`}
          icon={PiggyBank}
          accent={summary.savingsRate >= 20 ? 'emerald' : 'slate'}
        />
      </div>

      {/* Primary Charts Grid: Line + Donut Pie */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SpendingLineChart
            data={chartData}
            xKey={xKey}
            title={
              period === 'yearly'
                ? 'Yearly Cash Flow Trends'
                : selectedMonthObj
                  ? `Daily Trends — ${selectedMonthObj.label} ${year}`
                  : `Monthly Trends (${year})`
            }
            subtitle={
              selectedMonthObj
                ? 'Day-by-day income, expenses, and net flow'
                : 'Income, expenses, and net savings trajectory'
            }
          />
        </div>
        <CategoryPieChart
          data={data?.expenseByCategory || []}
          title="Category Distribution"
          subtitle={selectedMonthObj ? `Expenses in ${selectedMonthObj.label} ${year}` : 'Share of total expenses'}
        />
      </div>

      {/* Secondary Row: Bar Chart + Recent Transactions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <IncomeExpenseBarChart
            data={chartData}
            xKey={xKey}
            title={
              period === 'yearly'
                ? 'Yearly Income vs Expenses'
                : selectedMonthObj
                  ? `Daily Income vs Expenses — ${selectedMonthObj.label} ${year}`
                  : `Income vs Expenses (${year})`
            }
            subtitle="Direct inflow and outflow comparison"
          />
        </div>

        <div className="card p-5 flex flex-col">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {selectedMonthObj ? `${selectedMonthObj.short} ${year} Activity` : 'Recent Activity'}
              </h3>
              <p className="text-xs text-slate-400">Latest entries</p>
            </div>
            <Link
              to={viewAllHref}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800/70">
            {(data?.recentTransactions || []).map((tx) => {
              const isIncome = tx.type === 'income';
              return (
                <div key={tx.id} className="flex items-center justify-between gap-2.5 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isIncome
                          ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/12 dark:text-emerald-400'
                          : 'bg-rose-50 text-rose-600 dark:bg-rose-500/12 dark:text-rose-400'
                      }`}
                    >
                      {isIncome ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                        {tx.description}
                      </p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {tx.category_name || 'Uncategorized'} · {formatDate(tx.transaction_date, { month: 'short', day: 'numeric' })}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-semibold tabular ${
                      isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {formatCurrency(isIncome ? tx.amount : -tx.amount, { signed: true })}
                  </span>
                </div>
              );
            })}
            {(!data?.recentTransactions || data.recentTransactions.length === 0) && (
              <p className="py-10 text-center text-xs text-slate-400">No transactions yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Live Redis Cache Telemetry */}
      <CacheMetricsCard
        metrics={metrics}
        lastCache={lastCache}
        onRefresh={fetchMetrics}
        onBenchmark={handleBenchmark}
        benchmarking={benchmarking}
      />
    </div>
  );
}


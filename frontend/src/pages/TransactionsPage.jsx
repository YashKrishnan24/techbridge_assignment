import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  Download,
  List,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import { TransactionModal } from '../components/transactions/TransactionModal';
import { TransactionDetailModal } from '../components/transactions/TransactionDetailModal';
import { TransactionRow } from '../components/transactions/TransactionRow';
import { VirtualTransactionList } from '../components/transactions/VirtualTransactionList';
import { PaginationBar } from '../components/transactions/PaginationBar';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../components/ui/Toast';
import { api, extractErrorMessage } from '../services/api';
import { exportTransactionsToCsv } from '../utils/format';

export default function TransactionsPage() {
  const { canEdit, isAdmin, isReadOnly } = useAuth();
  const { formatCurrency } = useTheme();
  const { push } = useToast();
  const [searchParams] = useSearchParams();
  const initialStart = searchParams.get('startDate') || '';
  const initialEnd = searchParams.get('endDate') || '';

  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({ totalIncome: 0, totalExpense: 0, net: 0 });
  const [loading, setLoading] = useState(true);

  // Filters & view mode
  const [viewMode, setViewMode] = useState('paginated'); // 'paginated' | 'virtual'
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [scope, setScope] = useState('personal');
  const [showFilters, setShowFilters] = useState(Boolean(initialStart || initialEnd));

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [viewingTx, setViewingTx] = useState(null);
  const [deletingTx, setDeletingTx] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Debounce search input
  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedSearch(search);
      setPagination((p) => ({ ...p, page: 1 }));
    }, 280);
    return () => clearTimeout(id);
  }, [search]);

  // Load categories (Redis cached for 1 hour on backend)
  useEffect(() => {
    api
      .get('/categories')
      .then((res) => setCategories(res.data.categories || []))
      .catch(() => {});
  }, []);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const isVirtual = viewMode === 'virtual';
      const res = await api.get('/transactions', {
        params: {
          page: isVirtual ? 1 : pagination.page,
          limit: isVirtual ? 1000 : pagination.limit,
          mode: viewMode,
          search: debouncedSearch || undefined,
          type: typeFilter !== 'all' ? typeFilter : undefined,
          categoryId: categoryFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          sortBy,
          sortOrder,
          scope: isAdmin ? scope : 'personal',
        },
      });
      setTransactions(res.data.transactions || []);
      setPagination((prev) => ({
        ...prev,
        ...res.data.pagination,
        limit: isVirtual ? prev.limit : res.data.pagination.limit,
      }));
      setSummary(res.data.summary || { totalIncome: 0, totalExpense: 0, net: 0 });
    } catch (err) {
      push(extractErrorMessage(err, 'Failed to load transactions.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [
    viewMode,
    pagination.page,
    pagination.limit,
    debouncedSearch,
    typeFilter,
    categoryFilter,
    startDate,
    endDate,
    sortBy,
    sortOrder,
    scope,
    isAdmin,
    push,
  ]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // useMemo: memoize client-side filtered/sorted view + computed averages for loaded rows
  const processedTransactions = useMemo(() => {
    let list = [...transactions];
    if (viewMode === 'virtual' && debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      list = list.filter(
        (t) =>
          t.description?.toLowerCase().includes(q) ||
          t.category_name?.toLowerCase().includes(q) ||
          t.notes?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [transactions, viewMode, debouncedSearch]);

  const loadedMetrics = useMemo(() => {
    const count = processedTransactions.length;
    if (count === 0) return { avgAmount: 0, incomeCount: 0, expenseCount: 0 };
    let total = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    for (const tx of processedTransactions) {
      total += Number(tx.amount) || 0;
      if (tx.type === 'income') incomeCount += 1;
      else expenseCount += 1;
    }
    return {
      avgAmount: total / count,
      incomeCount,
      expenseCount,
    };
  }, [processedTransactions]);

  // useCallback handlers passed to memoized TransactionRow children
  const handleOpenCreate = useCallback(() => {
    setEditingTx(null);
    setModalOpen(true);
  }, []);

  const handleView = useCallback((tx) => setViewingTx(tx), []);

  const handleEdit = useCallback((tx) => {
    setEditingTx(tx);
    setModalOpen(true);
  }, []);

  const handleRequestDelete = useCallback((tx) => setDeletingTx(tx), []);

  const handleSave = useCallback(
    async (payload, id) => {
      setSubmitting(true);
      try {
        if (id) {
          await api.put(`/transactions/${id}`, payload);
          push('Transaction updated & analytics cache invalidated.');
        } else {
          await api.post('/transactions', payload);
          push('Transaction added & analytics cache invalidated.');
        }
        setModalOpen(false);
        setEditingTx(null);
        await fetchTransactions();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: extractErrorMessage(err) };
      } finally {
        setSubmitting(false);
      }
    },
    [fetchTransactions, push]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deletingTx) return;
    setSubmitting(true);
    try {
      await api.delete(`/transactions/${deletingTx.id}`);
      push('Transaction deleted & cache invalidated.');
      setDeletingTx(null);
      await fetchTransactions();
    } catch (err) {
      push(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  }, [deletingTx, fetchTransactions, push]);

  const handleResetFilters = useCallback(() => {
    setSearch('');
    setDebouncedSearch('');
    setTypeFilter('all');
    setCategoryFilter('');
    setStartDate('');
    setEndDate('');
    setSortBy('date');
    setSortOrder('desc');
    setPagination((p) => ({ ...p, page: 1 }));
  }, []);

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            All Transactions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular">
            {pagination.total} matching entries · Avg {formatCurrency(loadedMetrics.avgAmount)} per row
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportTransactionsToCsv(processedTransactions)}
            disabled={processedTransactions.length === 0}
            className="btn-secondary !px-3.5 !py-2 !text-xs"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>

          {canEdit ? (
            <button type="button" onClick={handleOpenCreate} className="btn-primary !px-4 !py-2 !text-xs">
              <Plus className="h-4 w-4" /> Add Transaction
            </button>
          ) : (
            <button
              type="button"
              disabled
              title="Read-only users cannot add transactions"
              className="btn-primary !px-4 !py-2 !text-xs"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> View Only
            </button>
          )}
        </div>
      </div>

      {/* Read-only notice */}
      {isReadOnly && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/80 px-4 py-3 text-xs text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            You are signed in with a <strong>read-only</strong> role. You can search, filter, inspect details, and export data — adding, editing, and deleting are disabled.
          </span>
        </div>
      )}

      {/* Filtered Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="card px-4 py-3.5 flex items-center justify-between">
          <span className="text-xs text-slate-500 dark:text-slate-400">Filtered Income</span>
          <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular">
            {formatCurrency(summary.totalIncome, { signed: true })}
          </span>
        </div>
        <div className="card px-4 py-3.5 flex items-center justify-between">
          <span className="text-xs text-slate-500 dark:text-slate-400">Filtered Expense</span>
          <span className="text-sm font-semibold text-rose-600 dark:text-rose-400 tabular">
            {formatCurrency(-summary.totalExpense)}
          </span>
        </div>
        <div className="card px-4 py-3.5 flex items-center justify-between">
          <span className="text-xs text-slate-500 dark:text-slate-400">Net Total</span>
          <span
            className={`text-sm font-semibold tabular ${
              summary.net >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(summary.net, { signed: true })}
          </span>
        </div>
      </div>

      {/* Main Card with Toolbar + List */}
      <div className="card overflow-hidden">
        {/* Search & Filter Toolbar */}
        <div className="border-b border-slate-100 dark:border-slate-800/80 p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search description, category, or notes..."
                className="input-field pl-10 !py-2 !text-xs"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              aria-label="Filter by type"
              className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0C121B] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              aria-label="Filter by category"
              className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0C121B] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`btn-secondary !px-3 !py-2 !text-xs ${showFilters ? '!border-emerald-400 !text-emerald-600 dark:!text-emerald-400' : ''}`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
            </button>

            {/* View mode toggle: Paginated vs Virtual Scroll */}
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0C121B] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('paginated')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                  viewMode === 'paginated'
                    ? 'bg-white dark:bg-[#111824] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                <List className="h-3.5 w-3.5" /> Paginated
              </button>
              <button
                type="button"
                onClick={() => setViewMode('virtual')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                  viewMode === 'virtual'
                    ? 'bg-white dark:bg-[#111824] text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                <Zap className="h-3.5 w-3.5" /> Virtual Scroll
              </button>
            </div>
          </div>

          {showFilters && (
            <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/70 animate-fade-in">
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setPagination((p) => ({ ...p, page: 1 }));
                  }}
                  className="input-field !py-1.5 !text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPagination((p) => ({ ...p, page: 1 }));
                  }}
                  className="input-field !py-1.5 !text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                  Sort By
                </label>
                <select
                  value={`${sortBy}:${sortOrder}`}
                  onChange={(e) => {
                    const [col, ord] = e.target.value.split(':');
                    setSortBy(col);
                    setSortOrder(ord);
                    setPagination((p) => ({ ...p, page: 1 }));
                  }}
                  className="input-field !py-1.5 !text-xs cursor-pointer"
                >
                  <option value="date:desc">Newest First</option>
                  <option value="date:asc">Oldest First</option>
                  <option value="amount:desc">Highest Amount</option>
                  <option value="amount:asc">Lowest Amount</option>
                  <option value="description:asc">Description (A–Z)</option>
                  <option value="category:asc">Category (A–Z)</option>
                </select>
              </div>
              {isAdmin && (
                <div>
                  <label className="block text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                    Admin Scope
                  </label>
                  <select
                    value={scope}
                    onChange={(e) => {
                      setScope(e.target.value);
                      setPagination((p) => ({ ...p, page: 1 }));
                    }}
                    className="input-field !py-1.5 !text-xs cursor-pointer"
                  >
                    <option value="personal">My Transactions</option>
                    <option value="all">All Users</option>
                  </select>
                </div>
              )}
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white py-2 px-2"
              >
                Reset
              </button>
            </div>
          )}
        </div>

        {/* Content Body */}
        {loading ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : processedTransactions.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title="No transactions found"
            description="Try adjusting your search or filter criteria, or add a new transaction."
            action={
              canEdit ? (
                <button type="button" onClick={handleOpenCreate} className="btn-primary !text-xs">
                  <Plus className="h-4 w-4" /> Add Transaction
                </button>
              ) : null
            }
          />
        ) : viewMode === 'virtual' ? (
          <VirtualTransactionList
            transactions={processedTransactions}
            canEdit={canEdit}
            showOwner={isAdmin && scope === 'all'}
            onView={handleView}
            onEdit={handleEdit}
            onDelete={handleRequestDelete}
          />
        ) : (
          <>
            <div>
              {processedTransactions.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  canEdit={canEdit}
                  showOwner={isAdmin && scope === 'all'}
                  onView={handleView}
                  onEdit={handleEdit}
                  onDelete={handleRequestDelete}
                />
              ))}
            </div>
            <PaginationBar
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              limit={pagination.limit}
              onPageChange={(nextPage) => setPagination((p) => ({ ...p, page: nextPage }))}
              onLimitChange={(nextLimit) =>
                setPagination((p) => ({ ...p, limit: nextLimit, page: 1 }))
              }
            />
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      <TransactionModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSave}
        categories={categories}
        initialData={editingTx}
        submitting={submitting}
      />

      {/* Details Modal (available to read-only users too) */}
      <TransactionDetailModal
        transaction={viewingTx}
        onClose={() => setViewingTx(null)}
        canEdit={canEdit}
        onEdit={handleEdit}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        title="Delete Transaction"
        subtitle="This action permanently removes the entry and invalidates cached analytics."
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 text-xs">
            <p className="font-semibold text-slate-900 dark:text-white">{deletingTx?.description}</p>
            <p className="mt-1 text-slate-500 tabular">
              {deletingTx ? formatCurrency(deletingTx.amount) : ''} · {deletingTx?.transaction_date}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeletingTx(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={submitting}
              className="btn-danger"
            >
              {submitting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}


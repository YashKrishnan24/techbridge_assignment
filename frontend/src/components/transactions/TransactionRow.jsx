import { memo } from 'react';
import { ArrowDownLeft, ArrowUpRight, Eye, Pencil, Trash2 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { formatDate } from '../../utils/format';

/**
 * Memoized transaction row to prevent unnecessary re-renders during list interactions.
 */
export const TransactionRow = memo(function TransactionRow({
  tx,
  canEdit,
  showOwner = false,
  onView,
  onEdit,
  onDelete,
  variant = 'table',
}) {
  const { formatCurrency } = useTheme();
  const isIncome = tx.type === 'income';

  const content = (
    <div
      className={`group flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors ${
        variant === 'virtual' ? 'h-full border-b border-slate-100 dark:border-slate-800/70' : ''
      }`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            isIncome
              ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/12 dark:text-emerald-400'
              : 'bg-rose-50 text-rose-600 dark:bg-rose-500/12 dark:text-rose-400'
          }`}
        >
          {isIncome ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
        </div>

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onView(tx)}
            className="block truncate text-left text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
          >
            {tx.description}
          </button>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: tx.category_color || '#94A3B8' }}
              />
              {tx.category_name || 'Uncategorized'}
            </span>
            <span>·</span>
            <span className="tabular">{formatDate(tx.transaction_date, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
            {showOwner && tx.user_name && (
              <>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline text-indigo-500 dark:text-indigo-400">{tx.user_name}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <span
          className={`text-sm font-semibold tabular ${
            isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {formatCurrency(isIncome ? tx.amount : -tx.amount, { signed: true })}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onView(tx)}
            title="View details"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700/70 dark:hover:text-slate-200 transition-colors"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => onEdit(tx)}
                title="Edit transaction"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-400 transition-colors"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(tx)}
                title="Delete transaction"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return variant === 'virtual' ? (
    content
  ) : (
    <div className="border-b border-slate-100 dark:border-slate-800/70 last:border-b-0">{content}</div>
  );
});


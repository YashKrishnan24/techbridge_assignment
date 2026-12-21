import { Calendar, FileText, Tag, User } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useTheme } from '../../context/ThemeContext';
import { formatDate } from '../../utils/format';

export function TransactionDetailModal({ transaction, onClose, canEdit, onEdit }) {
  const { formatCurrency } = useTheme();
  if (!transaction) return null;

  const isIncome = transaction.type === 'income';

  return (
    <Modal
      open={Boolean(transaction)}
      onClose={onClose}
      title="Transaction Details"
      subtitle={`ID: ${transaction.id.slice(0, 8)}...`}
      maxWidth="max-w-md"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-2xl bg-slate-50 dark:bg-slate-800/50 p-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {transaction.type}
            </p>
            <p
              className={`mt-1 text-2xl font-semibold tabular ${
                isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatCurrency(isIncome ? transaction.amount : -transaction.amount, { signed: true })}
            </p>
          </div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-white"
            style={{ backgroundColor: transaction.category_color || '#64748B' }}
          >
            <Tag className="h-3 w-3" />
            {transaction.category_name || 'Uncategorized'}
          </span>
        </div>

        <dl className="space-y-3 text-sm">
          <div className="flex items-start justify-between gap-4">
            <dt className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <FileText className="h-3.5 w-3.5" /> Description
            </dt>
            <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
              {transaction.description}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Calendar className="h-3.5 w-3.5" /> Date
            </dt>
            <dd className="text-right text-slate-700 dark:text-slate-200 tabular">
              {formatDate(transaction.transaction_date)}
            </dd>
          </div>
          {transaction.user_name && (
            <div className="flex items-start justify-between gap-4">
              <dt className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <User className="h-3.5 w-3.5" /> Owner
              </dt>
              <dd className="text-right text-slate-700 dark:text-slate-200">
                {transaction.user_name}
              </dd>
            </div>
          )}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <dt className="text-xs text-slate-500 dark:text-slate-400 mb-1">Notes</dt>
            <dd className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {transaction.notes || 'No notes recorded.'}
            </dd>
          </div>
        </dl>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Close
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(transaction);
              }}
              className="btn-primary"
            >
              Edit Entry
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}


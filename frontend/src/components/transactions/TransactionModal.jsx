import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal } from '../ui/Modal';
import { todayISO } from '../../utils/format';

export function TransactionModal({
  open,
  onClose,
  onSubmit,
  categories = [],
  initialData = null,
  submitting = false,
}) {
  const isEditing = Boolean(initialData?.id);

  const [form, setForm] = useState({
    type: 'expense',
    amount: '',
    description: '',
    categoryId: '',
    transactionDate: todayISO(),
    notes: '',
  });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialData) {
      setForm({
        type: initialData.type || 'expense',
        amount: String(initialData.amount ?? ''),
        description: initialData.description || '',
        categoryId: initialData.category_id || '',
        transactionDate: initialData.transaction_date || todayISO(),
        notes: initialData.notes || '',
      });
    } else {
      const defaultCat = categories.find((c) => c.type === 'expense');
      setForm({
        type: 'expense',
        amount: '',
        description: '',
        categoryId: defaultCat?.id || '',
        transactionDate: todayISO(),
        notes: '',
      });
    }
  }, [open, initialData, categories]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === form.type),
    [categories, form.type]
  );

  const handleFieldChange = useCallback((field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError('');
  }, []);

  const handleTypeSwitch = useCallback(
    (nextType) => {
      const firstMatch = categories.find((c) => c.type === nextType);
      setForm((prev) => ({
        ...prev,
        type: nextType,
        categoryId: firstMatch?.id || '',
      }));
      setError('');
    },
    [categories]
  );

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      const amountNum = Number(form.amount);
      if (!Number.isFinite(amountNum) || amountNum <= 0) {
        setError('Please enter a valid positive amount.');
        return;
      }
      if (!form.description.trim() || form.description.trim().length < 2) {
        setError('Please enter a description (at least 2 characters).');
        return;
      }
      if (!form.transactionDate) {
        setError('Please select a transaction date.');
        return;
      }

      const payload = {
        type: form.type,
        amount: amountNum,
        description: form.description.trim(),
        categoryId: form.categoryId || null,
        transactionDate: form.transactionDate,
        notes: form.notes.trim() || null,
      };

      const result = await onSubmit(payload, initialData?.id);
      if (result && !result.ok) {
        setError(result.error || 'Could not save transaction.');
      }
    },
    [form, onSubmit, initialData]
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Transaction' : 'New Transaction'}
      subtitle={isEditing ? 'Update details and recalculate analytics cache.' : 'Log an income or expense entry.'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Segmented Income / Expense toggle */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/70 p-1">
          {['expense', 'income'].map((t) => {
            const active = form.type === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeSwitch(t)}
                className={`rounded-lg py-2 text-xs font-semibold capitalize transition-all ${
                  active
                    ? t === 'income'
                      ? 'bg-white dark:bg-[#111824] text-emerald-600 dark:text-emerald-400 shadow-sm'
                      : 'bg-white dark:bg-[#111824] text-rose-600 dark:text-rose-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Amount (INR ₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="0.00"
              value={form.amount}
              onChange={(e) => handleFieldChange('amount', e.target.value)}
              className="input-field tabular font-medium"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Date
            </label>
            <input
              type="date"
              required
              value={form.transactionDate}
              onChange={(e) => handleFieldChange('transactionDate', e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Description
          </label>
          <input
            type="text"
            required
            maxLength={255}
            placeholder={form.type === 'income' ? 'e.g. Monthly Salary Credit' : 'e.g. BigBasket Groceries'}
            value={form.description}
            onChange={(e) => handleFieldChange('description', e.target.value)}
            className="input-field"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Category
          </label>
          <select
            value={form.categoryId}
            onChange={(e) => handleFieldChange('categoryId', e.target.value)}
            className="input-field cursor-pointer"
          >
            <option value="">Uncategorized</option>
            {filteredCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Notes <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <textarea
            rows={2}
            maxLength={1000}
            placeholder="Add any receipt or context details..."
            value={form.notes}
            onChange={(e) => handleFieldChange('notes', e.target.value)}
            className="input-field resize-none"
          />
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Transaction'}
          </button>
        </div>
      </form>
    </Modal>
  );
}


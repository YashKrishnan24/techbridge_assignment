import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { TransactionRow } from './TransactionRow';

const ROW_HEIGHT = 64;

/**
 * True virtual scrolling list powered by @tanstack/react-virtual.
 * Only renders visible rows + overscan buffer in the DOM for 60fps performance on large datasets.
 */
export function VirtualTransactionList({
  transactions = [],
  canEdit,
  showOwner,
  onView,
  onEdit,
  onDelete,
}) {
  const parentRef = useRef(null);

  const rowVirtualizer = useVirtualizer({
    count: transactions.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();

  return (
    <div>
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/30 px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          Virtual scroll active — rendering <strong className="font-semibold text-slate-800 dark:text-slate-200 tabular">{virtualItems.length}</strong> of{' '}
          <strong className="font-semibold text-slate-800 dark:text-slate-200 tabular">{transactions.length}</strong> rows in DOM
        </span>
        <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
          @tanstack/react-virtual
        </span>
      </div>

      <div ref={parentRef} className="h-[520px] overflow-auto">
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {virtualItems.map((virtualRow) => {
            const tx = transactions[virtualRow.index];
            return (
              <div
                key={tx.id}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                <TransactionRow
                  tx={tx}
                  canEdit={canEdit}
                  showOwner={showOwner}
                  onView={onView}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  variant="virtual"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}


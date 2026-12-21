import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback((message, variant = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
    setTimeout(() => remove(id), 3600);
  }, [remove]);

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => {
          const Icon = t.variant === 'error' ? AlertCircle : t.variant === 'info' ? Info : CheckCircle2;
          const colors =
            t.variant === 'error'
              ? 'border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
              : t.variant === 'info'
                ? 'border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300'
                : 'border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300';
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-center gap-3 rounded-xl border bg-white/95 dark:bg-[#111824]/95 backdrop-blur-md px-4 py-3 shadow-lift animate-slide-up ${colors}`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <p className="text-xs font-medium text-slate-800 dark:text-slate-100 flex-1">{t.message}</p>
              <button
                type="button"
                onClick={() => remove(t.id)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}


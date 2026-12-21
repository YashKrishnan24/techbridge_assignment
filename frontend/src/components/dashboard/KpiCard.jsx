export function KpiCard({ title, value, subtitle, icon: Icon, accent = 'emerald', trend }) {
  const accentMap = {
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/12 dark:text-emerald-400',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-500/12 dark:text-rose-400',
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/12 dark:text-indigo-400',
    slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  };

  return (
    <div className="card p-5 hover:border-slate-300/90 dark:hover:border-slate-700/90 transition-all">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{title}</span>
        {Icon && (
          <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${accentMap[accent] || accentMap.slate}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white tabular">
          {value}
        </span>
        {trend && (
          <span
            className={`text-[11px] font-medium px-1.5 py-0.5 rounded-full ${
              trend.positive
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/12 dark:text-emerald-400'
                : 'bg-rose-50 text-rose-700 dark:bg-rose-500/12 dark:text-rose-400'
            }`}
          >
            {trend.label}
          </span>
        )}
      </div>
      {subtitle && (
        <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">{subtitle}</p>
      )}
    </div>
  );
}


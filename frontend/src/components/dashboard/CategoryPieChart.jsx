import { memo } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useTheme } from '../../context/ThemeContext';

export const CategoryPieChart = memo(function CategoryPieChart({
  data = [],
  title = 'Expense Breakdown',
  subtitle = 'By category',
  height = 220,
}) {
  const { formatCurrency } = useTheme();
  const topItems = data.slice(0, 6);

  return (
    <div className="card p-5 flex flex-col justify-between h-full">
      <div className="mb-2">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
        <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
      </div>

      {data.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-12 text-xs text-slate-400">
          No expense data for this period
        </div>
      ) : (
        <>
          <div style={{ width: '100%', height }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={2.5}
                  stroke="none"
                >
                  {data.map((entry) => (
                    <Cell key={entry.categoryId} fill={entry.color || '#64748B'} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/95 dark:bg-[#0D131D]/95 px-3 py-2 shadow-lift text-xs">
                        <p className="font-semibold text-slate-900 dark:text-white">{item.name}</p>
                        <p className="text-slate-600 dark:text-slate-300 tabular mt-0.5">
                          {formatCurrency(item.value)} ({item.percentage}%)
                        </p>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 space-y-2">
            {topItems.map((item) => (
              <div key={item.categoryId} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate text-slate-600 dark:text-slate-300">{item.name}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 tabular">
                  <span className="text-slate-400 text-[11px]">{item.percentage}%</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {formatCurrency(item.value, { compact: true })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
});


import { Activity, Database, RefreshCw, Zap } from 'lucide-react';

export function CacheMetricsCard({ metrics, lastCache, onRefresh, onBenchmark, benchmarking }) {
  if (!metrics) return null;

  const isHit = lastCache?.status === 'HIT';

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/12 dark:text-indigo-400">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Redis Cache Performance
            </h3>
            <p className="text-[11px] text-slate-400">
              Analytics TTL: {metrics.ttlPolicy?.analyticsLabel || '15 min'} · Categories TTL:{' '}
              {metrics.ttlPolicy?.categoriesLabel || '1 hour'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              metrics.redisConnected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
            }`}
          >
            <Database className="h-3 w-3" />
            {metrics.redisConnected ? 'Redis Connected' : 'Redis Offline'}
          </span>

          {onBenchmark && (
            <button
              type="button"
              onClick={onBenchmark}
              disabled={benchmarking}
              className="btn-secondary !px-3 !py-1.5 !text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${benchmarking ? 'animate-spin' : ''}`} />
              Test Cache Hit
            </button>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              title="Refresh telemetry"
            >
              <Activity className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-50/90 dark:bg-slate-800/40 p-3">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Hit Rate</p>
          <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white tabular">
            {metrics.hitRate}%
          </p>
          <p className="text-[10px] text-slate-400 tabular">
            {metrics.hits} hits / {metrics.misses} misses
          </p>
        </div>

        <div className="rounded-xl bg-slate-50/90 dark:bg-slate-800/40 p-3">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Avg HIT Latency</p>
          <p className="mt-1 text-lg font-semibold text-emerald-600 dark:text-emerald-400 tabular">
            {metrics.avgHitMs} ms
          </p>
          <p className="text-[10px] text-slate-400">Served from Redis</p>
        </div>

        <div className="rounded-xl bg-slate-50/90 dark:bg-slate-800/40 p-3">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Avg MISS Latency</p>
          <p className="mt-1 text-lg font-semibold text-slate-700 dark:text-slate-200 tabular">
            {metrics.avgMissMs} ms
          </p>
          <p className="text-[10px] text-slate-400">Queried PostgreSQL</p>
        </div>

        <div className="rounded-xl bg-slate-50/90 dark:bg-slate-800/40 p-3">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Last Response</p>
          <div className="mt-1 flex items-center gap-1.5">
            {lastCache?.status ? (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-mono font-semibold ${
                  isHit
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                }`}
              >
                {lastCache.status}
              </span>
            ) : (
              <span className="text-sm font-medium text-slate-400">—</span>
            )}
            {lastCache?.durationMs && (
              <span className="text-xs font-mono text-slate-600 dark:text-slate-300">
                {lastCache.durationMs}
              </span>
            )}
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5 tabular">
            {metrics.speedupFactor > 0 ? `${metrics.speedupFactor}x faster on HIT` : `${metrics.keyCount} active keys`}
          </p>
        </div>
      </div>
    </div>
  );
}


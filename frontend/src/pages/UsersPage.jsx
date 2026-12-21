import { useCallback, useEffect, useState } from 'react';
import { Database, RefreshCw, Shield, Trash2 } from 'lucide-react';
import { CacheMetricsCard } from '../components/dashboard/CacheMetricsCard';
import { Modal } from '../components/ui/Modal';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../components/ui/Toast';
import { api, extractErrorMessage, getLastTelemetry } from '../services/api';
import { formatDate, getInitials, roleBadgeStyles } from '../utils/format';

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const { formatCurrency } = useTheme();
  const { push } = useToast();

  const [users, setUsers] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [flushing, setFlushing] = useState(false);
  const [deletingUser, setDeletingUser] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, metricsRes] = await Promise.all([
        api.get('/users'),
        api.get('/metrics/cache'),
      ]);
      setUsers(usersRes.data.users || []);
      setMetrics(metricsRes.data);
    } catch (err) {
      push(extractErrorMessage(err, 'Failed to load users.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRoleChange = async (userId, nextRole) => {
    try {
      await api.patch(`/users/${userId}/role`, { role: nextRole });
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: nextRole } : u)));
      push(`Updated role to '${nextRole}'.`);
    } catch (err) {
      push(extractErrorMessage(err), 'error');
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    try {
      await api.delete(`/users/${deletingUser.id}`);
      setUsers((prev) => prev.filter((u) => u.id !== deletingUser.id));
      push(`Deleted user ${deletingUser.email}.`);
      setDeletingUser(null);
    } catch (err) {
      push(extractErrorMessage(err), 'error');
    }
  };

  const handleFlushCache = async () => {
    setFlushing(true);
    try {
      const res = await api.post('/metrics/cache/flush');
      setMetrics(res.data.metrics);
      push(`Flushed ${res.data.deletedKeys} cached keys from Redis.`);
    } catch (err) {
      push(extractErrorMessage(err), 'error');
    } finally {
      setFlushing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400">
            <Shield className="h-3.5 w-3.5" /> Admin Only
          </div>
          <h2 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            User Management & Cache Console
          </h2>
        </div>

        <button
          type="button"
          onClick={handleFlushCache}
          disabled={flushing}
          className="btn-secondary !text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${flushing ? 'animate-spin' : ''}`} />
          Flush Redis Cache
        </button>
      </div>

      {/* Users Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 dark:border-slate-800/80 px-5 py-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Registered Accounts
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">{users.length} users in PostgreSQL</p>
          </div>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-800/30 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3 text-right">Transactions</th>
                  <th className="px-4 py-3 text-right">Net Balance</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 dark:bg-emerald-600 text-[11px] font-semibold text-white">
                            {getInitials(u.name)}
                          </div>
                          <div>
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {u.name} {isSelf && <span className="text-[10px] text-emerald-600">(you)</span>}
                            </p>
                            <p className="text-[11px] text-slate-400">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          value={u.role}
                          disabled={isSelf}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize cursor-pointer disabled:cursor-not-allowed ${roleBadgeStyles(u.role)}`}
                        >
                          <option value="admin">admin</option>
                          <option value="user">user</option>
                          <option value="read-only">read-only</option>
                        </select>
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium text-slate-700 dark:text-slate-200 tabular">
                        {u.transaction_count}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-semibold tabular ${
                          u.balance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatCurrency(u.balance)}
                      </td>
                      <td className="px-4 py-3.5 text-slate-400 tabular">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => setDeletingUser(u)}
                          title={isSelf ? 'Cannot delete your own account' : 'Delete user'}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Live Cache Metrics Card */}
      <CacheMetricsCard metrics={metrics} lastCache={getLastTelemetry()} onRefresh={loadData} />

      {/* Active Redis Keys & Event Log */}
      {metrics && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-3">
              <Database className="h-4 w-4 text-emerald-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Active Redis Keys ({metrics.keyCount})
              </h3>
            </div>
            <div className="space-y-2 max-h-60 overflow-auto">
              {(metrics.activeKeys || []).map((k) => (
                <div
                  key={k.key}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 px-3 py-2 text-[11px] font-mono"
                >
                  <span className="truncate text-slate-700 dark:text-slate-200">{k.key}</span>
                  <span className="shrink-0 text-emerald-600 dark:text-emerald-400">
                    TTL {k.ttl}s
                  </span>
                </div>
              ))}
              {(!metrics.activeKeys || metrics.activeKeys.length === 0) && (
                <p className="py-6 text-center text-xs text-slate-400">
                  No keys cached yet. Visit Dashboard to warm Redis.
                </p>
              )}
            </div>
          </div>

          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Recent Cache Operations
            </h3>
            <div className="space-y-2 max-h-60 overflow-auto">
              {(metrics.recentEvents || []).map((ev, idx) => (
                <div
                  key={`${ev.timestamp}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 px-3 py-2 text-[11px]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        ev.status === 'HIT'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : ev.status === 'INVALIDATE'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                      }`}
                    >
                      {ev.status}
                    </span>
                    <span className="truncate font-mono text-slate-600 dark:text-slate-300">
                      {ev.key}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-slate-400 tabular">{ev.durationMs}ms</span>
                </div>
              ))}
              {(!metrics.recentEvents || metrics.recentEvents.length === 0) && (
                <p className="py-6 text-center text-xs text-slate-400">No cache activity recorded yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        title="Delete User Account"
        subtitle="All transactions belonging to this user will also be removed."
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Are you sure you want to delete <strong>{deletingUser?.email}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeletingUser(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={handleDeleteUser} className="btn-danger">
              Delete User
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}


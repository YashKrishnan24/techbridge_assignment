import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail, Moon, Shield, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@ledgerly.app', pass: 'Admin@123', badge: 'Full Access', color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/12 border-indigo-200/80 dark:border-indigo-500/25' },
  { label: 'User', email: 'user@ledgerly.app', pass: 'User@123', badge: 'CRUD Own Data', color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/12 border-emerald-200/80 dark:border-emerald-500/25' },
  { label: 'Read-only', email: 'viewer@ledgerly.app', pass: 'Viewer@123', badge: 'View Only', color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/12 border-amber-200/80 dark:border-amber-500/25' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await login(email.trim(), password);
    setSubmitting(false);
    if (res.ok) {
      navigate(from, { replace: true });
    } else {
      setError(res.error);
    }
  }

  function fillDemo(acc) {
    setEmail(acc.email);
    setPassword(acc.pass);
    setError('');
  }

  return (
    <div className="min-h-screen bg-[#F8F9FB] dark:bg-[#090D12] grid lg:grid-cols-2">
      {/* Left Minimalist Brand Showcase */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-slate-950 text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-indigo-500/15 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M4 17l5-5 4 4 7-9" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M16 7h4v4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="text-lg font-semibold tracking-tight">Ledgerly</span>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-4xl font-semibold tracking-tight leading-tight">
            Clarity for every dollar you earn and spend.
          </h1>
          <p className="text-sm leading-relaxed text-slate-400">
            A minimalist personal finance workspace backed by PostgreSQL, Redis caching, JWT
            authentication, role-based access control, and interactive analytics.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-2">
            {[
              { k: '15m / 1h', v: 'Redis TTL Cache' },
              { k: '3 Roles', v: 'JWT RBAC' },
              { k: '60fps', v: 'Virtual Scroll' },
            ].map((item) => (
              <div
                key={item.v}
                className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-sm"
              >
                <p className="text-sm font-semibold text-white tabular">{item.k}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{item.v}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          Secured with Helmet · Parameterized SQL · Express Rate Limiting
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10 relative">
        <button
          type="button"
          onClick={toggleTheme}
          className="absolute top-6 right-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111824] p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
          aria-label="Toggle theme"
        >
          {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
        </button>

        <div className="w-full max-w-sm space-y-6 animate-slide-up">
          <div className="lg:hidden flex items-center gap-2.5 mb-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M4 17l5-5 4 4 7-9" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <span className="text-base font-semibold text-slate-900 dark:text-white">Ledgerly</span>
          </div>

          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Welcome back
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Sign in to access your financial dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-field pl-10"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? 'Signing in...' : 'Sign in'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {/* Demo Credential Quick-fill */}
          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800/80 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 uppercase tracking-wider">
              <Shield className="h-3 w-3" /> Demo Roles (click to autofill)
            </div>
            <div className="grid grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc)}
                  className="flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111824] px-3.5 py-2 text-left hover:border-emerald-300 dark:hover:border-emerald-500/40 transition-colors"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {acc.label}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400">{acc.email}</p>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${acc.color}`}>
                    {acc.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-xs text-slate-500 dark:text-slate-400">
            New to Ledgerly?{' '}
            <Link to="/register" className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}


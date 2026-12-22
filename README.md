# FinTrack — Full Stack Personal Finance Tracker

A clean, minimalist personal finance tracker built with **React 18**, **Node.js / Express**, **PostgreSQL**, **Redis**, and **Recharts**.

Designed to satisfy every requirement of the *Full Stack Personal Finance Tracker* assignment with JWT authentication, 3-tier Role-Based Access Control (RBAC), Redis caching with invalidation and live latency telemetry, endpoint-specific rate limiting, virtual scrolling, route-based code splitting, Swagger/OpenAPI docs, and XSS/SQLi protection.

---

## Live Demo

- **Frontend App:** https://fintrack-web-vdse.onrender.com
- **Backend API:** https://fintrack-api-8g0c.onrender.com
- **Swagger / OpenAPI Docs:** https://fintrack-api-8g0c.onrender.com/api-docs
- **Health Check:** https://fintrack-api-8g0c.onrender.com/api/health

> *Hosted on Render Free Tier — the first request after 15 minutes of inactivity may take ~30–50s to wake up.*

## Demo Credentials

After running `npm run seed` in `backend/`:

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **admin** | `admin@fintrack.app` | `Admin@123` | Priya Sharma — Full access: manage users, roles, global analytics, all transactions, Redis cache flush |
| **user** | `user@fintrack.app` | `User@123` | Rohan Deshmukh — CRUD on own transactions, view own analytics (582 seeded INR rows to showcase virtual scrolling) |
| **read-only** | `viewer@fintrack.app` | `Viewer@123` | Ananya Nair — View own transactions, details & analytics only — add/edit/delete disabled in UI & blocked with `403` on API |

---

## Project Structure

```text
.
├── docker-compose.yml          # PostgreSQL 16 + Redis 7 services
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── config/             # Env, PostgreSQL pool, Redis client
│       ├── controllers/        # auth, transactions, categories, analytics, users, metrics
│       ├── db/                 # schema.sql, init.js, idempotent seed.js
│       ├── docs/swagger.js     # OpenAPI 3.0 specification (/api-docs)
│       ├── middleware/         # JWT + RBAC, rateLimiter, Helmet + XSS sanitizer
│       ├── routes/             # Express route modules
│       ├── utils/cache.js      # Redis cache helpers, TTLs, invalidation, telemetry
│       └── server.js           # App entry point
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── components/
        │   ├── dashboard/      # KPI cards, Line, Bar, Donut Pie charts, CacheMetricsCard
        │   ├── layout/         # Minimalist responsive Sidebar & Header layout
        │   ├── transactions/   # Modal (useCallback), Row (React.memo), Virtual list, Pagination
        │   └── ui/             # ProtectedRoute, Modal, Skeleton, EmptyState, Toast
        ├── context/            # AuthContext & ThemeContext (dark/light + currency)
        ├── pages/              # Route-lazy pages: Login, Register, Dashboard, Transactions, Analytics, Users
        ├── services/api.js     # Axios instance with JWT interceptor & X-Cache header tracking
        └── utils/format.js     # Date, currency, role badge, CSV export helpers
```

---

## Quick Start (Local Development)

### 1. Start PostgreSQL & Redis

```bash
docker compose up -d
```

> Both services include healthchecks and persist data in named Docker volumes. The PostgreSQL schema (`backend/src/db/schema.sql`) is applied automatically on first boot.

### 2. Configure & Start Backend

```bash
cd backend
cp .env.example .env
npm install
npm run seed          # Seeds demo accounts, 12 categories & 930 realistic INR transactions (use -- --reset to re-seed)
npm run dev           # Starts API at http://localhost:5000
```

- **Health Check:** `http://localhost:5000/api/health`
- **Swagger UI Docs:** `http://localhost:5000/api-docs`
- **OpenAPI JSON:** `http://localhost:5000/api-docs.json`

### 3. Configure & Start Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev           # Starts Vite dev server at http://localhost:5173
```

---

## Technical Requirements Matrix

| Area | Requirement | Implementation |
| :--- | :--- | :--- |
| **Auth & RBAC** | JWT, protected routes, `admin` / `user` / `read-only` | `backend/src/middleware/auth.js`, `ProtectedRoute.jsx`, conditional UI rendering |
| **Transactions** | CRUD, categories, search, filter, sort, pagination | `transactionController.js`, `TransactionsPage.jsx` |
| **Analytics & Charts** | Monthly/yearly overview, Pie, Line, Bar charts | Recharts `CategoryPieChart`, `SpendingLineChart`, `IncomeExpenseBarChart` |
| **React Hooks** | `useContext`, `useCallback`, `useMemo` | `AuthContext`, `ThemeContext`, form/row callbacks, filtered/summary memos |
| **Lazy Loading** | `React.lazy()`, `React.Suspense`, virtual scrolling | Route splitting in `App.jsx`; `@tanstack/react-virtual` in `VirtualTransactionList.jsx` |
| **Redis Caching** | Analytics **15 min**, Categories **1 hour**, invalidation | `backend/src/utils/cache.js` (`CACHE_TTL.ANALYTICS = 900`, `CACHE_TTL.CATEGORIES = 3600`) |
| **Cache Metrics** | Demonstrate caching effectiveness | `X-Cache: HIT/MISS`, `X-Response-Time`, `GET /api/metrics/cache`, live `CacheMetricsCard` |
| **Rate Limiting** | Auth `5 / 15m`, Transactions `100 / hr`, Analytics `50 / hr` | `express-rate-limit` in `backend/src/middleware/rateLimiter.js` |
| **Security** | XSS, SQL Injection, token-based API | Helmet CSP, input sanitization, parameterized `pg` queries (`$1, $2`), bcrypt, JWT Bearer |
| **API Docs** | Swagger / OpenAPI | `swagger-ui-express` mounted at `/api-docs` |

---

## Key API Endpoints

| Method | Endpoint | Access | Rate Limit | Caching |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | 5 req / 15 min | — |
| `POST` | `/api/auth/login` | Public | 5 req / 15 min | — |
| `GET` | `/api/auth/me` | Authenticated | — | — |
| `GET` | `/api/transactions` | `admin`, `user`, `read-only` | 100 req / hr | — |
| `GET` | `/api/transactions/:id` | Owner or `admin` | 100 req / hr | — |
| `POST` | `/api/transactions` | `admin`, `user` | 100 req / hr | Invalidates analytics |
| `PUT` | `/api/transactions/:id` | Owner (`user`) or `admin` | 100 req / hr | Invalidates analytics |
| `DELETE` | `/api/transactions/:id` | Owner (`user`) or `admin` | 100 req / hr | Invalidates analytics |
| `GET` | `/api/categories` | Authenticated | — | Redis **1 hour** |
| `POST` | `/api/categories` | `admin` | — | Invalidates categories |
| `GET` | `/api/analytics` | `admin`, `user`, `read-only` | 50 req / hr | Redis **15 min** |
| `GET` | `/api/users` | `admin` only | — | — |
| `PATCH` | `/api/users/:id/role` | `admin` only | — | — |
| `DELETE` | `/api/users/:id` | `admin` only | — | Invalidates analytics |
| `GET` | `/api/metrics/cache` | Authenticated | — | Live telemetry |
| `POST` | `/api/metrics/cache/flush` | `admin` only | — | Clears app cache |

---

## Security Highlights

- **SQL Injection Prevention:** Every database query uses PostgreSQL parameterized placeholders (`$1`, `$2`, ...); sort columns are strictly allowlisted.
- **XSS Prevention:** `helmet` sets CSP and security headers; request payloads/queries are sanitized on the server; React escapes all rendered text automatically.
- **Password & Token Security:** Passwords hashed with `bcryptjs` (salt rounds: 10); JWT signed with configurable secret and verified on every protected route via `Authorization: Bearer <token>`.
- **RBAC Enforcement:** Both backend middleware (`requireRole`) and frontend conditional controls enforce permissions consistently — `read-only` users always receive `403 Forbidden` on write requests even if called directly via `curl` or Swagger.


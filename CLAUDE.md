# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Web-App Keuangan** — Personal finance management app for Indonesian Rupiah (IDR). A React SPA frontend backed by a Hono API server, both in the same monorepo.

## Commands

### Development
```bash
npm install          # Install frontend dependencies
npm run dev          # Start both frontend (port 5173) and backend (port 3000) concurrently

# Frontend only
npm run build        # Vite production build

# Backend only
npm run backend:dev  # Start Hono server with hot reload

# Database
npm run backend:db:migrate   # Apply pending SQL migrations (backend/sql/NNNN_*.sql) to Neon
npm run backend:db:push      # Alias of backend:db:migrate
```

### Backend (from backend/)
```bash
cd backend && npm install
cd backend && npm run build   # TypeScript compilation check
cd backend && npm run start   # Run compiled JS (production)
```

## Install dependencies setelah perubahan ini

```bash
npm install          # install pg + @types/pg di root (untuk src/server/ dan Vercel)
cd backend && npm install  # install pg + @types/pg di backend (untuk dev server)
```

## Architecture

### Repo Layout
```
src/           ← React SPA (Vite + TypeScript)
backend/       ← Hono API server (Node.js + pg, SQL migrations in backend/sql/)
api/           ← Vercel serverless function entry point
MIND/          ← Planning docs (PLAN/, TASKS/, SUMMARY/)
```

### Frontend (`src/`)
- Entry: `src/main.tsx` → `App.tsx` → `FinanceProvider` wraps `RouterProvider`
- Layout: `src/app/layouts/RootLayout.tsx` — `Sidebar` + `Topbar` + `<Outlet />`
- Pages: `Dashboard`, `IncomePage`, `ExpensesPage`, `WishlistPage`, `SavingsPage`, `WalletPage`
- Routes defined in `src/app/routes.tsx`
- UI: 38 shadcn/ui components in `src/app/components/ui/` (Radix UI primitives)
- `@` alias maps to `src/`

### Backend (`backend/src/`)
- Entry: `index.ts` — mounts CORS, logger, error handler, and 9 route modules
- Routes: per-feature modules in `backend/src/routes/` (user, income, expense, wallet, saving, wishlist, budget, dashboard, auth)
- DB: singleton `pg.Pool` in `backend/src/lib/db.ts`
- Error mapping: `backend/src/middleware/errorHandler.ts`

### Database Layer

Semua route aplikasi (income, expense, wallet, dll) pakai **raw SQL via `pg`** (node-postgres), bukan Prisma ORM.

- **`lib/db.ts`** — `pg.Pool` singleton dengan BIGINT type parser. Satu-satunya cara akses DB di semua routes.
- **Pattern query**: `db.query('SELECT ... WHERE "userId" = $1', [user.id])` — parameterized, tidak ada string interpolation.
- **Kolom camelCase**: Kolom PostgreSQL pakai camelCase (`"userId"`, `"createdAt"`, dll) — harus di-quote di SQL.
- **Atomic transactions** (wallet): pakai `client = await db.connect()` → `BEGIN/FOR UPDATE/COMMIT/ROLLBACK` → `client.release()` di `finally`. Jangan pakai `db.query()` langsung untuk operasi multi-tabel.
- **ID generation**: `randomUUID()` dari `'crypto'`.
- **Better Auth** memakai `pg.Pool` yang sama (`lib/auth.ts`: `database: db`) — jangan ubah tanpa memahami perilaku session-nya.

### Vite Proxy (Dev)

Di dev, `/api/*` dari Vite (port 5173) di-proxy ke backend (port 3000) via `vite.config.ts`. Tidak ada CORS di dev. Di production (Vercel), `api/index.ts` menangani semua route secara langsung.

### State Management — Critical Context
The frontend currently has **dual persistence**:
1. `src/app/context/FinanceContext.tsx` — localStorage-based CRUD (still active for most pages)
2. `src/lib/api.ts` — typed fetch client to the Hono backend (migration in progress)
3. `src/lib/auth.ts` — Better Auth client for authentication

When working on a feature, **always check if `FinanceContext.tsx` should be migrated to use the API client** rather than adding more localStorage logic. The backend API is fully built; the frontend migration is the ongoing work.

### API Client (`src/lib/api.ts`)
All API types and fetch functions are co-located here. The `api` object has namespaced methods: `api.income.list()`, `api.expense.create(data)`, etc. `API_BASE` resolves to `localhost:3000/api` in dev and the Vercel URL in production.

### Authentication
Better Auth handles auth. Backend routes are at `/api/auth/*`. The auth client (`src/lib/auth.ts`) exports `signIn`, `signUp`, `signOut`, `useSession`. `credentials: 'include'` is set on all API requests for cookie-based auth.

### Database Schema
Numbered SQL migrations in `backend/sql/` (`NNNN_name.sql`) are the source of truth, applied by `scripts/db-migrate.mjs` (tracker table `_migrations`; uses `MIGRATE_URL` unpooled, falling back to `DATABASE_URL`). Tables: `users`, `sessions`, `accounts`, `verification`, `incomes`, `expenses`, `wishlists`, `savings`, `wallets`, `wallet_transactions`, `budgets`, `notifications`. All monetary `amount` fields are `Int` (whole Rupiah). Never edit an applied migration file — add a new numbered file and run `npm run backend:db:migrate`. (Legacy Supabase-specific `backend/sql/notifications.sql` is reference-only and ignored by the migrator.)

### Styling
- Tailwind CSS v4 via `@tailwindcss/vite` plugin — no `tailwind.config.js`
- OKLCH design tokens in `src/styles/theme.css` (light/dark CSS variables)
- Use `cn()` from `src/app/components/ui/utils.ts` (clsx + tailwind-merge) for conditional classes
- `useIsMobile()` hook from `src/app/components/ui/use-mobile.ts` (breakpoint: 768px)

### Deployment
Vercel: `vercel.json` rewrites `/api/*` to the serverless function at `api/index.ts`, all other paths to `index.html`.

## Development Workflow (MIND Framework)

For non-trivial features, follow the `MIND/` workflow:
1. Create plan at `MIND/PLAN/[feature-name].md`
2. Track tasks at `MIND/TASKS/[feature-name].md`
3. Document completion at `MIND/SUMMARY/[feature-name].md`

## Git Conventions

### Auto-Branch Rule (MANDATORY — applies to every code change)

- **Before ANY change** to code, config, or docs (edit, add, delete, rename,
  refactor, add/remove feature, bugfix — no matter how small), automatically
  create a **new branch** for that task first. The user does **not** need to
  ask for a branch; never wait for a reminder and never do the work without
  branching first.
- **Never** edit directly on `main`/`master`, and never reuse a branch created
  for a previous task. If the current branch was already created for _this_
  task in the same session, continue on it; a new topic/task gets a new branch.
- **Branch format:** `tasks/[task-name]/[description]/[date-time]`
  - `[task-name]`: short kebab-case name of the area/feature being worked on
    (e.g. `telegram-weekly-recap`, `wallet-page`, `project-workflow`)
  - `[description]`: short kebab-case summary of what will be done
    (e.g. `change-monthly-to-weekly-friday-1700-wib`)
  - `[date-time]`: `YYYYMMDD-HHMMSS` at creation time
    (e.g. `tasks/telegram-weekly-recap/change-to-weekly-friday/20261220-171923`)
- Derivation is automatic: read the task itself and name the branch after it —
  do not ask the user to name the branch unless the task is genuinely ambiguous.
- Announce the new branch name to the user when starting the task.
- Branch creation is automatic and needs no confirmation. **Commit, push,
  PR, and merge still only happen when the user explicitly asks** — creating
  the branch does not imply committing or pushing.
- Exceptions (no branch needed): read-only analysis, questions, and commands
  that do not modify any file.
- Run `npm run build` (and `cd backend && npm run build`) to verify no TypeScript errors before committing
- Commit after a successful build

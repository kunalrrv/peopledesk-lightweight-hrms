# PeopleDesk — Lightweight HRMS for Small Teams

PeopleDesk is a multi-tenant HR & payroll SaaS for small companies (under 10 employees). It replaces the payroll spreadsheet: keep employee records, generate payroll on demand (monthly, bi-weekly or weekly), hand out payslip PDFs, manage leave requests, and bill each company a monthly subscription.

Built with **React 19 + Vite + Tailwind v4** on the client, **Hono + tRPC v11 + Drizzle ORM (PostgreSQL)** on the server, and **Razorpay** for subscription payments.

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Running locally](#running-locally)
- [Environment variables](#environment-variables)
- [Database & migrations](#database--migrations)
- [Demo accounts](#demo-accounts)
- [Roles & permissions](#roles--permissions)
- [Payroll calculation](#payroll-calculation)
- [Subscription & payments](#subscription--payments)
- [API surface (tRPC routers)](#api-surface-trpc-routers)
- [Testing & quality checks](#testing--quality-checks)
- [Production build](#production-build)
- [Troubleshooting](#troubleshooting)
- [Roadmap / known limitations](#roadmap--known-limitations)

---

## Features

### Employee records
- Full profile per employee: name, email, phone, designation, department, employment type (full-time / part-time / contract), join date, status (active / on leave / inactive), notes.
- Compensation fields: monthly salary, monthly holiday pay, pay frequency, bank account, tax ID.
- Search by name, designation or department; add, edit and delete employees.

### On-demand payroll
- Generate a payroll run for any period label and date range, choosing **monthly**, **bi-weekly** or **weekly** frequency.
- Every active employee is included automatically; pay is prorated from their monthly salary and holiday pay.
- Runs start as **draft** and can be **finalized** (locked) from the run detail page.
- Per-employee breakdown: base pay, holiday pay, allowances, deductions, net pay.
- **Payslip PDF** download per employee (generated server-side, no external dependency).

### Leave requests
- Employees request annual / sick / unpaid / other leave with a date range and reason.
- HR admins see all requests and approve or reject them; employees see only their own.
- Day count is computed inclusively from the date range (max 366 days).

### Multi-tenant workspaces
- Every signup creates a new company workspace with a unique slug and a 30-day trial.
- All data access is scoped by the caller's membership — one company can never read another's employees, payroll or settings.
- Roles: **HR Admin** (full access) and **Employee** (own profile, own payslips, own leave requests).

### Company settings
- Company name, currency (USD, INR, EUR, GBP, AUD, CAD, SGD, AED) and logo upload.
- Currency is used across the UI and on payslips; changing it does not convert stored amounts.

### Subscription & billing
- Two monthly plans: **Starter $29/mo** and **Growth $59/mo**.
- Plan history (subscription events) and payment records.
- Razorpay Checkout integration: create order → pay in browser → verify HMAC signature server-side → activate plan and extend the billing period by 30 days.
- If Razorpay keys are not configured, plans can still be switched in-app (useful for demos).

### Marketing site & chat widget
- Public landing page with features, pricing and CTAs.
- Floating WhatsApp-style chat widget with a rule-based assistant that answers questions about features, pricing and setup, and can capture a **meeting request** (stored as a lead).

---

## Tech stack

| Layer | Technology |
|---|---|
| Client | React 19, Vite 8, Tailwind CSS v4, wouter, TanStack Query, tRPC client, lucide-react, shadcn-style UI components |
| Server | Node.js 22+, Hono 4, tRPC v11, Zod 4, superjson |
| Database | PostgreSQL + Drizzle ORM (node-postgres TCP or Neon HTTP driver) |
| Auth | Email/password with bcryptjs hashing and JWT session cookie (jose, HS256, 30 days) |
| Payments | Razorpay Orders API + Checkout + HMAC-SHA256 signature verification |
| PDF | Dependency-free payslip PDF generator (Helvetica, single page A4) |
| Tooling | TypeScript 7, tsx, esbuild, Vitest, oxlint, drizzle-kit, pnpm |

---

## Project structure

```
.
├── client/
│   ├── index.html
│   └── src/
│       ├── App.tsx                 # wouter route table
│       ├── main.tsx                # React root, tRPC + QueryClient providers
│       ├── index.css               # Tailwind v4 theme tokens (warm off-white, ink, emerald)
│       ├── _core/                  # tRPC client, auth context, error boundary
│       ├── components/
│       │   ├── AppShell.tsx        # sidebar + mobile nav layout
│       │   ├── WhatsAppChat.tsx    # floating chat widget + meeting request form
│       │   └── ui/                 # button, card, input, label
│       ├── lib/                    # format helpers, download helpers, utils
│       └── pages/                  # Home, Login, Signup, Dashboard, Employees,
│                                   # EmployeeDetail, Payroll, PayrollDetail, Leaves,
│                                   # Subscription, Team, Settings, Me
├── server/
│   ├── _core/                      # platform core: auth, db, env, trpc, storage, jobs…
│   ├── db.ts                       # business data-access layer (Drizzle queries)
│   ├── routers.ts                  # tRPC API surface
│   └── services/
│       ├── payslip-pdf.ts          # payslip PDF builder
│       └── razorpay.ts             # Razorpay order + signature verification
├── shared/                         # constants and shared types
├── drizzle/
│   ├── schema.ts                   # all tables
│   └── migrations/                 # ordered SQL migrations + snapshots
├── scripts/
│   ├── seed.ts                     # demo data seeder (dev only)
│   └── build-server.mjs            # esbuild bundle for the server
├── package.json
├── vite.config.ts
├── vitest.config.ts
├── drizzle.config.ts
└── tsconfig.json
```

---

## Running locally

### Prerequisites

- **Node.js 22.12+** (the project uses `node --experimental`-free ESM and Vite 8)
- **pnpm 11** (`corepack enable && corepack prepare pnpm@11.15.1 --activate`)
- **PostgreSQL 14+** running locally (or any Postgres connection string, e.g. Neon)

### 1. Clone and install

```bash
 git clone https://github.com/kunalrrv/peopledesk-lightweight-hrms.git
 cd peopledesk-lightweight-hrms
 pnpm install
```

### 2. Create a database

```bash
createdb peopledesk
# or with psql:
# psql -c "CREATE DATABASE peopledesk;"
```

### 3. Configure environment

Create a `.env` file in the project root:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/peopledesk
DB_DRIVER=tcp
JWT_SECRET=change-me-to-a-long-random-string-at-least-16-chars
AUTH_PROVIDER=local
APP_SLUG=peopledesk
PORT=3000
API_PORT=3001
```

Optional (only needed for real subscription payments):

```env
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
```

> `JWT_SECRET` must be at least 16 characters in production. `DB_DRIVER=tcp` uses node-postgres; set `DB_DRIVER=http` only for a Neon serverless endpoint.

### 4. Run migrations

```bash
pnpm db:migrate
```

This applies the ordered SQL files in `drizzle/migrations/` (users, files, items, companies, memberships, employees, payroll_runs, payroll_items, leave_requests, payments, leads, subscription_events).

### 5. (Optional) Seed demo data

```bash
pnpm tsx scripts/seed.ts
```

The seeder is idempotent per company slug — it skips companies that already exist. It creates two sample workspaces (Northwind Studio and Cedar & Co.) with employees, payroll history and demo logins (see [Demo accounts](#demo-accounts)).

### 6. Start the dev servers

```bash
pnpm dev
```

This runs two processes concurrently:

- **API** — `tsx watch server/_core/index.ts` on `http://localhost:3001`
- **Web** — Vite dev server on `http://localhost:3000` (proxies `/trpc`, `/app-storage` and `/api` to the API)

Open **http://localhost:3000**.

You can also run them separately:

```bash
pnpm dev:api   # API only
pnpm dev:web   # Vite only
```

### 7. Create your first workspace

Click **Start free trial**, enter a company name, your name, email and a password (8+ characters), pick a plan, and you become the HR admin of a new workspace on a 30-day trial.

---

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Secret used to sign session JWTs (HS256). Min 16 chars in production |
| `DB_DRIVER` | No | `tcp` (default, node-postgres) or `http` (Neon serverless) |
| `DB_POOL_MAX` | No | Max TCP pool connections (default 5) |
| `AUTH_PROVIDER` | No | `local` (default), `none`, or `sso` (reserved) |
| `APP_SLUG` | No | Used to derive the session cookie name (default `app`) |
| `PORT` | No | Vite dev server port (default 3000) / prod server port |
| `API_PORT` | No | API dev port (default 3001) |
| `RAZORPAY_KEY_ID` | No | Razorpay public key id (enables online payments) |
| `RAZORPAY_KEY_SECRET` | No | Razorpay secret for Basic auth and signature verification |
| `APP_STORAGE_PRESIGN_URL` / `APP_STORAGE_TOKEN` | No | Object storage for logo uploads (platform-provided) |
| `JOB_SIGNING_SECRET` | No | HMAC key for scheduled job callbacks; unset disables `/api/_jobs/*` |

---

## Database & migrations

- Schema lives in `drizzle/schema.ts`.
- Migrations are ordered SQL files in `drizzle/migrations/` with a journal at `drizzle/migrations/meta/_journal.json`.
- Generate a new migration after changing the schema:

```bash
pnpm db:generate
```

- Apply migrations:

```bash
pnpm db:migrate
```

### Tables

| Table | Purpose |
|---|---|
| `users` | Accounts (email, bcrypt password hash, name, role) |
| `companies` | Tenant workspace: name, slug, plan, subscription status, monthly price, currency, logo key, period end |
| `memberships` | Links a user to a company with a role (`hr_admin` / `employee`) and optional linked employee record |
| `employees` | Employee records and compensation |
| `payroll_runs` | Payroll run header: period, frequency, status, totals |
| `payroll_items` | Per-employee pay lines for a run |
| `leave_requests` | Leave requests with status and review metadata |
| `payments` | Razorpay orders and payment status |
| `subscription_events` | Plan change / trial / payment history |
| `leads` | Meeting requests captured by the public chat widget |
| `files` | Uploaded file metadata (logo storage) |
| `items` | Legacy scaffold table (unused by the app) |

---

## Demo accounts

After running `pnpm tsx scripts/seed.ts`, the following accounts exist. **All demo accounts use the password `Password123!`**.

### Northwind Studio (Growth plan, active)

| Role | Email | Password | Linked employee |
|---|---|---|---|
| HR Admin | `hr@northwind.test` | `Password123!` | Priya Sharma — HR Manager |
| Employee | `daniel@northwind.test` | `Password123!` | Daniel Okafor — Senior Product Designer |

Northwind has 4 employees (Priya Sharma, Daniel Okafor, Mei Lin, Tomás Rivera) and 3 payroll runs: October 2026 (finalized), November 2026 (finalized), December 2026 (draft).

### Cedar & Co. (Starter plan, trialing)

| Role | Email | Password | Linked employee |
|---|---|---|---|
| HR Admin | `hr@cedar.test` | `Password123!` | Aisha Bello — Founder & HR Lead |
| Employee | `jonas@cedar.test` | `Password123!` | Jonas Weber — Account Manager |

Cedar & Co. has 3 employees (Aisha Bello, Jonas Weber, Sofia Rossi) and 1 payroll run: November 2026 (finalized).

### What to try with each role

- **HR Admin** (`hr@northwind.test`): see the dashboard, add/edit employees, generate a payroll run, finalize it, download payslips, approve leave requests, switch plans, edit company settings and upload a logo, manage team roles and link employees.
- **Employee** (`daniel@northwind.test`): see only their own profile and payslips, download their payslip PDF, and request leave. Admin-only pages are hidden from the sidebar and refused by the API.

> Demo data is for local development only. A fresh signup on a published deployment starts with an empty workspace.

---

## Roles & permissions

| Capability | HR Admin | Employee |
|---|---|---|
| View dashboard | ✅ | ✅ (own summary) |
| List / add / edit / delete employees | ✅ | ❌ |
| View own employee record | ✅ | ✅ |
| Generate / finalize payroll | ✅ | ❌ |
| View payroll runs | ✅ | ❌ |
| Download own payslip PDF | ✅ | ✅ |
| Download any employee's payslip | ✅ | ❌ |
| Request leave | ✅ (if linked) | ✅ (if linked) |
| Approve / reject leave | ✅ | ❌ |
| Change plan / view payments | ✅ | ❌ |
| Edit company settings / logo | ✅ | ❌ |
| Manage team roles / link employees | ✅ | ❌ |

All procedures are tenant-scoped: the server resolves the caller's membership and filters every query by `company_id`. Cross-tenant access is not possible through the API.

---

## Payroll calculation

Salaries and holiday pay are stored as **monthly amounts in cents** (integer minor units). When a run is generated with a frequency:

| Frequency | Divisor | Base pay | Holiday pay |
|---|---|---|---|
| Monthly | 1 | `salary` | `holidayPay` |
| Bi-weekly | 2 | `round(salary / 2)` | `round(holidayPay / 2)` |
| Weekly | 4 | `round(salary / 4)` | `round(holidayPay / 4)` |

`netPay = basePay + holidayPay + allowances − deductions` (allowances and deductions are currently 0 and reserved for future use). Only employees with status `active` are included in a run. Totals are summed across all included employees.

---

## Subscription & payments

- Plans: **Starter** — $29/month (2,900 cents); **Growth** — $59/month (5,900 cents).
- New workspaces start on a 30-day trial (`subscription_status = trialing`).
- With Razorpay configured:
  1. `payments.createOrder` creates a Razorpay order and a `payments` row (`status = created`).
  2. The browser opens Razorpay Checkout.
  3. On success, `payments.verify` checks the HMAC-SHA256 signature `order_id|payment_id` with the key secret.
  4. The payment is marked `paid`, the company plan is activated, and `current_period_end` is extended by 30 days.
- Without Razorpay keys, the Subscription page shows a notice and lets admins switch plans directly (no payment).

> Billing is record-keeping plus Razorpay checkout; there is no recurring auto-charge or dunning.

---

## API surface (tRPC routers)

All endpoints are under `/trpc`. Procedures are grouped as:

| Router | Procedures |
|---|---|
| `auth` | `me`, `signup`, `login`, `logout` |
| `dashboard` | `overview` |
| `employees` | `list`, `get`, `create`, `update`, `remove` |
| `payroll` | `list`, `get`, `generate`, `finalize` |
| `payslips` | `pdf` |
| `leaves` | `list`, `mine`, `request`, `review` |
| `subscription` | `get`, `changePlan` |
| `payments` | `status`, `list`, `createOrder`, `verify` |
| `settings` | `get`, `update`, `logoUploadUrl`, `commitLogo` |
| `team` | `list`, `setRole`, `linkEmployee` |
| `me` | `overview` |
| `leads` | `create` (public) |

Health check: `GET /api/health` → `{ ok: true }`.

---

## Testing & quality checks

```bash
pnpm typecheck   # tsc --noEmit
pnpm lint        # oxlint --type-aware --max-warnings 0
pnpm test        # vitest run
```

Tests cover the server core (auth, db errors, env validation, jobs, session cookies, shutdown, storage, tRPC guards/handler), the business router, the payslip PDF builder, Razorpay signature verification, and client route wiring.

---

## Production build

```bash
pnpm build       # builds client to dist/public and server to dist/index.js
NODE_ENV=production pnpm start
```

In production a single Hono process serves the built SPA from `dist/public` and the API under `/trpc`. Set `NODE_ENV=production`, a strong `JWT_SECRET`, and `DATABASE_URL`.

---

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| `Missing required env var: DATABASE_URL` | `.env` missing or not loaded — create it in the project root |
| `Missing required env var: JWT_SECRET` | Add `JWT_SECRET` to `.env` |
| Login succeeds but you stay signed out | Cookies require the API and web on the same origin; use `pnpm dev` (Vite proxies `/trpc`) rather than opening the API port directly |
| `relation "companies" does not exist` | Run `pnpm db:migrate` |
| Demo accounts don't exist | Run `pnpm tsx scripts/seed.ts` |
| Razorpay button says not configured | Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to `.env` and restart |
| Port 3000 in use | Change `PORT` (and `API_PORT`) in `.env` |

---

## Roadmap / known limitations

- Payroll is record-keeping: no tax withholding engine, no direct bank disbursement, no recurring auto-run scheduler.
- Allowances and deductions are modelled but currently always 0.
- No email delivery (invites, payslip emails, reminders) — the platform email endpoint is a stub.
- No password reset flow yet.
- Team members join by signing up; there is no email invite link.
- Subscription billing is manual/checkout-based, not auto-recurring.
- The chat widget assistant is rule-based (no LLM call).

---

## License

Private project — all rights reserved.

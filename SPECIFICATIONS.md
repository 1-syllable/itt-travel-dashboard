# SPECIFICATIONS — Umrah Sales Dashboard

Design decisions and rationale for the shared-data web app. The README covers *how to run/deploy*;
this document covers *why it is built this way*. No secrets or account-specific values appear here.

## 1. Purpose & scope
A shared, multi-user dashboard for Irkaz Travel & Tours to track Umrah departure sales (target vs
achieved seats across Economy / Business / FIT, status, achievement %), with CSV export and a PNG
report. It replaces a single-file HTML prototype whose data lived in each browser's `localStorage`
(per-device, unshared, unsafe to edit from two places).

### Non-goals
- No payment, booking, or CRM functionality — reporting/tracking only.
- No public sign-up or self-registration; accounts are provisioned by an admin.
- No offline data editing — figures must always be live and shared.
- Not a general BI tool — fixed views tailored to the sales schedule.

## 2. Architecture overview
- **Frontend:** Next.js (App Router). The dashboard page renders the ported markup and loads the
  original UI logic (`public/dashboard.js`), which now calls the app's API instead of `localStorage`.
- **Backend:** Next.js API routes running as serverless functions on Vercel.
- **Database:** Supabase Postgres, accessed through Prisma.
- **Auth:** Supabase Auth (email + password), enforced in middleware and on every data route.
- **Hosting:** Vercel, with serverless functions pinned to the database's region.

## 3. Key design decisions

### D1 — Shared database instead of per-device storage
The prototype's `localStorage` meant each device had its own copy. Decision: a single Postgres
database as the one source of truth, so every staff member sees and edits the same data. This is the
core reason the app exists.

### D2 — Supabase (Postgres + Auth in one service)
Chosen over Vercel-Postgres + a separate auth library (more moving parts) and over providers without
a usable free tier. One service gives the database, authentication, and password-reset emails,
minimising custom auth code.

### D3 — Prisma as the data layer; Data API disabled
Prisma gives a typed schema and queries. Because data access goes through Prisma (not Supabase's REST
API), the Supabase **Data API is disabled** — Supabase is used only for `.auth.*`. Prisma connects
via the **pooler**: pooled port (transaction mode, `connection_limit=1`) for runtime, session port
for migrations/seed. JWT signing uses **ECC P-256 (ES256)** — asymmetric, with no impact on app code.

### D4 — Authentication & access control
- **No public sign-up.** Accounts are created by an admin in Supabase.
- An **email allowlist** (`ALLOWED_EMAILS`) gates who may use the app, independent of who exists in
  Supabase Auth. Emails are trimmed and lowercased before comparison.
- Middleware refreshes the session and redirects unauthenticated page requests to `/login`; data
  routes under `/api/*` fall through and return **401 JSON** (so the client can handle "signed out"
  rather than receiving login HTML).
- Static assets, the PWA manifest, the service worker and the public health route are explicitly
  excluded from the auth gate.

### D5 — Soft-delete with a 72-hour recovery window
Removing a trip is a **soft-delete** (`deletedAt`, `deletedBy`), not a hard delete. Soft-deleted rows
are excluded from active lists **and** from all totals/reports immediately, but can be **restored**
within 72 hours. The purge is **enforced server-side** (rows past the cutoff are hard-deleted lazily
when the deleted bin is read, writing a `PURGED` audit entry) — never trusting a browser clock.

### D6 — Audit trail keyed to the real user
Every mutating action writes an audit row: `ADDED`, `UPDATED`, `REMOVED`, `RESTORED`, `PURGED`. The
actor is the **authenticated user**, not a name typed into a form (an improvement over the prototype).
`UPDATED` stores a diff of the changed fields. The dashboard exposes this as an Audit Trail tab.

### D7 — Verbatim UI port
The prototype's HTML/CSS, CSV export and PNG report generator are kept **byte-for-byte** where
possible; only the data layer was rewired (`localStorage` reads/writes -> `fetch` to the API). This
preserves the approved look and report format and limits risk to the data path.

### D8 — Deployment: function region pinned to the DB region
Serverless functions are pinned (via `vercel.json` `regions`) to the **same region as the Supabase
database**. Rationale: Vercel's default region was far from the database, so every query and auth
check crossed regions (~hundreds of ms each, stacked over several calls per load). In-region, the
server-side DB round-trip is single-digit milliseconds. This was the single largest performance fix.

### D9 — Build-time public env vars
`NEXT_PUBLIC_*` values are inlined at **build time**, so changing them requires a redeploy. The
Supabase URL must be the bare Project URL (ending at `.co`), never the REST endpoint.

### D10 — Installable PWA
A web manifest, generated icons, apple/theme/viewport metadata, and a minimal service worker make the
app installable on phones (Add to Home Screen / Install app). The service worker caches **only static
assets** — never data or authenticated responses — so figures are never stale. No app store needed.

### D11 — Keepalive / health endpoint
A public `/api/health` route runs a trivial `SELECT 1` and returns `{ok, db, ms}`. A scheduled ping
(GitHub Actions or an external monitor) keeps the free-tier database from auto-pausing and keeps a
function warm, reducing cold-start latency on the first load of the day. No data is exposed.

### D12 — Staging environment
New versions are tested against a **separate Supabase project** via Vercel **Preview** deployments, so
production data is never touched during testing. Production and preview use environment-scoped vars.

### D13 — Versioning, data integrity & release
- Staff data lives in the database, separate from code; deploying new code never touches it.
- The seed is **idempotent** (loads only when empty) — redeploys never overwrite or duplicate data.
- Schema changes must be **additive/nullable**; destructive migrations require a reviewed migration
  and a backup first (the free tier has no point-in-time recovery).
- A version is a "UAT-passed" baseline only after real staff sign off on an acceptance checklist; that
  commit is then **tagged** (e.g. `v2.0`) as the rollback baseline.

## 4. Data model (logical)
- **Departure** — the sales row: departure/return dates, package, sector, flight, status, target
  seats (E/B/FIT), achieved seats (E/B/FIT), plus `deletedAt` / `deletedBy` (nullable; soft-delete).
  Active = `deletedAt IS NULL`.
- **AuditLog** — timestamp, actor (authenticated email), action, affected departure summary, and a
  details/diff field.

## 5. Security & privacy
- Internal data — the repository is **private** and sales data is never exposed publicly.
- No secrets in the repo: `.env`, `.env.staging`, `.env.production` are gitignored.
- Access is allowlist-gated; audit attributes every change to a real account.
- Production is HTTPS (provided by the host).

## 6. Open decisions / future work
- **Per-user roles/permissions** — currently every signed-in staff member can edit; role tiers
  (viewer/editor/admin) are a future addition.
- **Backups** — adopt a backup strategy (managed PITR on a paid plan, or scheduled dumps) before any
  schema migration.
- **Custom SMTP** — configure a mail provider so password-reset emails deliver reliably (built-in
  email is rate-limited).
- **Staging** — stand up the separate staging project before the next version.

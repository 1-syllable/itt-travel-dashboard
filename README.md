# Irkaz Travel & Tours — Umrah Sales Dashboard (shared-data web app)

A shared, multi-user Umrah sales tracker: every staff member edits **one** dataset behind a
login, with a **72-hour Deleted-Trips recovery bin** and a full **audit trail**.
Built on **Next.js + Prisma + Supabase**, deployed on **Vercel**, installable as a **mobile PWA**.

The dashboard UI, CSV export and PNG report generator are ported **verbatim** from the original
prototype; only the data layer changed (`localStorage` -> shared API backed by Postgres).

> This README is intentionally free of secrets and account-specific values (URLs, project refs,
> emails, keys). Fill those in from your own `.env` / provider dashboards. Design rationale lives in
> [`SPECIFICATIONS.md`](./SPECIFICATIONS.md); agent/ops notes in [`AGENTS.md`](./AGENTS.md).

## Stack
| Piece | What it does |
|---|---|
| Next.js (App Router) | Web app + API routes (serverless functions) |
| Supabase Postgres | Shared database (departures + audit log) |
| Supabase Auth | Email + password login wall, password reset |
| Prisma | Typed data layer (connects via the Supabase pooler) |
| Vercel | Hosting; serverless functions pinned to the DB's region |

## Features
| Feature | Status |
|---|---|
| Shared data across all staff/devices | OK one Postgres source of truth |
| Login wall + `ALLOWED_EMAILS` allowlist | OK Supabase Auth |
| Two-panel login, show/hide password | OK |
| Password reset by email | OK `/reset-password` via `/auth/callback` |
| Sign out | OK header button -> `/auth/signout` |
| View / add / edit departures | OK |
| Dashboard / Deleted Trips / Audit Trail tabs | OK |
| Soft-delete with 72h recovery + restore | OK excluded from totals/reports while deleted |
| Server-enforced purge after 72h | OK lazy purge + `PURGED` audit (not browser-clock) |
| Audit trail (real user + changed fields) | OK row per add/edit/remove/restore/purge |
| CSV export + PNG report | OK ported unchanged (client-side) |
| Installable mobile app (PWA) | OK manifest + icons + service worker |
| Seed the existing departures | OK `npm run seed` |
| Per-user roles/permissions | TODO — all signed-in staff can currently edit |

## API routes (all data routes auth-guarded; return 401 JSON when signed out)
```
GET  /api/departures               active trips (deletedAt = null)
POST /api/departures               add trip            -> audit ADDED
PUT  /api/departures/[id]          edit trip           -> audit UPDATED (changed fields)
DEL  /api/departures/[id]          soft-delete         -> audit REMOVED
POST /api/departures/[id]/restore  restore (<72h)      -> audit RESTORED (410 if expired)
GET  /api/departures/deleted       deleted bin; purges rows >72h first -> audit PURGED
GET  /api/audit                    audit trail (latest 500)
GET  /api/health                   PUBLIC keepalive: runs SELECT 1, returns {ok, db, ms}
GET  /auth/callback                exchanges reset-email code for a session
POST /auth/signout                 clears session, back to /login
```

---

## 1. Create the Supabase project (once)
1. supabase.com -> **New project**. Pick the region **closest to your users / DB** and note it — the
   Vercel function region must match it (see section 7). **Save the DB password.**
2. **Data access:** uncheck **Enable Data API** — this app uses Prisma for data and Supabase only for
   Auth, so the REST API isn't needed (and leaving it off closes anon-key table reads).
3. **JWT signing keys:** ECC P-256 (ES256) is fine — no app impact.
4. **Connect** -> copy the **pooled 6543** and **session 5432** connection strings. **Settings -> API
   Keys** -> copy **Project URL** + **anon/publishable** key.

## 2. Configure environment
```bash
cp .env.example .env    # then paste your own values (never commit .env)
```
`.env` keys: `DATABASE_URL` (pooled 6543, `?pgbouncer=true`), `DIRECT_URL` (session 5432),
`NEXT_PUBLIC_SUPABASE_URL` (bare Project URL, ends at `.co`), `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`ALLOWED_EMAILS`.

> **URL-encode the DB password** if it contains `! & , / ? #` etc., or Prisma fails with
> "invalid port number". `DATABASE_URL`/`DIRECT_URL` differ only in port (6543 vs 5432).
> `NEXT_PUBLIC_SUPABASE_URL` must be the Project URL (`https://<ref>.supabase.co`), **not** `.../rest/v1/`.

## 3. Install, push schema, seed
```bash
npm install
npx prisma db push     # creates Departure (incl. deletedAt/deletedBy) + AuditLog
npm run seed           # loads the departures from prisma/seed-data.json (idempotent)
```

## 4. Create staff logins
Supabase -> **Authentication -> Users -> Add user** (email + password, tick **Auto Confirm**), one per
staff member. Then list those emails in `ALLOWED_EMAILS` (comma-separated). No public sign-up —
accounts are created here. The audit trail records the authenticated email, not a typed name.

## 5. Enable password reset (Supabase config)
**Authentication -> URL Configuration:**
- **Site URL:** your production URL
- **Redirect URLs:** add `https://<your-app>/**` and `http://localhost:3000/**`

Built-in Supabase email is rate-limited — for reliable reset emails set **custom SMTP**
(Authentication -> Emails -> SMTP) with your own mail provider.

## 6. Run & verify locally
```bash
npm run dev     # http://localhost:3000 -> redirects to /login
npm run e2e     # 14 checks: create / edit / soft-delete / restore / purge / audit vs your DB
```

## 7. Deploy to Vercel
1. Repo must be **private** (internal sales data).
2. Vercel -> **Add New -> Project** -> import the repo. Skip the "Optional Integrations"
   (Supabase/Postgres) — you already have your own project.
3. **Environment Variables** (5) — paste the same values as `.env` (no quotes in Vercel):
   `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `ALLOWED_EMAILS`.
4. **Function region:** `vercel.json` pins serverless functions to one region (default `sin1`,
   Singapore) so they run **next to the Supabase DB**. If your DB is elsewhere, change this to the
   matching Vercel region — a mismatch makes every query cross-region and slow (see Performance).
5. **Deploy.** Build runs `prisma generate` automatically. Schema + data already live in Supabase
   (section 3) — no migrate/seed on Vercel.

> **`NEXT_PUBLIC_*` are baked in at build time** — editing them in Vercel does nothing until you
> **redeploy** (push a commit if Vercel won't re-run a build).

### Updating later (deploying from a fork)
Fixes are pushed to the upstream repo. On your deploy fork: **Sync fork -> Update branch**, then
redeploy. Tag a release (e.g. `v2.0`) once it passes UAT so you have a rollback baseline.

## Mobile (PWA)
The app is installable on phones — open the production URL and:
- **iOS/Safari:** Share -> **Add to Home Screen**
- **Android/Chrome:** menu -> **Install app**

It launches full-screen from a home-screen icon. Icons/manifest are generated in `public/` +
`src/app/manifest.ts`; `public/sw.js` caches only static assets (never data/auth, so no stale
figures). Needs HTTPS — Vercel provides it.

## Performance
- **Region pinning (biggest win):** functions must run in the **same region as the DB**. Diagnose
  with `curl -sD - -o /dev/null https://<your-app>/api/departures` and read
  `X-Vercel-Id: <edge>::<function-region>::...`. If the function region != DB region, set it in
  `vercel.json` (`"regions": ["<region>"]`) and redeploy. In-region, a DB round-trip is single-digit
  ms vs hundreds cross-region (`/api/health` reports the measured `ms`).
- **Keepalive:** the free Supabase tier auto-pauses after ~7 days idle, and serverless functions go
  cold after minutes. `/api/health` exists so a scheduled ping keeps the DB + a function warm —
  enable it via GitHub Actions or an external monitor (see [`docs/keepalive-workflow.md`](./docs/keepalive-workflow.md)).
- Prisma uses a global singleton + pooled connection (6543, `connection_limit=1`) — correct for
  serverless.

## Staging (test versions off production data)
Test new versions against a **separate Supabase project** (point Vercel **Preview** at it) so
production data is never touched. Staging provisioning and credentials are managed outside this repo.

## Development
```bash
npm install            # required after pulling — ESLint/Prisma devDeps
npm run dev            # dev server at http://localhost:3000
npm run lint           # ESLint (flat config)
npx tsc --noEmit       # type check
npm run e2e            # 14 data-layer checks against the DB in .env
npm run build          # production build (prisma generate && next build)
```
- **Linting:** config in `eslint.config.mjs` using Next 16's native flat config
  (`next/core-web-vitals` + `next/typescript`). `next lint` was **removed in Next 16** — use `npm run lint`.
- **Request middleware** uses the Next 16 **`proxy`** convention: the entry file is **`src/proxy.ts`**
  (exports `proxy` + `config.matcher`), *not* `middleware.ts`. It refreshes the Supabase session and
  gates routes; `/api/*` returns 401 JSON while public assets, the manifest, `/sw.js` and `/api/health`
  are excluded.
- **Auth pages are dynamic:** `src/app/login` and `src/app/reset-password` each carry a tiny
  `layout.tsx` with `export const dynamic = "force-dynamic"` so they are not statically prerendered.
- **Prisma:** keep the `prisma` CLI and `@prisma/client` on the **same version**; run
  `npx prisma generate` after editing `schema.prisma`.

## Go-live checklist
- [ ] `DATABASE_URL` = pooled 6543 (`?pgbouncer=true`); `DIRECT_URL` = 5432; password `%`-encoded.
- [ ] `NEXT_PUBLIC_SUPABASE_URL` ends at `.co` (no `/rest/v1/`).
- [ ] Staff accounts created; `ALLOWED_EMAILS` set.
- [ ] Supabase URL config done + custom SMTP for reset emails.
- [ ] `vercel.json` region matches the Supabase region; verify `/api/health` runs in the matching
      region after deploy (`X-Vercel-Id`).
- [ ] Keepalive scheduler enabled.
- [ ] Repo **private**; production is HTTPS (Vercel auto).
- [ ] Consider a paid Supabase plan — the free tier auto-pauses and has no PITR backups.
- [ ] Tag the UAT-approved commit (e.g. `v2.0`).

## Project layout
```
vercel.json                       pins serverless functions to the DB region
eslint.config.mjs                 ESLint flat config (Next 16)
prisma/schema.prisma              Departure (soft-delete fields) + AuditLog
prisma/seed-data.json             departures seed data
src/app/page.tsx                  protected dashboard (injects markup + /dashboard.js)
src/app/layout.tsx                metadata: PWA manifest, apple/theme/viewport, SW registrar
src/app/manifest.ts               web app manifest (/manifest.webmanifest)
src/app/pwa-register.tsx          registers the service worker (client)
src/app/login/page.tsx            two-panel login + forgot-password
src/app/reset-password/page.tsx   set a new password (from the email link)
src/app/auth/callback|signout     code exchange / sign-out routes
src/app/api/departures/*          active CRUD, /deleted, /[id]/restore  (auth-guarded)
src/app/api/audit/route.ts        audit trail feed
src/app/api/health/route.ts       public keepalive (SELECT 1)
src/lib/departures.ts             Prisma<->client mapping, validation, change-diff, 72h window
src/lib/audit.ts                  write + map audit entries
src/lib/prisma.ts                 Prisma global singleton
src/lib/supabase/*                SSR auth clients + session middleware
src/proxy.ts                      Next 16 proxy (request middleware): session refresh + route gate
public/dashboard.js               UI logic, rewired localStorage -> shared API
public/sw.js, public/icon-*.png   PWA service worker + generated icons
scripts/seed.ts | scripts/e2e.ts  loader | data-layer verification (14 checks)
docs/keepalive-workflow.md        how to enable the scheduled warm-up
SPECIFICATIONS.md | AGENTS.md     design decisions | agent & deployment guide
```

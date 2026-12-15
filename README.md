# Irkaz Travel & Tours — Umrah Sales Dashboard (shared-data web app)

A shared, multi-user Umrah sales tracker: every staff member edits **one** dataset behind a
login, with a **72-hour Deleted-Trips recovery bin** and a full **audit trail**.
Built on **Next.js 15 + Prisma 6 + Supabase**, deployed on **Vercel**.

Ported from the vendor's single-file `localStorage` prototype — the dashboard UI, CSV export
and PNG report generator are kept **verbatim**; only the data layer was rewired to a shared
Postgres API, and staff identity comes from **real authentication** (not a typed-in name).

## Stack
| Piece | What it does |
|---|---|
| Next.js 15 (App Router) | Web app + API routes, hosted on Vercel |
| Supabase Postgres | Shared database (departures + audit log) |
| Supabase Auth | Email + password login wall, password reset |
| Prisma 6 | Typed data layer |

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
| Seed the 46 existing departures | OK `npm run seed` |
| Per-user roles/permissions | TODO all signed-in staff can edit (add later) |

## API routes (all auth-guarded; return 401 JSON when signed out)
```
GET  /api/departures             active trips (deletedAt = null)
POST /api/departures             add trip            -> audit ADDED
PUT  /api/departures/[id]        edit trip           -> audit UPDATED (changed fields)
DEL  /api/departures/[id]        soft-delete         -> audit REMOVED
POST /api/departures/[id]/restore  restore (<72h)    -> audit RESTORED (410 if expired)
GET  /api/departures/deleted     deleted bin; purges rows >72h first -> audit PURGED
GET  /api/audit                  audit trail (latest 500)
GET  /auth/callback              exchanges reset-email code for a session
POST /auth/signout               clears session, back to /login
```

---

## 1. Create the Supabase project (once)
1. https://supabase.com -> **New project**. Region closest to you (Singapore / `ap-southeast-1`). **Save the DB password.**
2. **Data access:** uncheck **Enable Data API** — this app uses Prisma for data + Supabase only for Auth, so the REST API isn't needed (and leaving it off closes anon-key table reads).
3. **JWT signing keys:** ECC P-256 (ES256) is fine — no app impact.
4. **Connect** button -> copy the **pooled 6543** and **session 5432** connection strings. **Settings -> API Keys** -> copy **Project URL** + **anon/publishable** key.

## 2. Configure environment
```bash
cp .env.example .env    # then paste the real values
```
`.env` keys: `DATABASE_URL` (pooled 6543, `?pgbouncer=true`), `DIRECT_URL` (session 5432),
`NEXT_PUBLIC_SUPABASE_URL` (bare Project URL, ends at `.co`), `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`ALLOWED_EMAILS`.

> WARNING **URL-encode the DB password** if it contains `! & , / ? #` etc., or Prisma fails with
> "invalid port number". `DATABASE_URL`/`DIRECT_URL` differ only in port (6543 vs 5432).
> `NEXT_PUBLIC_SUPABASE_URL` must be the Project URL (`https://<ref>.supabase.co`), **not** `.../rest/v1/`.

## 3. Install, push schema, seed
```bash
npm install
npx prisma db push     # creates Departure (incl. deletedAt/deletedBy) + AuditLog
npm run seed           # loads the 46 departures (idempotent)
```

## 4. Create staff logins
Supabase -> **Authentication -> Users -> Add user** (email + password, tick **Auto Confirm**), one per
staff member. Then list those emails in `ALLOWED_EMAILS` (comma-separated). No public sign-up —
accounts are created by you here. The audit trail records the authenticated email, not a typed name.

## 5. Enable password reset (Supabase config)
**Authentication -> URL Configuration:**
- **Site URL:** your production URL (e.g. `https://itt-sales-dashboard.vercel.app`)
- **Redirect URLs:** add `https://<your-app>/**` and `http://localhost:3000/**`

Built-in Supabase email is rate-limited — for reliable reset emails set **custom SMTP**
(Authentication -> Emails -> SMTP) with your cPanel mail.

## 6. Run & verify locally
```bash
npm run dev     # http://localhost:3000 -> redirects to /login
npm run e2e     # 14 checks: create / edit / soft-delete / restore / purge / audit vs your DB
```

## 7. Deploy to Vercel
1. Repo must be **private** (internal sales data).
2. Vercel -> **Add New -> Project** -> import the repo. Skip the "Optional Integrations" (Supabase/Postgres) — you already have your own project.
3. **Environment Variables** (5) — paste the same values as `.env` (no quotes in Vercel):
   `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ALLOWED_EMAILS`.
4. **Deploy.** Build runs `prisma generate` automatically. Schema + data already live in Supabase (step 3) — no migrate/seed on Vercel.

> **`NEXT_PUBLIC_*` are baked in at build time** — editing them in Vercel does nothing until you
> **redeploy** (push a commit if Vercel won't re-run a build).

### Updating later (deploying from a fork)
Fixes are pushed to the upstream repo. On your fork: **Sync fork -> Update branch**, then redeploy.

## Go-live checklist
- [ ] `DATABASE_URL` = pooled 6543 (`?pgbouncer=true`); `DIRECT_URL` = 5432; password `%`-encoded.
- [ ] `NEXT_PUBLIC_SUPABASE_URL` ends at `.co` (no `/rest/v1/`).
- [ ] Staff accounts created; `ALLOWED_EMAILS` set.
- [ ] Supabase URL config done + custom SMTP for reset emails.
- [ ] Repo **private**; production is HTTPS (Vercel auto).
- [ ] Consider a paid Supabase plan — the free tier auto-pauses after inactivity and has no PITR backups.

## Project layout
```
prisma/schema.prisma              Departure (soft-delete fields) + AuditLog
prisma/seed-data.json             the 46 departures
src/app/page.tsx                  protected dashboard (injects markup + /dashboard.js)
src/app/login/page.tsx            two-panel login + forgot-password
src/app/reset-password/page.tsx   set a new password (from the email link)
src/app/auth/callback|signout     code exchange / sign-out routes
src/app/api/departures/*          active CRUD, /deleted, /[id]/restore  (auth-guarded)
src/app/api/audit/route.ts        audit trail feed
src/lib/departures.ts             Prisma<->client mapping, validation, change-diff, 72h window
src/lib/audit.ts                  write + map audit entries
src/lib/supabase/*                SSR auth clients + session middleware
public/dashboard.js               vendor UI logic, rewired localStorage -> shared API
scripts/seed.ts  |  scripts/e2e.ts   loader | data-layer verification (14 checks)
```

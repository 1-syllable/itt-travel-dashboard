# Irkaz Travel & Tours — Umrah Sales Dashboard (shared-data web app)

A Next.js 15 + Prisma 6 app that turns the original single-file, `localStorage` dashboard
into a **shared** multi-user tracker: everyone edits one set of sales figures, behind a login.
Designed to deploy on **Vercel** with a **Supabase Postgres** database and **Supabase Auth**.

The dashboard UI, CSV export and PNG report generator are ported **verbatim** from the handoff;
only the data layer changed (`localStorage` → shared API backed by Postgres). 

## Stack
| Piece | What it does |
|---|---|
| Next.js 15 (App Router) | Web app + API routes, hosted on Vercel |
| Supabase Postgres | Shared database (the 46 departures live here) |
| Supabase Auth | Email + password login wall |
| Prisma 6 | Typed data layer / migrations |

## Spec coverage
| Requirement | Status |
|---|---|
| Shared data across all staff/devices | ✅ Postgres, one source of truth |
| Login wall (internal-only) | ✅ Supabase Auth + optional email/domain allowlist |
| Seed the 46 existing departures | ✅ `npm run seed` from `prisma/seed-data.json` |
| View / add / update departures | ✅ GET/POST/PUT `/api/departures` |
| CSV export + PNG report | ✅ ported unchanged (client-side) |
| Audit trail of edits | ✅ `AuditLog` row per create/update/delete |
| Delete departures from UI | ⏸ API ready (`DELETE`), no UI button yet (original had none) |
| Per-user roles/permissions | ⏸ all signed-in staff can edit (add later if needed) |

---

## 1. Create the Supabase project (you do this once)
1. https://supabase.com → **New project**. Pick a region close to you (e.g. Singapore). Set a strong DB password.
2. **Project Settings → Database → Connection string**: copy both the **pooled** (port `6543`) and **direct** (port `5432`) URIs.
3. **Project Settings → API**: copy the **Project URL** and the **anon public** key.
4. Fill those into `.env` (see below). Never commit `.env`.

## 2. Configure environment
```bash
cp .env.example .env
# then edit .env with the values from step 1
```
`.env` keys: `DATABASE_URL` (pooled), `DIRECT_URL` (direct), `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, and optionally `ALLOWED_EMAILS` / `ALLOWED_EMAIL_DOMAIN`.

## 3. Install, migrate, seed
```bash
npm install
npx prisma migrate deploy      # creates the tables (or: npx prisma db push)
npm run seed                   # loads the 46 departures (idempotent)
```

## 4. Create staff logins
Supabase Dashboard → **Authentication → Users → Add user** (set email + password), one per staff member.
Give those emails to the people who need access. To lock the app down further, list them in
`ALLOWED_EMAILS` (comma-separated) or set `ALLOWED_EMAIL_DOMAIN=irkaz.com`.
> Email sign-up is **not** exposed in the app — accounts are created by you in Supabase.

## 5. Run locally
```bash
npm run dev            # http://localhost:3000  -> redirects to /login
```

## 6. Verify the data layer
```bash
npm run e2e            # create/read/update/delete + audit, against your DATABASE_URL
```

## 7. Deploy to Vercel
1. Push this repo to GitHub (private — it's internal sales data).
2. Vercel → **New Project** → import the repo.
3. Add the same env vars from `.env` in **Project → Settings → Environment Variables**
   (`DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   and any allowlist vars).
4. Deploy. The build runs `prisma generate` automatically.
5. **One-time** after first deploy, run migrate + seed against Supabase from your machine
   (`npx prisma migrate deploy && npm run seed`) — or add it to the Vercel build command.

## Go-live checklist
- [ ] `DATABASE_URL` is the **pooled** (6543) URL with `?pgbouncer=true&connection_limit=1`; `DIRECT_URL` is 5432.
- [ ] Staff accounts created in Supabase; `ALLOWED_EMAILS` or `ALLOWED_EMAIL_DOMAIN` set.
- [ ] Repo is **private**.
- [ ] Supabase project not on free tier if you need backups/PITR (free tier auto-pauses after inactivity).
- [ ] Confirm the production URL is HTTPS (Vercel does this automatically).

## Project layout
```
prisma/schema.prisma        Departure + AuditLog models
prisma/seed-data.json       the 46 departures
src/app/page.tsx            protected dashboard (injects ported markup + /dashboard.js)
src/app/login/page.tsx      Supabase email+password login
src/app/api/departures/     GET/POST + [id] PUT/DELETE, auth-guarded
src/lib/supabase/*          SSR auth clients + session middleware
src/lib/departures.ts       Prisma<->client shape mapping + validation
public/dashboard.js         the original UI logic, rewired to the shared API
scripts/seed.ts             loader   |   scripts/e2e.ts  data-layer verification
```

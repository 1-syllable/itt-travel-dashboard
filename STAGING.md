# Staging environment

A **separate Supabase project** so new versions are tested off production data. Production data is
**never** touched by staging. Standard flow: feature branch → Vercel **Preview** deploy → staging DB;
`master` → Vercel **Production** deploy → production DB.

## One-time setup

### 1. Create the staging Supabase project
- supabase.com → **New project**, name e.g. `itt-travel-staging`, same region as production (`ap-southeast-1`). **Save the DB password.**
- **Data access:** uncheck **Enable Data API** (same as production).

### 2. Fill `.env.staging` (gitignored)
```bash
cp .env.staging.example .env.staging   # then paste the STAGING project's values
```
Use the **staging** project's pooled 6543 / direct 5432 strings, Project URL and anon key. URL-encode
the DB password if it has special characters. Keep every value different from production.

### 3. Push schema + seed into staging
```bash
npm run db:push:staging    # creates the tables in the staging DB
npm run seed:staging       # loads the 46 sample departures
npm run e2e:staging        # 14 checks against staging — proves the data layer works
```

### 4. Staging Auth
- Staging has its **own** users — Supabase (staging) → Authentication → Users → add a **test** account, and list it in `ALLOWED_EMAILS` of `.env.staging` (and of the Vercel Preview env, below).
- Supabase (staging) → Authentication → **URL Configuration**: Site URL + Redirect URLs = your Vercel **preview** domain (e.g. `https://*-git-*.vercel.app/**`) plus `http://localhost:3000/**`.

### 5. Point Vercel Preview at staging
Vercel → Project → **Settings → Environment Variables**. For each of the 5 vars
(`DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ALLOWED_EMAILS`):
set the **Production** scope to the prod values and the **Preview** scope to the **staging** values.
(`NEXT_PUBLIC_*` are build-time — a preview build bakes in the staging URL automatically.)

## Testing a new version
1. Make changes on a branch; open a PR / push the branch.
2. Vercel builds a **Preview** deploy → it uses the **staging** DB + staging auth. Test freely there.
3. Run the **UAT checklist** against the preview URL.
4. When it passes, merge to `master` → **Production** deploy (prod DB), then tag the commit (e.g. `v2.0`).

## Local testing against staging
```bash
# run the app locally but pointed at the staging DB/auth:
node --env-file=.env.staging node_modules/next/dist/bin/next dev
```

> Schema changes: run `npm run db:push:staging` first and verify on staging before ever touching
> production. On production prefer `prisma migrate` with reviewed SQL (not `db push`), and back up first.

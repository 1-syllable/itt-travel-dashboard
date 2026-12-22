# AGENTS.md

Operational guide for AI coding agents (and humans) working on this repo, centered on the
**deployment process**. Pair with: `README.md` (setup/run), `SPECIFICATIONS.md` (design decisions),
`docs/keepalive-workflow.md` (keepalive).

## What this is
Shared, multi-user Umrah sales dashboard. **Next.js (App Router) + Prisma + Supabase (Postgres +
Auth), deployed on Vercel**, installable as a PWA. Staff data lives in **Postgres**, separate from the
code. The UI was ported verbatim from a prototype; only the data layer (localStorage -> shared API)
changed.

## Golden rules (do not violate)
- **Never commit secrets.** `.env`, `.env.staging`, `.env.production` are gitignored. Keep URLs,
  project refs, keys, and staff emails **out of committed docs** — use placeholders.
- **Repo is private** (internal sales data). Keep it that way.
- **Data lives in the DB, not the code.** A normal deploy never touches staff data. Schema changes
  must be **additive / nullable**; a destructive migration needs a reviewed migration + a backup
  first (free tier has no PITR). The seed is idempotent (loads only when empty).
- **Verify with real output.** `npm run e2e` (14 checks vs a real DB) must pass before shipping.
- Prefer `patch` for targeted edits; this repo's docs are scrubbed — keep them that way.

## Commands
```bash
npm install
npm run dev            # local dev at :3000 (redirects to /login)
npm run build          # prisma generate && next build  (on Windows use `npx next build` if EPERM)
npm run e2e            # data-layer verification against the DB in .env
npm run seed           # load prisma/seed-data.json (idempotent)
npx prisma db push     # apply schema to the DB in .env
```

## Deployment process (the main workflow)
Deploys go out through a **company deploy fork**; this repo is the upstream that agents push to.

1. **Branch + change + verify locally:** edit, `npm run e2e`, `npx tsc --noEmit` (use
   `; echo "EXIT=$?"`, never a pipe — see gotchas).
2. **Push upstream** to `master` (see the push ritual in gotchas — fetch + rebase first).
3. **Sync the deploy fork:** on the fork, **Sync fork -> Update branch**. Vercel redeploys on that
   push. (Agents cannot do this step — it is the human's action.)
4. **Env vars (5)** are set in Vercel, not the repo: `DATABASE_URL` (pooled 6543), `DIRECT_URL`
   (5432), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ALLOWED_EMAILS`. Production
   scope = prod values; Preview scope = staging values.
5. **Function region:** `vercel.json` pins functions to the DB's region. Keep them matched.
6. **After UAT sign-off, tag the commit** (e.g. `v2.0`) as a rollback baseline. Release candidates
   use `-rcN` (e.g. `v2.0-rc1`).

Schema/data already live in Supabase, so Vercel does **not** migrate or seed on deploy — only
`prisma generate` (via the build script).

## Critical gotchas (these have already bitten — avoid repeating)
- **Function region must equal the DB region.** Vercel's default (`iad1`, US) far from the DB makes
  every query cross-region (~400ms x several calls = slow). Diagnose: `curl -sD - -o /dev/null
  https://<app>/api/departures` -> read `X-Vercel-Id: <edge>::<function-region>::...`. Fix in
  `vercel.json` `"regions"`, then **redeploy** (build-time). In-region, `/api/health` reports ~single
  digit `ms`.
- **URL-encode the DB password** in `DATABASE_URL`/`DIRECT_URL` (chars like `! & , / ? #`), or Prisma
  throws `P1013` "invalid port number".
- **`NEXT_PUBLIC_*` are inlined at build time** — changing them in Vercel does nothing until a
  redeploy. `NEXT_PUBLIC_SUPABASE_URL` must be the bare Project URL ending at `.co`, never
  `.../rest/v1/` (wrong value -> "Invalid path specified in request URL" on login).
- **Pushing `.github/workflows/*` needs a token with `workflow` scope.** The CLI token usually lacks
  it ("refusing to allow an OAuth App to create or update workflow ..."). Add such files via the
  GitHub **web UI** (browser session has the scope) or `gh auth refresh -s workflow`.
- **Push ritual:** `git push | tail` (any pipe) **masks the push exit code**. Run bare `git push` and
  check `PUSH_EXIT=$?`. The deploy fork moves origin ahead often, so before pushing:
  `git fetch`; if `! git merge-base --is-ancestor origin/master HEAD` then `git pull --rebase`.
- **Windows git-bash specifics:** native `curl` cannot write MSYS `/tmp` (use a real dir or stdout);
  kill a port with `cmd //c "taskkill /F /PID <pid>"`; run `npx next build` directly if
  `prisma generate` hits an EPERM file lock.
- **Auth gate:** `/api/*` returns 401 JSON (not a redirect); static assets, `/manifest.webmanifest`,
  `/sw.js`, and `/api/health` are excluded from the gate — keep them excluded when editing middleware.

## Keepalive & health
`/api/health` is public and runs `SELECT 1`. A scheduled ping (GitHub Actions cron or external
monitor) keeps the free-tier DB from auto-pausing and a function warm. See `docs/keepalive-workflow.md`.

## Repo map (see README for the full layout)
```
vercel.json                  function region pin
prisma/                      schema (Departure + AuditLog) + seed data
src/app/                     pages, auth routes, api/* (departures, audit, health)
src/lib/                     prisma singleton, departures/audit logic, supabase/* auth + middleware
public/                      dashboard.js (ported UI), PWA sw.js + icons
scripts/                     seed.ts, e2e.ts
```

## Testing new versions safely
Use a **separate Supabase project** as staging and point Vercel **Preview** at it so production data
is never touched (staging provisioning is managed outside this repo). Then run the UAT checklist,
promote + tag.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

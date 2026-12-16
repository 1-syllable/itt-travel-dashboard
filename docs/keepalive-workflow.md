# Keepalive workflow — how to enable

Pings the live app's DB-backed `/api/health` every ~10 min so the Supabase free-tier
database never auto-pauses and a Singapore serverless function stays warm (fewer cold
starts). Runs on GitHub's infrastructure — works even when both laptops are off.

## Why this file isn't already a workflow
Pushing a file under `.github/workflows/` over git requires a token with the `workflow`
scope, which the CLI token here doesn't have. Your **browser** session on GitHub does.

## Enable it (≈1 min, via GitHub web — recommended)
1. Open the repo on github.com → **Add file → Create new file**.
2. Name it exactly: `.github/workflows/keepalive.yml`
3. Paste the YAML below → **Commit**.
4. **Actions** tab → enable workflows if prompted. It then runs on schedule; use
   **Run workflow** to test immediately.

> Note: GitHub pauses scheduled workflows after ~60 days of no repo activity — any
> push/commit re-arms it. Also confirm the URL below matches your production domain.

## Alternative (no repo change)
Use a free external uptime monitor (cron-job.org, UptimeRobot) to GET
`https://itt-sales-dashboard.vercel.app/api/health` every 5–10 min. Same effect.

## Workflow YAML
```yaml
name: keepalive

on:
  schedule:
    - cron: "*/10 * * * *" # every 10 min (GitHub may delay a few min under load)
  workflow_dispatch: {}

concurrency:
  group: keepalive
  cancel-in-progress: false

jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - name: Warm app + Supabase DB
        run: |
          URL="https://itt-sales-dashboard.vercel.app/api/health"
          code=$(curl -s -o /tmp/body -w "%{http_code}" --max-time 30 "$URL" || echo "000")
          echo "GET $URL -> $code"
          cat /tmp/body 2>/dev/null; echo
          test "$code" = "200"
```

# Rule 05 — Deployment & Releases (डिप्लॉय अनुशासन)

## 1. Release Source

1. Every host deploys **only from `main`** (rule 01). Feature branches never
   touch production — neither the VPS, Cloud Run, nor the retired Worker.
2. CI (`deploy-vps.yml`) may auto-deploy from main; manual deploys use
   `infrastructure/scripts/auto-deploy.sh`.

## 2. Fixed Deploy Sequence

```
git pull --ff-only origin main   (कभी reset --hard नहीं)
npm install --legacy-peer-deps
migrate-db.sh                    (version-tracked, atomic)
run-scripts.sh                   (unapplied system scripts)
[frontend builds if changed]     (npm --prefix frontend/apps/<app> run build)
pm2 restart <process> && pm2 save
curl health check                (fail = loud error)
```

1. `git reset --hard` on the VPS is FORBIDDEN — local VPS state may only be
   discarded through an explicit, approved procedure.
2. Every deploy ends with the API health check (`/health` must be 200/UP).
3. A failed step aborts the deploy with a visible error — no `|| true` masking.

## 2.1 Legacy Workers Deploy Sequence (`RETIRED` — manual only)

> Since 04-12-2026 the backend runs the same `server.ts` on **Cloud Run
> (interim)** and the **VPS (primary)**. Do not deploy the Worker unless you are
> performing an emergency rollback during the cutover window. §2 is the sequence
> for both supported hosts; only the env file and DNS differ.

```
gh pr merge (Director only)  →  main
npx tsx backend/scripts/ci/prepare-worker-deploy.ts
npx wrangler deploy -c infrastructure/cloudflare/wrangler.deploy.json
# Once initially or upon rotation (never in plain config.vars):
npx tsx backend/scripts/ci/sync-worker-secrets.ts --config=infrastructure/cloudflare/wrangler.deploy.json
curl https://api.nasven.com/health   (must be 200/UP)
```

1. Migrations are **not** run by the Worker. They run from CI
   (`ci:run-migrations`) before the deploy, additive only (rule 04).
2. `wrangler deploy --dry-run` (`npm run build:worker`) must still pass on every
   PR — it keeps the dormant adapter code buildable (portability gate of rule 18),
   not because the Worker is a deployment target.
3. All Worker runtime secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`,
   `INTERNAL_WORKER_SECRET`, `MIGRATION_ADMIN_SECRET`, `LIVEKIT_API_KEY`,
   `LIVEKIT_API_SECRET`, `PORTAL_ENCRYPTION_KEY`, `SMTP_USER`, `SMTP_PASS`,
   `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) live
   exclusively in encrypted Cloudflare Worker secret bindings (`wrangler secret put`
   via `sync-worker-secrets.ts` invoked by both `deploy-worker.yml` and
   `secrets-sync.yml`), never in plain `vars` (rule 07, rule 19). `prepare-worker-deploy.ts`
   rejects any protected secret key in `config.vars` (even empty strings) and never
   generates ephemeral random signing keys when env vars are unset. CI/VPS-only
   credentials (`NASVEN_DB_PASSWORD`, `NEON_DATABASE_URL`, `CLOUDFLARE_API_TOKEN`)
   are likewise blocked in `config.vars` and never pushed to the Worker.
4. Queue bindings are NOT used (`wrangler.jsonc` stays queue-free per PR #271);
   background scheduling uses Cron Triggers + idempotent PostgreSQL outbox ticks.

## 3. Zero-Downtime & Rollback

1. API restarts under PM2 are rolling per-process; DB migrations must be
   backward-compatible (additive) so old code keeps working during rollout.
2. Rollback = redeploy the previous `main` commit (git revert/revert-PR),
   then re-run migrations only if the new migration is reversible by design.
   On Workers, `wrangler rollback` restores the previous version instantly.
   Cross-runtime rollback is a DNS record: point `api.nasven.com` back to the
   VPS IP. Target: under 5 minutes, no code revert.
3. Before switching traffic between VPS nodes: verify health on the target
   (`vps-verify-sync.ts`), then update Cloudflare DNS — never blind.

## 4. Frontend Deploys

1. Build each app with its own package (`npm --prefix frontend/apps/<app>`),
   never from the repo root.
2. **Primary (Cloudflare Workers via OpenNext — `deploy-frontend.yml`):**
   - Each Next.js app in `frontend/apps/<app>` stays **pure standard Next.js**
     with zero hardcoded Cloudflare-only runtime SDK imports inside `app/` or
     `components/`.
   - `@opennextjs/cloudflare` and generated `wrangler.jsonc` are applied strictly
     at CI build time without polluting app source or `package-lock.json`.
   - API URLs come strictly from build/env (`NEXT_PUBLIC_API_BASE`).
3. **Fallback (VPS PM2 + Caddy — zero code rewrite):**
   - Static exports (`out/`): served on their fixed loopback ports.
   - Dynamic Next.js apps (`astrology`, `navasanganakah-site`, `yagya-ashram`,
     `admin`, etc.): `next build && next start` on fixed internal ports (rule 03).

## 5. Release Communication

1. Merged PRs must describe what changed and what to verify in production.
2. Breaking/risky changes are announced before merge; rollback path is stated
   in the PR description.
# Rule 05 — Deployment & Releases (डिप्लॉय अनुशासन)

## 1. Release Source

1. Every host deploys **only from `main`** (rule 01). Feature branches never
   touch production — neither the VPS, a frontend custom domain, nor the retired
   Worker. A Cloudflare **Preview** (§4.3) is not production: it runs an isolated
   copy under the same Worker, on its own `workers.dev` URL, with no custom
   domain and no production traffic.
2. Main pushes run backend validation only. The Director dispatches
   `deploy-vps.yml`, `deploy-cowork.yml` or `vps-secrets-sync.yml` on main
   with the full merged SHA after staging evidence and all applicable PR
   checks pass. For a Core release, explicitly select `Production VPS`.
   The default `Test Only (Skip Deployment)` runs validation only.
   Review all AI findings before merging. Set repository variable
   `NASVEN_RELEASE_DIRECTOR_ID` to the Director's numeric GitHub user ID.
   Restrict the production environment to main and require release review
   where supported. Missing identity, stale revision, failed main CI or missing
   Kilo success on the merged PR head blocks dispatch execution. Re-dispatch
   instead of rerunning old jobs. Record the previous image and rehearse
   recovery before rollout. A manual backend
   deploy runs `infrastructure/scripts/docker-deploy.sh`; `auto-deploy.sh` is
   legacy PM2 and must not be used.

## 2. Current VPS Deploy Sequence (transition and rollback)

The VPS is a **deploy mirror**, not a development checkout. It runs only the
Docker Compose backend stack (`api`, `heavy-worker`, `migrate`, `caddy`,
`cloudflared`); frontends are never built or served there.

```
cd "$APP_DIR"
git config core.fileMode false
# Discard tracked-file drift left by older deploys. Untracked runtime files
# such as .env are preserved. This is the ONLY approved reset on the VPS.
git reset --hard HEAD
git pull --ff-only origin main
bash infrastructure/scripts/docker-deploy.sh   # build + migrate + up + health
curl health check                              # /health must be 200/UP
```

1. Production deploy is `.github/workflows/deploy-vps.yml` →
   `infrastructure/scripts/docker-deploy.sh`; it is idempotent.
2. `git reset --hard HEAD` is allowed **only** inside the deploy pipeline and
   **only** for tracked files; it may not touch `.env` or other untracked
   runtime state. No operator runs it by hand on the VPS.
3. The database is external Neon (`DATABASE_URL`); the VPS does not host
   PostgreSQL. Migrations run in the one-shot `migrate` container.
4. Every deploy ends with the API health check (`/health` must be 200/UP).
5. A failed step aborts the deploy with a visible error — no `|| true` masking.

## 2.1 Legacy Workers Deploy Sequence (`RETIRED` — manual only)

> Current transition baseline (08-12-2026) is **VPS Docker**: Neon is the database and
> every frontend is on Cloudflare. Google Cloud Run is not used in production. Do not deploy
> the Worker unless separately approved for an emergency rollback; §2 is the
> current production sequence until managed cutover gates in §2.3 pass.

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

## 2.2 Core API request-based Cloud Run evaluation (PLANNED — staging only)

The Director's 1 January 2027 direction is to migrate Core API first, then other
services separately. This is a bounded **evaluation policy**, not authorization
to provision, deploy, spend, merge or cut over production.

1. Use the existing `server.ts` and portable `node-vps` runtime with explicit
   `PLATFORM=cloud-run` only after the external scheduler selector (PR #956)
   and persistent storage configuration (`STORAGE_DRIVER=r2`, distinct staged
   bucket) are reviewed and verified. PLATFORM alone does not establish either
   property; prove no in-process timer and restart-safe storage before deployment.
   Request-based CPU/billing only, min instances 0;
   initial bounds: 1 vCPU, 1 GiB, concurrency 10, max instances 3 and 60s
   timeout. Changes require measured evidence and Director review.
2. Staging is private authenticated ingress/IAM only, a distinct service,
   project-scoped least-privilege deployer/runtime identities, staged database,
   object storage and secrets. No real customer data, production secrets,
   production webhook callbacks, DNS, production traffic or actual paid actions.
   Use only synthetic data and explicitly approved budget/quota. No direct
   public origin, no anonymous invocation, no automatic deployment.
3. A separately reviewed staging-only deployment workflow and precise topology
   guard amendment are required before execution. The existing guard bans Cloud
   Run workflows; until that review is merged, retain the ban. Main SHA,
   immutable container digest and staging environment reviewer must be verified.
   Dedicated keyless WIF must restrict issuer/audience, immutable repository and
   owner IDs, exact main ref, staging environment subject, manual dispatch event
   and exact approved staging workflow ref; deny other refs/workflows/environments
   and prove denial before granting a scoped deployer identity. Do not reuse the
   staging secret-probe identity. Never use historical Cloud Run scripts.
4. Rule 24 remains authoritative. Actual secret cutover, IAM provisioning,
   staging deploy or incurred cost requires separate approval and audit evidence.
   Production GitHub-secrets-to-VPS flow remains unchanged.
5. Prove PORT startup, authentication and tenant isolation, existing API contract,
   payment/webhook replay on test fixtures, storage recovery, bounded external
   scheduler/queue, scale-to-zero/restart, shared rate limits, restore, logging,
   budget/quota, latency and rollback. An offline or staging PASS is not a
   production release.
6. The current VPS remains the sole live backend until §2.3 gates pass.
   No DNS change, production duplicate writes, VPS stop/shutdown or billing
   change under this staging evaluation policy. Keep Cloudflare frontend topology intact.

## 2.3 Managed production target (PLANNED, gated activation)

VPS-only hosting is no longer the target architecture. Keep one portable Core
API codebase and migrate service by service; the target is request-based Cloud
Run for Core with zero minimum instances, separately approved managed jobs,
storage, data and integrations, and no VPS retained, including for media.

- Before each production activation require a reviewed immutable deployment
  path and security/topology guard, passing migration history and other CI,
  isolated staging smoke/load, payment/login tests, backup/restore and rollback
  proof, cost bounds, named Director approval and monitored canary. Production
  deployment/DNS/billing changes are independent approvals; no auto-merge or
  automatic cutover. Only a single active writer per workflow during transition.
- Retain the previous deployment for the agreed rollback period. Do not retire
  any VPS or standby host until all DNS, callbacks, jobs, media, files, logs,
  credentials and traffic dependencies have been removed, restore and monitoring
  passed, costs compared and the Director explicitly approves final termination
  and billing closure. A deadline never substitutes for these gates.

## 3. Zero-Downtime & Rollback

1. Docker Compose restarts containers with healthchecks; DB migrations must be
   backward-compatible (additive) so old code keeps working during rollout.
2. Rollback = redeploy the previous `main` commit (git revert/revert-PR), then
   re-run migrations only if the new migration is reversible by design. Target:
   under 5 minutes, no manual host edit.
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
3. **Preview is mandatory for content/UI changes (Cloudflare Worker Previews):**
   - Every frontend change is first inspected on a **Preview**, never on the live
     site. Production is not a review environment.
   - CI (`.github/workflows/deploy-frontend-preview.yml`) runs
     `wrangler preview --name pr-<number>` on every PR that touches
     `frontend/apps/**`, uses the `previews` block from the branch's
     `wrangler.jsonc`, and comments the Preview URL on the PR.
   - A manual Preview is
     `./scripts/frontend/deploy-worker.sh <app> --preview [--name <preview>]`.
     It is deleted with
     `gh workflow run deploy-frontend-preview.yml -f app=<app> -f preview_name=<preview> -f delete_preview=true`
     (or `npx wrangler preview delete --name <preview>`); previews must not
     linger after review.
   - A Preview must never attach a custom domain and must never receive
     production traffic. Preview URLs are `workers.dev` only and carry
     `X-Robots-Tag: noindex`. The Preview is deleted when its PR closes.
     Enabling the `workers.dev` **preview** toggle does not enable the
     production `workers.dev` URL: production answers on its custom domain only.
   - Requires Wrangler `>= 4.135.0`; both deploy paths install `wrangler@latest`
     at build time, so the version is never stale in the repo.
4. **Production frontend deploy:** only after the PR is merged into `main`,
   `deploy-frontend.yml` runs `wrangler deploy` for the changed apps. Nobody runs
   `wrangler deploy` from a feature branch or a developer workstation.
5. **No VPS frontend fallback:** the VPS runs backend containers only. A
   frontend that cannot be deployed as a Cloudflare Worker is a release blocker,
   not a reason to start PM2 on the VPS.
6. **Topology law (non-negotiable):** frontends live **only** on Cloudflare
   Workers — OpenNext Workers for Next.js apps, static-assets Workers for
   Vite/static apps (e.g. `acharypdt-site` via `deploy-acharypdt-worker.yml`).
   **Cloudflare Pages is banned** for every app in this repo (no `pages deploy`,
   no Pages projects, no `*.pages.dev` serving). The backend currently deploys
   to our VPS in production (`deploy-vps.yml` from `server.ts`); no Cloud Run
   production or backend Worker deploy workflows may exist under the existing
   guard. The managed target in §2.3 allows future reviewed production paths
   only after its gates; do not change this guard until a distinct reviewed
   workflow and precise staging/production checks are ready. A staging-only
   Core workflow may be proposed under §2.2. Every app in `frontend/apps/` must have
   an automatic deploy path on merge (the push matrix, or a dedicated
   static-assets workflow) — an app that can only be deployed by hand, or
   that falls out of the matrix (e.g. static-export output), is a release
   blocker. Enforced in CI by `backend/scripts/ci/check-frontend-topology.ts`.

## 5. Release Communication

1. Merged PRs must describe what changed and what to verify in production.
2. Breaking/risky changes are announced before merge; rollback path is stated
   in the PR description.
3. **Mobile releases (Google Play):** every upload — closed testing included —
   carries user-facing notes with emoji bullets in `whatsnew-hi-IN` and
   `whatsnew-en-US` under `flutter/astrology-offline/distribution/whatsnew/`.
   See rule 21. No upload without them; the deploy workflow rejects missing,
   stale-length (>500 chars) or emoji-free notes.
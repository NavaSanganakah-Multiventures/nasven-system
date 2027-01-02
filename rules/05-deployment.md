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

## 2. Fixed Deploy Sequence (Docker on the VPS)

> Amended 2027-01-02: this is the sequence for current production traffic and
> for rollback. The managed-first target and its cutover gates are in §2.2.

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

> Since 08-12-2026 production is **VPS Docker only**: Neon is the database and
> every frontend is on Cloudflare. ~~Google Cloud Run is not used.~~
> **Superseded 2027-01-02** for the Cloud Run statement (Director decision, see
> §2.2): the Core API is deployed and smoke-tested on Cloud Run, but production
> traffic is still served by the VPS until the Director approves cutover. Do not
> deploy the Worker unless you are performing an emergency rollback; §2 is the
> production sequence **until the §2.2 cutover gates pass**.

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

## 2.2 Managed-first target, platform routing and cutover gates (amended 2027-01-02)

**Status: PARTIAL.** Verified state on 2027-01-02: Cloud Run has one service,
`nasven-core-api` (asia-south1), deployed and smoke-tested (**Tested**, not
Live). Cloud Scheduler has 0 jobs and the Cloud Tasks API is disabled.
Production traffic for `api.nasven.com` was last known to be on the VPS (UNVERIFIED today: the custom domain was not changed, and DNS alone does not show where traffic goes). Per-service state
and evidence are only in [`infrastructure/SERVICE-MAP.md`](../infrastructure/SERVICE-MAP.md).
Do not write "production is on Cloud Run" anywhere until the Director approves
cutover and the service map says **Live**.

1. **Target (Director, 2027-01-01 / 2027-01-02):** managed-first. The Core API
   runs on request-based Cloud Run. Heavy work also runs on Cloud Run
   (services or Jobs). Other short Python/Node work may run on Catalyst AppSail
   **only** if it passes the AppSail criteria in the service map (p95 below
   about 10 s with a hard 30 s ceiling, memory below 2 GB, stateless,
   idempotent, measured test first, Rule 28 security gates, Director approval).
   Catalyst QuickML is for our own AI through the adapter: a measured pilot
   behind a default-OFF flag, with Gemini as fallback. A task runs on one
   platform only; moving it removes it from the old one.
2. **Production stays on the VPS until cutover is approved.** The VPS deploy
   path (§2, `deploy-vps.yml`) remains the rollback path (gated by the
   repository variable `VPS_DEPLOY_ENABLED`; its current value is unverified).
   No permanent VPS is a design requirement, and no deadline replaces the gates.
3. **Cutover gates (all required, each a separate approval).** A reviewed
   immutable deploy path and Rule 28 gates; passing migration history and CI;
   staging smoke and load evidence; login and payment/webhook replay tests on
   test fixtures; backup/restore and rollback proof; cost bounds and budget
   alerts; the public-exposure conditions of
   [Rule 02 §11](02-security.md) (authentication/RBAC/tenant isolation on every
   route, separately protected admin, Cloudflare Access token verification,
   direct-origin bypass closed or verified); named Director approval; monitored canary. DNS, billing, IAM/WIF and
   secret-store changes are independent approvals. Exactly one active writer
   per workflow during transition (no duplicate production writes). Keep the
   previous deployment for the agreed rollback period.
4. **VPS retirement** requires every DNS record, callback, job, media path,
   file, log, credential and traffic dependency to be removed or replaced, restore
   and monitoring to pass, costs compared, and explicit Director approval of
   termination. The VPS-hosted LiveKit/coturn media, Caddy panel, `pg_dump`
   backups and WeasyPrint worker (Rule 18 §6) stay until each has a verified
   managed replacement or a recorded Director deferral.
5. **What this section does not authorize:** no IAM, WIF, Secret Manager, spend,
   Cloud Tasks/Scheduler enablement, DNS, production deployment, Catalyst
   Production environment, QuickML endpoint, VPS retirement or real customer
   data to a new platform. Each is its own Director approval recorded in its PR.
6. Rule 24 secrets authority and Rule 18 portability are unchanged.
   Lineage: the gated-cutover and VPS-retirement wording comes from PR #960
   (governance proposal, not merged). This section supersedes that proposal.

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
   no Pages projects, no `*.pages.dev` serving). The Core API deploys **only** to Google Cloud
   Run through `deploy-core-cloud-run.yml` (Director, 2027-01-01; setup in
   `infrastructure/gcp/README.md`); this names the reviewed deploy workflow, not
   the production traffic location, which stays on the VPS until the §2.2
   cutover is approved. `deploy-vps.yml` is the rollback path gated by the
   repository variable `VPS_DEPLOY_ENABLED`. ~~No other Cloud
   Run or backend Worker deploy workflow may exist.~~ **Superseded 2027-01-02** for
   Cloud Run only (see the allowlist below; PR #979); the backend-Worker ban is
   unchanged. Every app in `frontend/apps/` must have
   an automatic deploy path on merge (the push matrix, or a dedicated
   static-assets workflow) — an app that can only be deployed by hand, or
   that falls out of the matrix (e.g. static-export output), is a release
   blocker. Enforced in CI by `backend/scripts/ci/check-frontend-topology.ts`.

   **Cloud Run deploy workflow allowlist (exact, fail-closed).** Only these
   files may deploy to Cloud Run. Any other workflow that deploys to Cloud Run,
   by file name or by command (`gcloud run deploy`, `gcloud run services` or
   `jobs` create/update/replace/update-traffic, `google-github-actions/deploy-cloudrun`),
   fails CI. Read-only `gcloud run ... describe` is not a deploy.

   | Workflow | Owns | Status | Approval |
   |---|---|---|---|
   | `deploy-core-cloud-run.yml` | Core API (`nasven-core-api`), the one canonical Core path | In `main` | Director, 2027-01-01 |
   | `deploy-heavy-worker-cloud-run.yml` | Heavy worker service (PDF/OCR/import), separate service and identity from Core | **Proposed** in PR #977; the file is not in `main` and nothing is Built or Live until #977 merges with test evidence | Director, 2027-01-02 (recorded by the merge of this rule) |

   Adding a row is a reviewed change to this table **and** to
   `CLOUD_RUN_DEPLOY_WORKFLOWS` in `backend/scripts/ci/frontend-topology-policy.ts`
   in one PR, with a named owner, a separate deploy identity (Rule 28 B.1 g), and
   Director approval. The legacy backend Cloudflare Worker deploy workflow
   (`deploy-worker.yml`) stays banned. Regression test:
   `npm run test:frontend-topology` (`backend/tests/test-frontend-topology-guard.ts`);
   the guard also self-checks the policy on every CI run.

   **Record of this change (Rule lifecycle):** reason, PR #977 adds the heavy
   worker workflow and the old blanket sentence would fail its CI; evidence,
   `rules/05` §2.2 targets separate Cloud Run services/Jobs and
   `infrastructure/SERVICE-MAP.md` lists #977 as Proposed; effective
   2027-01-02; approval, the Director's merge of PR #982 (split out of PR #979);
   supersedes only the sentence struck above. The #977 workflow, the PR #960
   wording and the #978 stacked-on-#977 prerequisite are not declared here as
   Built or Live.

## 5. Release Communication

1. Merged PRs must describe what changed and what to verify in production.
2. Breaking/risky changes are announced before merge; rollback path is stated
   in the PR description.
3. **Mobile releases (Google Play):** every upload — closed testing included —
   carries user-facing notes with emoji bullets in `whatsnew-hi-IN` and
   `whatsnew-en-US` under `flutter/astrology-offline/distribution/whatsnew/`.
   See rule 21. No upload without them; the deploy workflow rejects missing,
   stale-length (>500 chars) or emoji-free notes.
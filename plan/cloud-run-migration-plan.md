> **Historical proposal only.** Track A and the Core deploy examples below are out of scope for the current Core image. Do not run these commands. The startup guard requires R2, verified database TLS, an admin IP allowlist and explicit API and issuer URLs. See [Core startup requirements](../infrastructure/CORE-CLOUD-RUN-PREFLIGHT.md) before preparing a separate staging deployment.

# NASVEN — Detailed Google Cloud Run Migration Plan

> Historical proposal. For current planning see [Stateless compute and resumable workflows](stateless-compute.md). Production remains on VPS.

> **Status:** PLANNED (no production change yet)
> **Date:** 03-12-2026
> **Scope:** `backend/services/core-api`, `backend/services/heavy-worker`, deployment/CI. Frontends stay on Cloudflare Workers.
> **Hosting direction (04-12-2026):** the backend is **VPS-first**. Google Cloud Run is the **interim host of the same Node runtime** (`server.ts`, `RUNTIME=node-vps`); moving to the VPS later is env + DNS only, not a code change. The backend Cloudflare Worker is retired (manual-only legacy workflow, no `api.nasven.com` route, no cron). See `infrastructure/DEPLOYMENT-PORTABILITY.md`.
> **Relation to #357:** keeps the same target architecture but documents the real work. Track A delivers "zero application-code change"; Track B is the native adapter follow-up.
>
> **Two migration tracks:**
> - **Track A — zero application-code change (recommended first):** mount a GCS bucket as a shared read-write volume in both Cloud Run services. No TypeScript/Python changes; one-time R2 → GCS data copy. See §5A.
> - **Track B — native R2 adapter (follow-up):** add an S3-compatible adapter. Better performance and cleaner labelling, but requires code changes. §6 describes this track.

## 0. सार (Hindi)

Live `api.nasven.com` अभी पुराने रास्ते पर है; लक्ष्य यह है कि **VPS canonical runtime** रहे और **अभी interim में Cloud Run** वही Node code चलाए। Backend Cloudflare Worker retire हो रहा है (deploy manual-only, domain/cron हटाए गए)। Cloud Run पर जाने के दो रास्ते हैं:

- **Track A (पहले यही):** GCS bucket को दोनों Cloud Run services में read-write volume की तरह mount करें। Application code में बदलाव शून्य। R2 का data एक बार GCS में copy करना होगा। Domain, secrets और CI बदलेंगे।
- **Track B (बाद में, optional):** R2 S3 adapter लिखें। Data copy नहीं चाहिए और performance बेहतर, पर code बदलना पड़ेगा।

दोनों में common: heavy worker को `--no-cpu-throttling`, domain cutover, secrets, और पुराना API Worker deploy बंद करना। DB, CORS, frontends और migrations में बड़ा बदलाव नहीं चाहिए।

---

## 1. Goal and non-goals

### Goal

Move the public API (`core-api`) and the private compute service (`heavy-worker`) to Google Cloud Run while keeping:

- Cloudflare as the edge (DNS, WAF, TLS, custom domains).
- PostgreSQL as the only database (Neon today, portable later).
- The same Hono application code and the same REST contract.
- A one-command rollback to the previous host (VPS or the legacy Worker) during
  the cutover window.

### Non-goals (this migration)

- Moving the Next.js frontends off Cloudflare Workers.
- Moving LiveKit / Coturn off the VPS.
- Changing the database engine, schema, or migration process.
- Building the astrology consultancy product (PR #358 plan) — this migration only prepares the platform for it.

---

## 2. Verified current state (03-12-2026)

| Component | Current reality | Evidence |
|---|---|---|
| Edge / DNS | Cloudflare proxy in front of `api.nasven.com` | `server: cloudflare` response header |
| Public API | **Cloudflare Worker** `nasven-core-api`, not the VPS | `/health` returns `"mode":"hyperdrive"`, `uptime: 0`; `deploy-worker.yml` ran successfully on `main` |
| Database | Neon PostgreSQL through Hyperdrive (Worker); `pg` pool with SSL on the node runtime | `wrangler.jsonc`, `db.node.ts`, `db-migrate.yml` |
| Media storage | R2 bucket `nasven-media` through the `MEDIA_BUCKET` binding | `wrangler.jsonc`, `storage.workers.ts` |
| Heavy worker | Python 3.11 FastAPI; writes PDFs to `STORAGE_VAULT_PATH`; calls core back with a file name | `backend/services/heavy-worker/app/*` |
| Heavy worker in production | **Unverified / likely broken on the Worker.** No `PYTHON_WORKER_URL` exists in `wrangler.jsonc` or the Worker secret sync list, so the Worker falls back to `http://127.0.0.1:8000` | `env.ts`, `prepare-worker-deploy.ts`, `sync-worker-secrets.ts` |
| Scheduler | In-process `setInterval` every 5s | `NodeSchedulerAdapter`, `server.ts` |
| Deployment | `deploy-worker.yml` (API Worker), `deploy-vps.yml` (VPS), `deploy-frontend.yml` (frontends). No Cloud Run workflow | `.github/workflows/` |
| Containers | Root `Dockerfile`: single stage, Node 20, `tsx` at runtime, no `.dockerignore`. Heavy worker Dockerfile is **untracked** | `Dockerfile`, `git status` |
| Root Next bridge | `app/api/[[...route]]/route.ts` mounts Hono for Next/Cloud Run preview, but is not the production API today | repo |

**Documentation drift:** README and several rules describe the VPS as the primary production runtime. `rules/18-runtime-portability.md` says Workers is primary. Neither matches the desired Cloud Run target yet; this plan updates that story in Phase 7.

---

## 3. Target architecture

```text
Internet
  │
  ▼
Cloudflare (DNS, WAF, TLS, custom domain api.nasven.com)
  │
  ├──► Cloudflare Workers frontends ──► https://api.nasven.com
  │
  ▼
Cloud Run: nasven-core-api  (public, asia-southeast1, min-instances 0)
  ├──► Neon PostgreSQL (pooled connection, SSL)
  ├──► GCS bucket — media, PDFs, private vault (Track A: read-write mount; Track B: R2 S3 API)
  ├──► Cloud Run: nasven-heavy-worker (Track A: public + secret; Track B: private ingress)
  ├──► SMTP (ZeptoMail public submission)
  └──► LiveKit (existing VPS WebRTC, unchanged)
  ▲
  │  Cloud Scheduler → POST /internal/cron/outbox-tick (Track B; Track A uses setInterval)
  │
Artifact Registry ◄── GitHub Actions (Workload Identity Federation)
Secret Manager ◄── GitHub Actions (secret sync)
```

**Runtime choice:** keep `RUNTIME=node-vps` on Cloud Run (it is still the Node runtime). Do **not** add a third `RUNTIME` value; use a separate `PLATFORM=cloud-run` flag only for VPS-only feature gates. This keeps Rule 18's two-runtime law intact.

---

## 4. Decisions required before coding

| ID | Decision | Recommended | Why |
|---|---|---|---|
| D1 | How core-api reaches the private heavy worker | **Track A: D1c (public + `X-Internal-Secret`); Track B: Direct VPC egress + `--ingress=internal`** | D1c needs no new code; VPC keeps the worker off the public internet for Track B |
| D1b | Fallback if VPC egress is too complex | `--ingress=all --no-allow-unauthenticated` + Google ID token | Needs a small code change to mint ID tokens |
| D1c | MVP / Track A networking | Public worker + `X-Internal-Secret` | Already implemented; least secure |
| D2 | Shared storage — **Track A (recommended first)** | **GCS bucket mounted read-write in both services at `/var/nasven/storage`** | Zero application-code change; Cloud Run supports read-write GCS mounts; requires a one-time R2 → GCS copy |
| D2b | Shared storage — **Track B (follow-up)** | R2 via S3 API | No data copy and better performance, but requires code changes |
| D2c | If GCS FUSE performance is unacceptable | Filestore NFS mount (also zero application-code) | POSIX-like and faster, but costs more and needs VPC |
| D3 | Cloud Run region | **`asia-southeast1` (Singapore)** when Neon is in Singapore; otherwise the region nearest to Neon | DB round-trip dominates API latency. Singapore is Tier 2 but avoids the Mumbai LB cost because it supports domain mappings. Keep the region configurable so a later move to Mumbai + LB is a one-variable change |
| D4 | `min-instances` | **0 for MVP**, review after cold-start measurements | Cost first; switch to 1 only if login latency is unacceptable |
| D5 | API container | **Root `Dockerfile` (Hono only)** | Smaller, faster, independent of Next; the Next bridge stays a preview tool |
| D6 | Scheduler | **Keep `setInterval` by default**; the protected tick endpoint is already shipped, so Cloud Scheduler can drive it when `min-instances=0` | `claimBatch` uses `FOR UPDATE SKIP LOCKED`, so multiple instances do not duplicate work; idle scale-to-zero only delays housekeeping |
| D7 | Custom domain | **Cloud Run domain mapping in `asia-southeast1`** (default, no LB cost); DNS-only during certificate issue, then Cloudflare proxy on. Use the global external Application Load Balancer instead when moving to `asia-south1` or when domain-mapping preview risk is unacceptable | Domain mappings are preview-only but supported in Singapore; Mumbai does not support them, so Mumbai would need the LB (~$18/month). Both paths preserve `cf-connecting-ip` once Cloudflare is proxied |

**For Track A, only D1c, D3, D4 and D5 need approval.** D2 becomes a config/data migration. For Track B, get written approval for D1, D2b, D3 and D5 before Phase 1.

---

## 5. Gap analysis

| # | Area | Today | Needed on Cloud Run | Code change? | Blocking? |
|---|---|---|---|---|---|
| 1 | Storage | Node adapter writes local disk; live data is in R2 | Shared R2/GCS adapter for the Node runtime; heavy worker uploads to the same bucket | **Yes** | **P0** |
| 2 | Heavy worker output | Writes PDF to local disk, returns `file_name` | Upload PDF, return `storage_key`, `storage_driver`, `is_public` | **Yes** | **P0** |
| 3 | Media callback | `jobs.controller.ts` hardcodes `'vps_local_disk'` | Use `result.storage_driver` / `result.storage_key` | **Yes** | **P0** |
| 4 | Heavy worker execution | FastAPI `BackgroundTasks`; core dispatch retries and waits for acceptance (shipped) | CPU always allocated, or Cloud Tasks, or synchronous request | No (shipped) | **P0** |
| 5 | Scheduler | `setInterval` in the API process; protected tick endpoint shipped | Cloud Scheduler + protected tick endpoint, or Cloud Run Job | No (endpoint shipped) | P2 (optional) |
| 6 | Domain | Worker owns `api.nasven.com` | Remove Worker route, map domain to Cloud Run, update DNS | Config/CI | **P0** |
| 7 | Old API deploy | `deploy-worker.yml` redeploys the API Worker on every backend change | Disable or convert to manual/legacy after cutover | CI | **P0** |
| 8 | Containers | No `.dockerignore`; single-stage; Node 20; `tsx` at runtime; heavy Dockerfile untracked; no Devanagari fonts | Multi-stage, Node 22, `PORT=8080`, fonts, healthcheck, commit Dockerfiles | Infra | **P0** |
| 9 | Database pooling | `DATABASE_POOL_MAX=20` per instance; Hyperdrive on Worker | Neon pooled connection; lower pool max; tune concurrency | Config | P1 |
| 10 | Secrets | Wrangler secrets | Secret Manager or Cloud Run env from GitHub secrets | Config/CI | P1 |
| 11 | Private networking | `X-Internal-Secret` header only | VPC egress + internal ingress, or IAM ID token | Infra/code | P1 |
| 12 | VPS-only features | Caddy writer, certificate controller, bash backup, `/var/nasven` paths | Feature-gate them on Cloud Run | **Yes** | P1 |
| 13 | Admin IP guard | First `x-forwarded-for` hop is trusted | Keep Cloudflare proxy (`cf-connecting-ip`), or fix hop selection | **Yes** | P1 |
| 14 | Rate limiting | In-memory `Map` in `login-rate-limiter.ts` | Per-instance limits are weak on Cloud Run; move to DB/Redis or accept for MVP | **Yes** | P2 |
| 15 | Metrics | Loopback-only or `METRICS_TOKEN` | Cloud Run always sends proxy headers → `METRICS_TOKEN` required | Config | P1 |
| 16 | Health probe | `/health` runs `SELECT 1` on every call | Keep, but configure startup/readiness probes and DB grace | Config | P2 |
| 17 | CI/CD | No Cloud Run workflow | Build → Artifact Registry → deploy → smoke test via WIF | CI | **P0** |

### 5.1 How Track A changes this table

Track A (GCS volume mount) removes the code changes in rows 1–3:

- The Node adapter keeps writing to `STORAGE_VAULT_PATH`; the path is now a GCS mount shared by both services.
- The heavy worker keeps writing PDFs to the same path; core reads them from the same mount.
- `jobs.controller.ts` keeps `'vps_local_disk'`; this is only a label. Rows 1–3 become **config/data migration**, not code.
- Row 4 becomes config (`--no-cpu-throttling`).
- Row 5 is optional for MVP: `claimBatch` uses `FOR UPDATE SKIP LOCKED`, and the protected tick endpoint now exists for Cloud Scheduler when you want external housekeeping.
- Rows 12–14 remain real limitations, but they are not blockers for the first cutover.

---

## 5A. Track A — zero application-code migration (recommended MVP)

This path gets the API onto Cloud Run without changing any TypeScript or Python application file. It relies on the built-in Cloud Storage volume mount, which supports read-write (`readonly=false`) and does not need Cloud Storage FUSE installed in the image.

### Why it works with the current code

| Current code | What it does | On Track A |
|---|---|---|
| `storage.node.ts` | reads/writes `path.resolve(STORAGE_VAULT_PATH)` | the path is a GCS mount, shared by all instances |
| `pdf_tasks.py` | writes `public/astrology_reports/...` and `private/invoices/...` under `STORAGE_VAULT_PATH` | same path, same keys, same files |
| `jobs.controller.ts` | reads `storage_key` from the worker callback and inserts `media_files` | unchanged; `vps_local_disk` is only a label |
| `EventDispatcher` | `setInterval` + `claimBatch` | safe across instances because of `FOR UPDATE SKIP LOCKED`; idle gaps are acceptable for housekeeping |

### Steps

1. **Create a GCS bucket** in the chosen region, for example `nasven-media-prod-<project>`.
2. **Copy R2 to GCS once**, preserving keys:
   ```bash
   rclone sync r2:nasven-media gcs:nasven-media-prod-<project> --checksum --progress
   ```
   Run it once before cutover and once again immediately before the domain switch to catch new files.
3. **Grant the runtime service accounts** `roles/storage.objectUser` on the bucket (read + write).
4. **Mount the bucket in both services** at exactly the same path:
   ```bash
   --add-volume name=media,type=cloud-storage,bucket=$MEDIA_BUCKET,readonly=false \
   --add-volume-mount volume=media,mount-path=/var/nasven/storage
   ```
   Set `STORAGE_VAULT_PATH=/var/nasven/storage` on both services.
5. **Heavy worker:** deploy with `--no-cpu-throttling`, `--memory=1Gi`, `--timeout=300`, `CORE_API_URL=https://api.nasven.com`, and the same `INTERNAL_WORKER_SECRET` as core-api.
6. **Networking:** the current code sends `X-Internal-Secret`. For the first cutover, the simplest zero-code option is a public worker URL with that secret (`--ingress=all --allow-unauthenticated`). Harden to VPC/internal later.
7. **Scheduler:** leave `setInterval` running for the MVP. It is idempotent across instances because of `SKIP LOCKED`; scale-to-zero only delays housekeeping.
8. **Domain, secrets, and CI:** follow Phase 6 and Phase 7; they are unchanged.

### What still changes (not application code)

- R2 → GCS data copy (one-time, plus a final sync before cutover).
- Cloud Run deploy config, env, secrets, and service accounts.
- Heavy worker Dockerfile committed + Devanagari fonts (otherwise Hindi PDFs render boxes).
- `.dockerignore` (optional but strongly recommended).
- Cloudflare Worker route removal and `deploy-worker.yml` disabled after cutover.
- Rollback window bookkeeping (see below).

### Caveats

- **GCS FUSE is not fully POSIX-compliant.** There is no file locking; concurrent writes to the same file are last-write-wins. This app writes each file once with a unique name (`<timestamp>_<name>`, `horoscope_<job>_<timestamp>.pdf`), so it is safe. Do not add code that appends to or renames shared files.
- **It is slower than local disk.** Fine for uploads and PDF generation; keep the heavy worker at `1Gi` memory (GCS FUSE uses about 64 MiB per open write and 1 MiB per read) and the core-api at `512Mi` or more.
- **`media_files.storage_driver` stays `'vps_local_disk'`.** This is cosmetic; reads and downloads use `storage_key` only. Track B fixes the label.
- **Rollback window:** after cutover, new files land in GCS; the old Worker reads R2 and will not see them. During the 48-hour rollback window, run the reverse mirror periodically:
  ```bash
  rclone sync gcs:nasven-media-prod-<project> r2:nasven-media --checksum
  ```
  Or shorten the rollback window and accept that files created after cutover are Cloud Run-only.
- **Admin IP guard** still needs Cloudflare in front so `cf-connecting-ip` is present.
- **Rate limiting** remains per-instance; for the MVP keep `max-instances=1` if strict login throttling matters, or accept the weaker limit.
- **VPS-only endpoints** (Caddy, backup) will fail if invoked; they are not part of the public API.

### Acceptance for Track A

- [ ] Upload a file through core-api; restart the core-api revision; the file still downloads.
- [ ] Generate an astrology PDF; restart both services; the PDF still downloads.
- [ ] Hindi text in the PDF renders correctly (fonts present).
- [ ] Run two core-api instances; a job is processed once, and uploads are visible on both.
- [ ] `media_files.storage_key` values match the objects present in GCS.
- [ ] Roll back to the Worker and confirm the pre-cutover files are readable.

---

## 6. Phased execution

Each phase ends with a verification gate. Do not start the next phase until the gate passes.

> **Track A follows Phase 0 → 2 → 3 → 4 → 6 → 7 plus §5A.** It skips Phase 1 and the Cloud Scheduler part of Phase 5. Track B executes every phase.

### Phase 0 — GCP foundation (no application changes)

- [ ] Confirm billing account and create/select a GCP project for production (and a separate staging project if budget allows).
- [ ] Enable APIs: `run.googleapis.com`, `artifactregistry.googleapis.com`, `secretmanager.googleapis.com`, `cloudscheduler.googleapis.com`, `compute.googleapis.com`, `iamcredentials.googleapis.com`.
- [ ] Create Artifact Registry repository `nasven` in the chosen region.
- [ ] Create service accounts:
  - `nasven-core-api@...` (Cloud Run runtime)
  - `nasven-heavy-worker@...`
  - `nasven-deployer@...` (GitHub Actions; only Artifact Registry write + Cloud Run deploy)
- [ ] Configure Workload Identity Federation for GitHub Actions; store the provider and service account in GitHub secrets.
- [ ] Create Secret Manager secrets (values never committed): DB password, JWT access/refresh, `INTERNAL_WORKER_SECRET`, `MIGRATION_ADMIN_SECRET`, `PORTAL_ENCRYPTION_KEY`, Razorpay keys, SMTP user/pass, LiveKit key/secret, `METRICS_TOKEN`, `ADMIN_EMERGENCY_KEY`.
- [ ] Create a VPC network + subnet + Direct VPC egress configuration for Cloud Run (D1), or plan the public-worker + secret fallback for Track A.
- [ ] **Track A:** create a GCS bucket (for example `nasven-media-prod-<project>`) in the chosen region; grant the runtime service accounts `roles/storage.objectUser`; copy R2 → GCS with `rclone sync` (run it twice: once now, once immediately before cutover).
- [ ] **Track B:** create R2 S3 API credentials scoped to the `nasven-media` bucket (D2b).
- [ ] Raise the R2 bucket CORS if the API will serve browser uploads through presigned URLs (not needed for the current server-side upload path).
- [ ] Lower the TTL of the `api.nasven.com` DNS record to 60s (do this at least 24h before cutover).

**Gate:** `gcloud run services list` works; a trivial hello-world image deploys and answers on `*.run.app`.

### Phase 1 — Code changes (P0, Track B only)

> **Track A:** skip this phase. Do the container work in Phase 2 and the Track A deploy in §5A. Keep this phase as the follow-up hardening work once the zero-code migration is stable.

#### 1.1 Shared storage adapter

- Add an S3-compatible adapter at `backend/services/core-api/src/core/adapters/storage/storage.r2-s3.ts` (or `storage.s3.ts`).
- Keep the existing key layout: `public/<orgId>/<timestamp>_<name>` and `private/<orgId>/...`.
- Select it in `core/adapters/storage/index.ts` when `RUNTIME=node-vps` and `STORAGE_DRIVER=r2`.
- Use a small SigV4 implementation (`aws4fetch`) or a lazy `import()` of the AWS SDK so the Worker bundle does not grow.
- Add env keys (all optional outside Cloud Run): `STORAGE_DRIVER`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_REGION=auto`.
- Return `driver: 'cloudflare_r2'` from the adapter so `media_files` stays consistent with the current Worker rows.

**Acceptance:** upload a small file through `POST /api/v1/storage/upload`, read it through `GET /api/v1/storage/public/:id`, delete it; restart the container and confirm the file still exists.

#### 1.2 Heavy worker writes to shared storage

- Add `boto3` (or an S3 client) to `backend/services/heavy-worker/requirements.txt`.
- In `app/tasks/pdf_tasks.py`, after rendering the PDF, upload it to R2 and return:
  - `storage_key`
  - `storage_driver: "cloudflare_r2"`
  - `file_name`
  - `file_size`
  - `is_public`
- Remove reliance on `STORAGE_VAULT_PATH` as the durable location. A local temp path is fine as a scratch area.
- Keep the same object keys the core already expects: `public/astrology_reports/<file>` and `private/invoices/<file>`.

**Acceptance:** a PDF created by the worker is downloadable from core-api after a full core-api restart, with no shared disk.

#### 1.3 Fix the media callback

- In `backend/services/core-api/src/modules/jobs/jobs.controller.ts`, replace the hardcoded `'vps_local_disk'` with `result.storage_driver || 'cloudflare_r2'`.
- Prefer `result.storage_key` when present; only derive the key when it is missing.
- Keep the existing fallback for legacy VPS rows.

**Acceptance:** `media_files` row shows `storage_driver='cloudflare_r2'` and the download URL works.

#### 1.4 Heavy worker execution model

Pick one (D1/D4 decision):

- **MVP (shipped):** deploy with `--no-cpu-throttling` and keep `BackgroundTasks`; core dispatch now retries (3 attempts), waits for the worker's `202`, and marks the job `FAILED` with a 503 if the worker cannot be reached (`modules/jobs/jobs.dispatcher.ts`).
- **Production:** create a Cloud Tasks queue; core enqueues a task; the worker endpoint processes synchronously and returns 200; Cloud Tasks retries on failure. This removes the long-running-background problem and the need for always-on CPU.

For both: set `CORE_API_URL=https://api.nasven.com` in the worker and keep `INTERNAL_WORKER_SECRET` identical on both services.

**Acceptance:** dispatch an astrology deep report; the job moves `PENDING → COMPLETED`; the PDF downloads; kill/restart the worker between dispatch and callback and confirm Cloud Tasks retry (if used).

#### 1.5 Scheduler

Shipped (optional on Track A):

- `POST /api/v1/system/internal/cron/outbox-tick` is guarded by `X-Internal-Secret` and calls `EventDispatcher.tick()`.
- It works beside the in-process `setInterval`; `claimBatch` uses `FOR UPDATE SKIP LOCKED`, so overlapping sweeps are safe.
- Create a Cloud Scheduler job every 1 minute that calls the endpoint with the secret header.
- A later refinement can add `SCHEDULER_MODE=external` and skip `NodeSchedulerAdapter` on Cloud Run, but it is not required for correctness.

**Acceptance:** a manual call drains an outbox row; Cloud Scheduler runs successfully for 15 minutes; no duplicate overlapping ticks.

#### 1.6 VPS-only feature gates

Add `PLATFORM=cloud-run` to `core/config/env.ts` and guard:

- `modules/hosting/hosting.caddy.service.ts` and `hosting.certificates.controller.ts` → return `501 NOT_SUPPORTED_ON_CLOUD_RUN`.
- `modules/system/backup.service.ts` (spawns `bash`) → return `501`.
- Any endpoint that reads/writes `/var/nasven/...` → return `501` with a clear message.

Do not delete the VPS code; the same image must still run on a VPS.

**Acceptance:** the admin UI receives a clear 501 instead of a 500 stack trace; VPS mode still works.

#### 1.7 Security fixes

- **Admin IP guard:** keep Cloudflare in front of Cloud Run. Prefer `cf-connecting-ip`; if it is absent, use the last trusted proxy hop, not the first client-supplied `x-forwarded-for` value.
- **Rate limiter:** for MVP, document that `login-rate-limiter.ts` is per-instance. For production, move counters to PostgreSQL or a shared store.
- **Metrics:** set `METRICS_TOKEN`; Cloud Run always adds proxy headers, so loopback-only access will never work.
- **Direct `run.app` bypass:** decide whether the public run.app URL should answer at all. If not, use Cloudflare-only access or an app-level check.

**Gate:** all P0 checkboxes done; unit/type/lint tests green.

### Phase 2 — Containers and local verification

- Rewrite the root `Dockerfile`:
  - Multi-stage: dependencies → build → runtime.
  - Node 22 slim.
  - `ENV PORT=8080`; the app already reads `process.env.PORT`.
  - Non-root user.
  - Production dependencies only (or a bundled server).
  - No `.env` copied into the image.
- Add `.dockerignore` (exclude `.git`, `node_modules`, frontends, mobile, docs, `.env*`, test artifacts).
- Commit `backend/services/heavy-worker/Dockerfile`; add a worker `.dockerignore`.
- Install Devanagari fonts in the heavy image (`fonts-deva`, `fonts-noto-devanagari`) and verify Hindi PDF rendering.
- Add `HEALTHCHECK` or rely on Cloud Run probes.

**Acceptance:** both images build from a clean checkout; `docker run -p 8080:8080` answers `/health`; heavy worker answers `/health`; a Hindi PDF renders correctly.

### Phase 3 — Deploy heavy worker (Track A: public + secret; Track B: private)

- Push the image to Artifact Registry.
- Deploy with:
  - `--region=<D3>`
  - **Networking:** Track A uses `--ingress=all --allow-unauthenticated` and relies on the existing `X-Internal-Secret` header; Track B uses `--ingress=internal --no-allow-unauthenticated` (or the D1 choice)
  - `--no-cpu-throttling` if using BackgroundTasks
  - `--min-instances=0`, `--max-instances=<cap>`
  - `--memory=1Gi` (WeasyPrint/Pango needs headroom)
  - `--timeout=300` or higher for large reports
  - env: `CORE_API_URL`, `INTERNAL_WORKER_SECRET`, `NODE_ENV=production`, and either `STORAGE_VAULT_PATH=/var/nasven/storage` + GCS mount (Track A) or `R2_*` (Track B)
  - Track A: `--add-volume name=media,type=cloud-storage,bucket=$MEDIA_BUCKET,readonly=false --add-volume-mount volume=media,mount-path=/var/nasven/storage`
- Record the service URL.

**Gate:** from core-api, `/health` on the worker answers. Track A: a public request without `X-Internal-Secret` gets 403. Track B: a direct request from the public internet is refused.

### Phase 4 — Deploy core-api to a staging URL

- Push the image; deploy with `--allow-unauthenticated`, `--min-instances=0`, `--timeout=60`, `--concurrency=<tune>`, env/secrets from Secret Manager.
- Set:
  - `RUNTIME=node-vps`
  - `PLATFORM=cloud-run`
  - `NODE_ENV=production`
  - `PGHOST/PGPORT/PGDATABASE/PGUSER/NASVEN_DB_PASSWORD/PGSSLMODE=require`
  - `DATABASE_POOL_MAX=5` (start low)
  - `PYTHON_WORKER_URL=<heavy worker URL>`
  - `INTERNAL_WORKER_SECRET`
  - **Track A:** `STORAGE_VAULT_PATH=/var/nasven/storage` and the GCS volume mount; do not set `STORAGE_DRIVER`/`R2_*`
  - **Track B:** `STORAGE_DRIVER=r2`, `R2_*`
  - `ALLOWED_ORIGINS`
  - `METRICS_TOKEN`
- Do **not** point production DNS at it yet.

**Gate:** run the test matrix in section 11 against the `*.run.app` URL.

### Phase 5 — Scheduler, observability, and secrets

> **Track A:** skip the Cloud Scheduler job; keep `setInterval` as described in D6 and §5A step 7. Observability and secrets are still required.

- Create the Cloud Scheduler job (Track B).
- Add uptime checks for `/health` (a 503 from a DB outage should alert).
- Configure Cloud Logging alerts on 5xx rate, instance restarts, and job failures.
- Scrape `/metrics` with the bearer token.
- Confirm Secret Manager rotation does not require an image rebuild (Cloud Run picks the latest secret version on a new revision; document the restart step).

### Phase 6 — Domain cutover

1. Confirm DNS TTL is 60s.
2. Remove the `api.nasven.com` custom-domain route from `infrastructure/cloudflare/wrangler.jsonc` and deploy the Worker once without it (or delete the Worker's route).
3. In `asia-southeast1`, create the Cloud Run domain mapping for `api.nasven.com` (`gcloud beta run domain-mappings create`). Domain mappings are preview-only but supported there and cost nothing. If the service later moves to `asia-south1` (Mumbai), use the global external Application Load Balancer + serverless NEG + Google-managed certificate instead, because mappings are not available in Mumbai.
4. Add the DNS records Google prints, and keep Cloudflare DNS **DNS-only** until the Google-managed certificate is active. For the LB path, point `api.nasven.com` at the load balancer's static IP instead.
5. Switch Cloudflare proxy **on**; set SSL mode to Full (strict).
6. Disable `deploy-worker.yml` for the API (or convert it to manual only).
7. Verify from multiple networks: `/health`, login, upload, PDF job, payments webhook, CORS preflight, admin IP guard, `/metrics` with token.
8. Keep the old Worker deployable for 48 hours as rollback.

### Phase 7 — Cleanup and documentation

- Remove or archive the API Worker config (`wrangler.jsonc`) once the rollback window closes. Keep the frontend Worker configs.
- Update README, `rules/18-runtime-portability.md`, `docs/frontend-deploy.md`, and `plan/cloud-run-vps-hybrid-plan.md` to say: Cloud Run is production; VPS is a portable fallback; frontends are Workers.
- Add a `docs/cloud-run.md` runbook (deploy, rollback, secrets, logs, scaling).
- Update `plan/cloud-run-migration-plan.md` status to DONE.

---

## 7. File-by-file change list

> **Track A needs only:** `Dockerfile`, `.dockerignore`, `backend/services/heavy-worker/Dockerfile`, `infrastructure/cloud-run/`, the new workflow, the `wrangler.jsonc` route removal, `deploy-worker.yml` gating, and docs. The storage/adapter/scheduler/feature-gate rows below are Track B.

| File | Change |
|---|---|
| `backend/services/core-api/src/core/adapters/storage/storage.r2-s3.ts` | **New** S3-compatible adapter |
| `backend/services/core-api/src/core/adapters/storage/index.ts` | Choose the adapter from `STORAGE_DRIVER` |
| `backend/services/core-api/src/core/config/env.ts` | Add `PLATFORM`, `STORAGE_DRIVER`, `R2_*`, `SCHEDULER_MODE`, `CRON_SECRET` |
| `backend/services/core-api/src/modules/jobs/jobs.controller.ts` | Dynamic `storage_driver` / `storage_key`; dispatch through the shared helper |
| `backend/services/core-api/src/modules/jobs/jobs.dispatcher.ts` | **New** — retry, await acceptance, mark `FAILED` (shipped) |
| `backend/services/core-api/src/modules/astrology/astrology.reports.controller.ts` | Uses the shared dispatcher (shipped) |
| `backend/services/core-api/src/modules/system/cron.controller.ts` | **New** — protected outbox-tick endpoint (shipped) |
| `backend/services/core-api/src/server.ts` | Do not start the interval scheduler when `SCHEDULER_MODE=external` |
| `backend/services/core-api/src/index.ts` | Mount the protected cron endpoint |
| `backend/services/core-api/src/core/security/ip-guard.ts` | Safer proxy-hop selection |
| `backend/services/core-api/src/modules/hosting/*` | Cloud Run 501 gate |
| `backend/services/core-api/src/modules/system/backup.service.ts` | Cloud Run 501 gate |
| `backend/services/heavy-worker/Dockerfile` | Commit, fonts, healthcheck, non-root |
| `backend/services/heavy-worker/requirements.txt` | Add S3 client |
| `backend/services/heavy-worker/app/config.py` | R2/Core API env |
| `backend/services/heavy-worker/app/tasks/pdf_tasks.py` | Upload PDF, return storage metadata |
| `backend/services/heavy-worker/app/main.py` | Optional synchronous mode for Cloud Tasks |
| `Dockerfile` | Multi-stage, Node 22, 8080, non-root |
| `.dockerignore` | **New** |
| `backend/services/heavy-worker/.dockerignore` | **New** |
| `infrastructure/cloud-run/` | **New** deploy scripts / service definitions |
| `.github/workflows/deploy-cloud-run.yml` | **New** build, push, deploy, smoke test |
| `.github/workflows/deploy-worker.yml` | Disable API deploy after cutover |
| `infrastructure/cloudflare/wrangler.jsonc` | Remove the `api.nasven.com` route after cutover |
| `README.md`, `rules/18-runtime-portability.md`, `docs/cloud-run.md` | Update runtime story |

---

## 8. Environment variables

### core-api (Cloud Run)

| Variable | Secret? | Notes |
|---|---|---|
| `NODE_ENV` | No | `production` |
| `PORT` | No | Cloud Run injects `8080`; do not hardcode 3000 |
| `RUNTIME` | No | `node-vps` |
| `PLATFORM` | No | `cloud-run` |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` | No | Neon host/port/db/user |
| `NASVEN_DB_PASSWORD` | **Yes** | Secret Manager |
| `PGSSLMODE` | No | `require` |
| `DATABASE_POOL_MAX` | No | Start at 5 |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | **Yes** | Secret Manager |
| `MIGRATION_ADMIN_SECRET` | **Yes** | Secret Manager |
| `INTERNAL_WORKER_SECRET` | **Yes** | Must match the worker |
| `PORTAL_ENCRYPTION_KEY` | **Yes** | Secret Manager |
| `PYTHON_WORKER_URL` | No | Worker URL |
| `STORAGE_VAULT_PATH` | No | `/var/nasven/storage` (Track A GCS mount path) |
| `STORAGE_DRIVER` | No | `r2` (Track B only; omit on Track A) |
| `R2_ENDPOINT`, `R2_BUCKET`, `R2_REGION` | No | `auto` for region |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | **Yes** | Secret Manager |
| `ALLOWED_ORIGINS` | No | Corporate domains |
| `METRICS_TOKEN` | **Yes** | Required on Cloud Run |
| `SCHEDULER_MODE` | No | `external` |
| `CRON_SECRET` | **Yes** | If using a dedicated cron secret |
| `RAZORPAY_*`, `SMTP_*`, `LIVEKIT_*` | Mixed | Keys/passwords in Secret Manager |
| `ADMIN_ALLOWED_IPS`, `ADMIN_EMERGENCY_KEY` | Mixed | Keep the emergency key secret |

**Track A:** omit `STORAGE_DRIVER`, `R2_*`, `SCHEDULER_MODE`, and `CRON_SECRET`; mount the bucket and set `STORAGE_VAULT_PATH` instead. Keep `PYTHON_WORKER_URL` and `INTERNAL_WORKER_SECRET`.

### heavy-worker (Cloud Run)

| Variable | Secret? | Notes |
|---|---|---|
| `PORT` | No | Cloud Run injects `8080` |
| `NODE_ENV` | No | `production` |
| `CORE_API_URL` | No | The core-api `*.run.app` URL until cutover, then `https://api.nasven.com` |
| `INTERNAL_WORKER_SECRET` | **Yes** | Same as core |
| `STORAGE_VAULT_PATH` | No | `/var/nasven/storage` (Track A GCS mount path) |
| `R2_ENDPOINT`, `R2_BUCKET`, `R2_REGION` | No | R2 (Track B only) |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | **Yes** | Secret Manager (Track B only) |
| `STORAGE_DRIVER` | No | `r2` (Track B only) |

**Track A:** omit the R2 variables and mount the bucket at `STORAGE_VAULT_PATH` instead.

---

## 9. GCP commands (reference, no secrets inline)

```bash
# Artifact Registry
gcloud artifacts repositories create nasven \
  --repository-format=docker --location=asia-southeast1

# Build and push
gcloud builds submit --tag asia-southeast1-docker.pkg.dev/$PROJECT/nasven/core-api:$(git rev-parse --short HEAD) .

# Deploy core-api
# Historical example only — incompatible with Core startup requirements
gcloud run deploy nasven-core-api \
  --image asia-southeast1-docker.pkg.dev/$PROJECT/nasven/core-api:$TAG \
  --region asia-southeast1 \
  --allow-unauthenticated \
  --execution-environment gen2 \
  --min-instances 0 \
  --max-instances 10 \
  --concurrency 40 \
  --timeout 60 \
  --port 8080 \
  --add-volume name=media,type=cloud-storage,bucket=$MEDIA_BUCKET,readonly=false \
  --add-volume-mount volume=media,mount-path=/var/nasven/storage \
  --set-env-vars RUNTIME=node-vps,PLATFORM=cloud-run,NODE_ENV=production,PGSSLMODE=require,STORAGE_VAULT_PATH=/var/nasven/storage \
  --set-secrets NASVEN_DB_PASSWORD=nasven-db-password:latest,JWT_ACCESS_SECRET=jwt-access:latest

# Deploy heavy worker (Track A: public URL + X-Internal-Secret)
gcloud run deploy nasven-heavy-worker \
  --image asia-southeast1-docker.pkg.dev/$PROJECT/nasven/heavy-worker:$TAG \
  --region asia-southeast1 \
  --ingress all \
  --allow-unauthenticated \
  --no-cpu-throttling \
  --execution-environment gen2 \
  --min-instances 0 \
  --max-instances 5 \
  --memory 1Gi \
  --timeout 300 \
  --port 8080 \
  --add-volume name=media,type=cloud-storage,bucket=$MEDIA_BUCKET,readonly=false \
  --add-volume-mount volume=media,mount-path=/var/nasven/storage \
  --set-env-vars STORAGE_VAULT_PATH=/var/nasven/storage,CORE_API_URL=$CORE_URL

# Wire the worker back into core-api. Use the printed *.run.app URLs until the
# domain cutover; do not point either service at api.nasven.com yet.
gcloud run services update nasven-core-api \
  --region asia-southeast1 \
  --update-env-vars PYTHON_WORKER_URL=$WORKER_URL

# Cloud Scheduler (optional): the core-api also exposes
# POST /api/v1/system/internal/cron/outbox-tick, guarded by X-Internal-Secret.
# The in-process setInterval still works, so this job is only needed when
# min-instances=0 and you want housekeeping to run between requests.

# Custom domain: Cloud Run domain mapping (supported in asia-southeast1).
# This is free and avoids the ~$18/month global load balancer.
gcloud beta run domain-mappings create \
  --service nasven-core-api \
  --domain api.nasven.com \
  --region asia-southeast1

# Add the DNS records printed by the command as DNS-only until the managed
# certificate is ACTIVE, then enable the Cloudflare proxy (Full strict).
```

> The commands above use the Track A GCS mount and Track A networking (public worker + `X-Internal-Secret`). For Track B, remove the `--add-volume*` lines, set `STORAGE_DRIVER=r2` plus `R2_*`, and switch the worker to `--ingress internal --no-allow-unauthenticated`.
>
> **If you move to Mumbai (`asia-south1`)**, domain mappings are not available there. Use the global external Application Load Balancer + serverless NEG + Google-managed certificate instead (see `infrastructure/cloud-run/README.md` §5.2). That path works in every region but adds ~$18/month for the forwarding rule.
>
> Domain mappings are **Preview**; the Singapore default trades a little preview risk for zero LB cost. Move to the LB path if you need the stricter production guarantee.

---

## 10. CI/CD

New workflow `.github/workflows/deploy-cloud-run.yml`:

1. Trigger on `main` for `backend/**`, `Dockerfile`, `infrastructure/cloud-run/**`, `package*.json`.
2. Authenticate with Workload Identity Federation (no long-lived JSON key).
3. Build and push both images with the commit SHA tag.
4. Deploy the heavy worker first; wait for it to become ready.
5. Deploy core-api; wait for the new revision to serve `/health`.
6. Run a smoke test: `/health`, a public endpoint, and (if credentials are available) an authenticated read.
7. On failure, fail the job and keep the previous revision serving.

After cutover:

- `deploy-worker.yml` must not deploy the API Worker automatically. Options: delete it, restrict it to `workflow_dispatch` with a `legacy` confirmation, or repurpose it for frontend-only assets.
- `deploy-vps.yml` can stay as the fallback path, but it must not run on every `main` push unless the VPS is actually in service.

---

## 11. Test and acceptance matrix

| Test | Expected |
|---|---|
| `GET /health` on the run.app URL | 200, DB `healthy`, environment `production` |
| Login / refresh / logout | Works; JWT survives a second instance |
| Upload → public read → delete | File survives a container restart |
| GCS mount after restart (Track A) | Upload and PDF are readable after both services restart |
| Two instances share GCS (Track A) | File written by the worker is readable by core on another instance |
| Private file without JWT | 403 |
| PDF report job | `PENDING → COMPLETED`; file downloadable |
| PDF Hindi text | Devanagari renders, no boxes |
| Email (password reset) | Delivered through ZeptoMail SMTP |
| Razorpay webhook | Signature verifies; idempotency holds |
| CORS preflight from each frontend origin | Allowed |
| Admin IP guard | Allowed via Cloudflare, blocked for a non-allowlisted IP |
| `/metrics` without token | 403 |
| `/metrics` with token | 200 |
| Cloud Scheduler tick (Track B) | 200; outbox row drained |
| `setInterval` outbox drain (Track A) | Outbox stays drained; no duplicate processing with two instances |
| Scale test (2–5 instances) | No duplicate job execution; DB pool stays under Neon limits |
| Cold start | Measure; decide `min-instances` |
| Rollback | Old Worker answers within DNS TTL |

---

## 12. Cutover and rollback runbook

### Cutover

1. Announce the window; confirm the DB backup/snapshot.
2. Deploy the new core-api revision; keep the old Worker untouched.
3. Lower DNS TTL to 60s at least 24h earlier.
4. Run the test matrix against `*.run.app`.
5. Remove the Worker custom-domain route.
6. Point the DNS record at the load balancer's static IP and wait for the Google-managed certificate to become active.
7. Re-enable Cloudflare proxy (Full strict).
8. Monitor 5xx, latency, DB connections, and job failures for 60 minutes.
9. Keep the Worker script and old revision for 48 hours.

### Rollback

1. Re-add the `api.nasven.com` route to the Worker config and deploy it (the script still exists).
2. Point DNS back to the Worker.
3. Confirm `/health` shows `"mode":"hyperdrive"`.
4. Investigate; do not delete the Cloud Run revision.

Rollback must be possible without a code change. If it is not, the migration is not ready.

---

## 13. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| GCS FUSE semantics (Track A) | Append/rename or concurrent write corrupts data | App uses unique filenames and writes once; do not add append/rename logic; verify before cutover |
| Rollback misses new files (Track A) | Files created on Cloud Run are absent in R2 | Run reverse `rclone sync` during the rollback window |
| R2 S3 adapter misconfigured (Track B) | Media 404s / upload failures | Test upload/read/delete before cutover; keep the Worker route for rollback |
| Heavy worker background task killed | Stuck PDF jobs | Cloud Tasks or `--no-cpu-throttling`; job status visible in DB |
| Neon connection exhaustion | API 500s under scale | Pooled connection, `DATABASE_POOL_MAX=5`, concurrency cap |
| Load balancer / certificate delay | API downtime while the certificate is issued | Cut over in a low-traffic window; certificate usually issues in minutes, up to 24h |
| Cloudflare proxy + Google cert conflict | TLS errors | DNS-only during issuance; then Full (strict) |
| Cold start | Slow first login | Measure; `min-instances=1` if needed; bundle the server |
| VPS-only endpoint called | 500s in admin UI | Feature gate with 501 and a clear message |
| Direct run.app bypass | Admin IP guard bypass | Cloudflare-only access or app-level check |
| `x-forwarded-for` spoofing | IP allowlist bypass | Use `cf-connecting-ip` behind Cloudflare; fix hop selection |
| In-memory rate limit | Weaker brute-force protection | DB/shared limiter or Cloud Armor |
| Workflow deploys the old Worker | Domain conflict | Disable `deploy-worker.yml` for the API after cutover |
| Cost surprise from always-on CPU | Higher bill | Start with `min-instances=0`; use Cloud Tasks instead of always-on CPU |

---

## 14. Cost notes (order of magnitude)

- **core-api:** Cloud Run request-based; `min-instances=0` keeps the idle cost near zero. The free tier covers a small production workload; set a budget alert.
- **heavy-worker:** `--no-cpu-throttling` bills CPU while the instance is alive. Keep `max-instances` low and prefer Cloud Tasks if usage grows.
- **Cloud Scheduler:** 3 jobs are free; the tick job is one.
- **Artifact Registry:** small storage cost; delete old images with a cleanup policy.
- **Neon:** depends on the plan; watch connection count and compute hours.
- **GCS (Track A):** storage + operations; media lives in GCS after migration. Reads/writes stay inside the same region, so no cross-region egress.
- **R2 (Track B):** storage + operations; no egress fees, which is why it is the follow-up option.

Set a GCP budget alert before Phase 4.

---

## 15. Definition of done

- [ ] `api.nasven.com` is served by Cloud Run and `/health` shows a Node `postgresql-pool` mode (not `hyperdrive`).
- [ ] Media uploads, reads, and deletions work across restarts and multiple instances.
- [ ] Track A: no TypeScript/Python application file changed; only infra, config, data copy, and docs.
- [ ] Hindi PDF generation works end to end.
- [ ] Scheduler: Cloud Scheduler drains the outbox, or (Track A) `setInterval` is demonstrably duplicate-safe and idle gaps are accepted.
- [ ] (Track B) VPS-only endpoints return a clean 501; Track A records them as known limitations.
- [ ] Admin IP guard and `/metrics` behave correctly behind Cloudflare.
- [ ] CI deploys with WIF and runs a smoke test; rollback is one workflow/route change.
- [ ] Docs and Rule 18 describe Cloud Run as production, VPS as fallback, Workers as frontend.
- [ ] The old API Worker is disabled or explicitly marked legacy.

---

## 16. Suggested branch/PR sequence

1. `docs/cloud-run-migration-plan` — this document.
2. `feat/cloud-run-zero-code` — Track A: GCS bucket + mounts, heavy Dockerfile fonts, deploy workflow; no application code.
3. `chore/cloud-run-cutover` — load balancer + certificate, Worker route removal, docs.
4. `feat/cloud-run-storage` — Track B: storage adapter + heavy worker upload + callback.
5. `feat/cloud-run-runtime` — Track B: scheduler endpoint, dispatch await/queue, feature gates, IP guard.
6. `feat/cloud-run-containers` — Track B polish: multi-stage `.dockerignore`, image size.
7. `feat/cloud-run-deploy` — Track B polish: GCP scripts + workflow hardening.

Each PR must keep `npm run build:node`, `npm run build:worker`, `npm run ci:check-runtime-purity`, and the existing tests green.

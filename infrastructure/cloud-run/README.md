# Cloud Run — Track A (historical experiment)

**Superseded 2027-01-02 by [infrastructure/gcp/README.md](../gcp/README.md)** (the Core API Cloud Run runbook, with Workload Identity Federation and Secret Manager) and the [Service Map](../SERVICE-MAP.md). The Track A scripts in this directory (`deploy-track-a.sh`, `bootstrap-github-actions.sh`, `cutover-domain.sh`) are **not** the production bootstrap and must not be run as current instructions; the reviewed path is `deploy-core-cloud-run.yml`. This file is the only place where these old commands remain, as history.

**Status: DEPRECATED as a production deployment runbook.** This is retained engineering history, not an active production route. ~~The current contract is the VPS Docker backend, external Neon PostgreSQL and Cloudflare Worker frontends~~ (superseded wording: production traffic is on the VPS until Director-approved cutover, Rule 05 §2.2; see [Rule 00](../../rules/00-SAMVIDHAN.md), [Rule 05](../../rules/05-deployment.md), [deployment portability](../DEPLOYMENT-PORTABILITY.md)).

For the proposed VPS credential delivery model, use the [Secret Manager migration plan](../SECRET-MANAGER-MIGRATION.md). The historical role grants and secret commands below are outside that plan.

The commands, region, costs, bucket and cutover assumptions below describe the earlier experiment. Do not execute them as current deployment instructions. Any future isolated staging experiment needs a fresh scoped assessment and explicit approval; do not move production data or traffic by following this historical runbook.

Track A works because both runtimes already read the same storage path:

| Component | Code | Storage behaviour |
|---|---|---|
| `core-api` | `storage.node.ts` | reads/writes `STORAGE_VAULT_PATH` |
| `heavy-worker` | `pdf_tasks.py` | writes under `STORAGE_VAULT_PATH` |

Cloud Run can mount a GCS bucket read-write at that exact path. The only work
outside the repo is a one-time R2 → GCS copy, plus the usual GCP setup.

> Historical Track B referred to a future native R2 adapter. The Node R2 adapter is now implemented and optional; that is not evidence that it is configured in production.

> The old interim-host assumption is superseded. There is no active production Cloud Run or backend Worker deployment workflow; no production cutover is prescribed here.

> **Region default: Singapore (`asia-southeast1`).** It supports Cloud Run
> domain mappings (free custom domain); if your Neon project is in Singapore,
> this also keeps DB round-trips short.
> Trade-off: Tier 2 pricing and a little more RTT for India-only users than
> Mumbai. Mumbai (`asia-south1`) is Tier 1 and closer to Indian users, but has
> no domain mappings, so it needs the ~$18/month load balancer (§5.2). Change
> `REGION` in one place to switch; keep the GCS bucket in the same region.

---

## 1. What gets deployed

- `nasven-core-api` — root `Dockerfile`, Hono on Node 20, public.
- `nasven-heavy-worker` — `backend/services/heavy-worker/Dockerfile`, FastAPI on
  Python 3.11, public URL protected by the existing `X-Internal-Secret` header
  (Track A networking; harden to VPC later).
- Both services mount the same bucket at `/var/nasven/storage` with
  `STORAGE_VAULT_PATH=/var/nasven/storage`.

The heavy worker image installs Devanagari fonts (`fonts-deva`,
`fonts-lohit-deva`, `fonts-gargi`, `fonts-noto-core`) and the Pango/HarfBuzz
libraries. Hindi horoscope PDFs need these; the VPS installs them through
`infrastructure/scripts/system/0009_install_devanagari_fonts_and_pango.sh`.

---

## 2. One-time GCP setup

```bash
export PROJECT="your-gcp-project"
export REGION="asia-southeast1"   # Singapore; Cloud Run domain mapping supported
export MEDIA_BUCKET="nasven-media-prod-${PROJECT}"

gcloud config set project "$PROJECT"

gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  storage.googleapis.com

gcloud artifacts repositories create nasven \
  --repository-format=docker \
  --location="$REGION" \
  --description="NASVEN backend images"

# Cloud Build must be able to push the images.
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
gcloud projects add-iam-policy-binding "$PROJECT" \
  --member="serviceAccount:${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com" \
  --role="roles/artifactregistry.writer"
```

### 2.1 Secret Manager

Create each secret once. Use the same values as the current production `.env`.

```bash
create_secret() {
  local name="$1"
  printf '%s' "$2" | gcloud secrets create "$name" --data-file=-
}

create_secret nasven-db-password      "$NASVEN_DB_PASSWORD"
create_secret jwt-access              "$JWT_ACCESS_SECRET"
create_secret jwt-refresh             "$JWT_REFRESH_SECRET"
create_secret internal-worker         "$INTERNAL_WORKER_SECRET"
create_secret migration-admin         "$MIGRATION_ADMIN_SECRET"
create_secret portal-encryption       "$PORTAL_ENCRYPTION_KEY"

# Optional integration secrets (skip if unused)
create_secret livekit-api-key         "$LIVEKIT_API_KEY"
create_secret livekit-api-secret      "$LIVEKIT_API_SECRET"
create_secret smtp-user               "$SMTP_USER"
create_secret smtp-pass               "$SMTP_PASS"
create_secret razorpay-key-id         "$RAZORPAY_KEY_ID"
create_secret razorpay-key-secret     "$RAZORPAY_KEY_SECRET"
create_secret razorpay-webhook-secret "$RAZORPAY_WEBHOOK_SECRET"
create_secret metrics-token           "$METRICS_TOKEN"
```

Secret rotation: create a new secret version. Cloud Run picks `:latest` on the
next revision, so deploy again (or update the service) after rotation.

### 2.2 R2 → GCS copy

Configure rclone once. You need two remotes: `r2` (source) and `gcs`
(destination).

```bash
rclone config
# Remote 1 — R2
#   name: r2
#   storage: s3
#   provider: Cloudflare
#   access_key_id / secret_access_key: R2 credentials
#   endpoint: https://<account-id>.r2.cloudflarestorage.com
#   region: auto
#
# Remote 2 — GCS
#   name: gcs
#   storage: google cloud storage
#   service_account_file: /path/to/service-account.json
#   (or run: gcloud auth application-default login)
```

Copy the bucket, preserving keys (`public/...`, `private/...`):

```bash
rclone sync r2:nasven-media "gcs:${MEDIA_BUCKET}" --checksum --progress
```

Run it once now and once again immediately before the domain cutover.

---

## 3. Deploy

```bash
export PROJECT="your-gcp-project"
export MEDIA_BUCKET="nasven-media-prod-${PROJECT}"
export PGHOST="your-neon-host"
export PGDATABASE="neondb"
export PGUSER="neondb_owner"
# optional
# Leave CORE_API_URL unset until cutover: the script defaults it to the deployed
# core-api *.run.app URL so worker callbacks reach the new service, not the old
# Worker.
# export CORE_API_URL="https://api.nasven.com"   # only after the domain cutover
export ALLOWED_ORIGINS="https://navasanganakah.com,https://api.nasven.com"

./infrastructure/cloud-run/deploy-track-a.sh
```

The script:

1. Creates the bucket if needed and grants `roles/storage.objectUser`.
2. Builds and pushes both images to Artifact Registry.
3. Deploys `core-api` with the GCS mount.
4. Deploys `heavy-worker` with `--no-cpu-throttling`, `1Gi`, 300s timeout.
5. Updates `core-api` with the worker URL (`PYTHON_WORKER_URL`).

The script grants the runtime service account access to the bucket and to each
Secret Manager secret it uses. It does **not** change DNS or the Cloudflare
Worker. Both services stay on `*.run.app` until the checks below pass.

### 3.1 Optional: Cloud Scheduler (scale-to-zero housekeeping)

The core-api keeps its in-process outbox sweep for the VPS, but a Cloud Run
instance that scales to zero has no process to run it. Two internal routes
(`POST /api/v1/system/internal/cron/outbox-tick` and
`POST /api/v1/jobs/internal/reconcile`) expose the sweeps to an external clock.

On Cloud Run they accept only a Google OIDC token minted for a dedicated
scheduler service account (`SCHEDULER_AUTH=oidc`, exact audience and account
email). `INTERNAL_WORKER_SECRET` is never accepted on them, and no secret is put
in a job definition or on a command line. Do not create the jobs by hand. Use
the scoped bootstrap, which creates the jobs paused:

```bash
bash infrastructure/gcp/bootstrap.sh --component scheduler --env production   # plan, changes nothing
```

The full procedure (apply, Core variables, activation, rollback) is in
[`infrastructure/gcp/scheduler-runbook.md`](../gcp/scheduler-runbook.md).

If you keep `min-instances=1`, the timer already runs and the jobs are
optional. Running both at once doubles the load, so do not enable the jobs
while a VPS Core runs the timer against the same database. `EventBus.claimBatch`
uses `FOR UPDATE SKIP LOCKED`, so two sweeps never process the same event.

### 3.2 Push-to-deploy with GitHub Actions

`.github/workflows/deploy-cloud-run.yml` runs `deploy-track-a.sh` on every push
to `main` that touches the backend, and can also be started manually. It
authenticates with **Workload Identity Federation** (GitHub OIDC), so there is
no service-account JSON in GitHub.

**One-time setup** (run as a project owner, e.g. in Cloud Shell):

```bash
export PROJECT="your-gcp-project"
export GITHUB_REPO="NavaSanganakah-Multiventures/nasven-system"
export MEDIA_BUCKET="nasven-media-prod-${PROJECT}"

./infrastructure/cloud-run/bootstrap-github-actions.sh
```

The script creates the Artifact Registry repo, the runtime/deployer service
accounts, the media bucket, the Cloud Build staging bucket, and the WIF
pool/provider. It prints the exact GitHub settings at the end.

It does **not** create application secrets — run `§2.1` first.

**GitHub repository variables** (Settings → Secrets and variables → Actions →
Variables):

| Variable | Example |
|---|---|
| `GCP_PROJECT_ID` | `nasven-prod-123456` |
| `GCP_REGION` | `asia-southeast1` |
| `CLOUD_RUN_DEPLOY_ENABLED` | `true` — set **after** the first manual run passes |
| `GCS_MEDIA_BUCKET` | `nasven-media-prod-nasven-prod-123456` |
| `GCP_RUNTIME_SERVICE_ACCOUNT` | `nasven-runtime@PROJECT.iam.gserviceaccount.com` |
| `PGHOST` | Neon/Cloud SQL host |
| `PGDATABASE` | `neondb` |
| `PGUSER` | `neondb_owner` |

**GitHub repository secrets:**

| Secret | Value printed by the bootstrap script |
|---|---|
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | `projects/.../providers/github-main` |
| `GCP_DEPLOY_SERVICE_ACCOUNT` | `nasven-gh-deployer@PROJECT.iam.gserviceaccount.com` |

The workflow sets `BOOTSTRAP=0`: the deployer may build and deploy, but it
cannot create buckets or grant IAM. Those stay owner-only, which is why the
first bootstrap is a manual step.

After the first green run, every backend merge deploys both services and the
workflow fails loudly if `core-api` does not answer `/health`. To roll back,
send traffic to the previous revision (Cloud Run keeps it):

```bash
gcloud run revisions list --service nasven-core-api --region "$REGION"
gcloud run services update-traffic nasven-core-api \
  --region "$REGION" --to-revisions "<previous-revision>=100"
```

Or revert the commit on `main`; the workflow redeploys the reverted code.

---

## 4. Verification before cutover

Run against the printed `*.run.app` URLs.

- [ ] `curl "$CORE_URL/health"` returns `UP` with the PostgreSQL mode.
- [ ] Upload a file, restart the core-api revision, download it again.
- [ ] Generate an astrology PDF, restart both services, download it again.
- [ ] Hindi text in the PDF renders correctly (not boxes).
- [ ] Run two core-api instances; a job is processed once and uploads are
      visible from both.
- [ ] `media_files.storage_key` values match objects in the bucket:
      `gcloud storage ls "gs://${MEDIA_BUCKET}/public"`.
- [ ] A worker request without `X-Internal-Secret` returns 403.
- [ ] `POST /api/v1/system/internal/cron/outbox-tick` without a credential
      returns 401 (503 while `SCHEDULER_AUTH` is not set), and with a valid
      scheduler OIDC token returns `{ "success": true }`.

Known Track A limitations (not blockers):

- `media_files.storage_driver` stays `vps_local_disk` (cosmetic label).
- GCS FUSE is not fully POSIX; the app only writes unique new files, so it is
  safe. Never add append/rename logic to shared files.
- `setInterval` housekeeping is safe across instances because `claimBatch`
  uses `FOR UPDATE SKIP LOCKED`; scale-to-zero only delays housekeeping.
- Job dispatch retries (3 attempts) and waits for the worker to accept the job
  before answering. If the worker stays unreachable the job is marked `FAILED`
  and the client gets a 503, so a Cloud Run cold start costs a few seconds
  instead of a lost job.

---

## 5. Domain cutover

Do this only after Section 4 passes.

The default `REGION` is `asia-southeast1` (Singapore), which supports the free
Cloud Run domain mapping. `asia-south1` (Mumbai) does **not** support domain
mappings; use the load balancer in §5.2 if you deploy there.

> If the final target is your own VPS, skip the Cloud Run domain mapping and
> point `api.nasven.com` at the VPS/Caddy instead. The application code is
> identical; only DNS and the storage backend differ (see
> `infrastructure/DEPLOYMENT-PORTABILITY.md`).

Before either option:

1. Lower the `api.nasven.com` DNS TTL to 60 seconds and wait for the old TTL.
2. Remove the Worker custom domain so Cloudflare releases `api.nasven.com`:
   - Delete `routes` from `infrastructure/cloudflare/wrangler.jsonc`, **or**
   - Detach the custom domain in the Cloudflare dashboard, then deploy/verify.
3. Verify domain ownership once per project (required by domain mappings):

   ```bash
   gcloud domains list-user-verified
   gcloud domains verify nasven.com   # opens Search Console; only if not listed
   ```

### 5.1 Cloud Run domain mapping (default: Singapore)

Shortcut: `./infrastructure/cloud-run/cutover-domain.sh` verifies domain
ownership, creates the mapping, and prints the DNS records. It does not touch
DNS or the Cloudflare Worker.

```bash
gcloud beta run domain-mappings create \
  --service nasven-core-api \
  --domain api.nasven.com \
  --region "$REGION"
```

Add the DNS records printed by the command (also visible in the console under
Cloud Run → Domain mappings → DNS records) as **DNS-only** (grey cloud) until
the managed certificate is active. Check progress:

```bash
gcloud beta run domain-mappings describe \
  --domain api.nasven.com --region "$REGION"
```

HTTPS may show a certificate warning until Google finishes issuing the
certificate (usually minutes, up to 24 hours). Do this in a low-traffic
window. Once the mapping is ready, switch the DNS record back to **proxied**
(orange cloud) with SSL mode **Full (strict)** so `cf-connecting-ip` remains
available for the admin IP guard.

> Domain mappings are **Preview**. They are free and supported in
> `asia-southeast1`, but if you need the stricter production guarantee (or you
> move to Mumbai), use the load balancer in §5.2.

### 5.2 Global external Application Load Balancer (Mumbai or hardening)

Use this when `REGION=asia-south1`, or when you do not want to rely on the
preview domain-mapping feature.

1. Reserve a global IP and create the serverless NEG / backend:

   ```bash
   gcloud compute addresses create nasven-api-ip --global
   API_IP="$(gcloud compute addresses describe nasven-api-ip --global --format='value(address)')"

   gcloud compute network-endpoint-groups create nasven-core-api-neg \
     --region="$REGION" \
     --network-endpoint-type=serverless \
     --cloud-run-service=nasven-core-api

   gcloud compute backend-services create nasven-core-api-backend --global
   gcloud compute backend-services add-backend nasven-core-api-backend \
     --global \
     --network-endpoint-group=nasven-core-api-neg \
     --network-endpoint-group-region="$REGION"
   ```

2. Create the URL map, certificate, proxy and forwarding rule:

   ```bash
   gcloud compute url-maps create nasven-api-urlmap \
     --default-service=nasven-core-api-backend

   gcloud compute ssl-certificates create nasven-api-cert \
     --domains=api.nasven.com --global

   gcloud compute target-https-proxies create nasven-api-https-proxy \
     --url-map=nasven-api-urlmap \
     --ssl-certificates=nasven-api-cert

   gcloud compute forwarding-rules create nasven-api-https \
     --global \
     --target-https-proxy=nasven-api-https-proxy \
     --address=nasven-api-ip \
     --ports=443
   ```

3. Add an `A` record `api` → `${API_IP}` as **DNS-only** (grey cloud) until the
   managed certificate is `ACTIVE`:

   ```bash
   gcloud compute ssl-certificates describe nasven-api-cert \
     --global --format='value(managed.status)'
   ```

4. Switch the record back to **proxied** (orange cloud) with SSL mode
   **Full (strict)**.

### 5.3 After cutover (both options)

1. Disable the API Worker deploy so a later backend change does not take the
   domain back:
   - Remove/limit the `push` trigger in `.github/workflows/deploy-worker.yml`,
     or set the workflow to `workflow_dispatch` only.
2. Confirm `curl https://api.nasven.com/health` reports the Cloud Run service,
   not the Worker/Hyperdrive.
3. Check the admin IP guard. `ip-guard.ts` prioritises `cf-connecting-ip`; while
   DNS is still grey-cloud there is no Cloudflare header, so keep that window
   short the first time you cut over.

---

## 6. Rollback (48-hour window)

1. Re-attach the Worker custom domain / restore the `routes` entry and deploy
   the Worker.
2. Reverse-mirror new files from GCS back to R2:

   ```bash
   rclone sync "gcs:${MEDIA_BUCKET}" r2:nasven-media --checksum
   ```

3. Point `api.nasven.com` back to the Worker.

Files created on Cloud Run after cutover exist only in GCS until the reverse
sync runs, so do the sync before switching back.

---

## 7. Cost and scaling defaults

- `core-api`: `min-instances=0`, `max-instances=10`, concurrency 40, 60s timeout.
- `heavy-worker`: `min-instances=0`, `max-instances=5`, 1Gi, 300s timeout,
  CPU always allocated (`--no-cpu-throttling`) because FastAPI uses
  `BackgroundTasks`. **Before domain cutover, set `--min-instances=1`** (or
  update the service) so scale-to-zero cannot interrupt a PDF job.
- GCS: storage + operations; keep the bucket in the same region as Cloud Run.

Tune after observing real traffic. Raise `core-api` memory to `512Mi+` if GCS
FUSE or PDF proxying needs headroom.

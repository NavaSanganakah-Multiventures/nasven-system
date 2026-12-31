# NASVEN Hybrid Deployment Plan (Cloudflare Workers + Google Cloud Run)

> Historical proposal. For current planning see [Stateless compute and resumable workflows](stateless-compute.md). Production remains on VPS.

> **Git Sync Status:** Verified `main` is 100% in sync with `origin/main` (`NavaSanganakah-Multiventures/nasven-system.git`) — `0` commits ahead, `0` commits behind.

## 1. Architecture Overview (VPS-Portable, Zero-VPS Today)

- **Frontend:** Cloudflare Workers (`infrastructure/cloudflare/`)
- **Backend Public Gateway:** Google Cloud Run — `nasven-core-api` (Node.js — root `Dockerfile` currently uses `node:20-slim`, Hono.js, Region: `asia-southeast1` Singapore, Request-based billing, `min-instances = 0`)
- **Backend Heavy Worker:** Google Cloud Run — `nasven-heavy-worker` (Python 3.11 + FastAPI, Region: `asia-southeast1` Singapore, **Private/Internal** — no direct public access)
- **Service-to-Service Link:** `core-api` already reads `PYTHON_WORKER_URL` from `backend/services/core-api/src/core/config/env.ts`. Setting `PYTHON_WORKER_URL` to the `heavy-worker` Cloud Run URL routes all heavy jobs through `core-api` with zero code changes.
- **Database:** Managed PostgreSQL (standard PostgreSQL protocol, portable to local VPS `127.0.0.1:5432` later).
- **Storage (`STORAGE_DRIVER` Switch — R2 on Cloud Run, Local Disk on VPS):**
  - Currently `core-api` chooses the storage driver solely via `RUNTIME` (`backend/services/core-api/src/core/adapters/storage/index.ts`), and `docker-compose.yml` uses local disk.
  - **One-time adapter update (planned in implementation PR):** Introduce an env-driven `STORAGE_DRIVER` (`r2` | `local`) in `core-api` (S3-compatible R2 adapter alongside `NodeStorageAdapter`) and R2 upload support in `heavy-worker`. Keep `storage_key` format identical everywhere: `public/<orgId>/<timestamp>_<name>` and `private/<orgId>/<timestamp>_<name>`.
  - **On Google Cloud Run (`STORAGE_DRIVER=r2`):** `core-api` and `heavy-worker` read/write directly to the existing Cloudflare R2 bucket (`nasven-media`) via S3-compatible API — **no GCS bucket or data copy needed**, zero egress fees.
  - **On Future VPS Migration (`STORAGE_DRIVER=local`):** Sync R2 to local disk once (`rclone sync r2:nasven-media /var/nasven/storage --checksum`) and switch `.env` to `STORAGE_DRIVER=local` — **zero further application code changes** required to use VPS local disk storage.

---

## 2. Step-by-Step Execution Plan

1. **Create Feature Branch:**
   - Per `rules/01-branching-and-git.md`, create a branch from `main` (e.g., `feat/cloud-run-deployment`).
2. **Prepare & Verify Dockerfiles + Storage Adapter:**
   - Root `Dockerfile` already serves `core-api` (defaults `PORT=3000` locally, overridden at runtime by Cloud Run's injected `PORT=8080` via `env.PORT`).
   - Add a dedicated `backend/services/heavy-worker/Dockerfile` (with Devanagari fonts for Hindi PDFs and `${PORT:-8000}` support) in the implementation PR.
   - Add the one-time `STORAGE_DRIVER` (`r2` | `local`) adapter switch in `core-api` and R2 support in `heavy-worker`.
3. **Deploy `nasven-heavy-worker` (Private):**
   - Deploy Python FastAPI service to Cloud Run (`asia-southeast1`) with internal/authenticated ingress.
   - Note its internal Cloud Run URL.
4. **Deploy `nasven-core-api` (Public):**
   - Deploy Node.js Hono.js service to Cloud Run (`asia-southeast1`) with `--allow-unauthenticated`, `min-instances=0`, and request-based billing.
   - Set `PYTHON_WORKER_URL` to the `heavy-worker` URL and configure PostgreSQL connection env vars.
5. **Custom Domain Mapping (Cutover from Worker):**
   - Remove the existing `api.nasven.com` custom domain/route from `infrastructure/cloudflare/wrangler.jsonc` (Cloudflare Worker) first so there is no routing conflict.
   - Map `api.nasven.com` to `nasven-core-api` in Cloud Run and update the CNAME record in Cloudflare DNS.
6. **Connect Cloudflare Workers Frontend:**
   - Point frontend API base URL to `https://api.nasven.com`.
   - *(Optional)* Add a 5-minute `/health` cron ping (~8,640 req/month = 0.4% of the 2M free tier) to minimize cold starts at ₹0 cost.
7. **Future VPS Migration:**
   - Sync R2 media once to `/var/nasven/storage` (`rclone sync r2:nasven-media /var/nasven/storage --checksum`), set `STORAGE_DRIVER=local`, and run the exact same Docker images via `docker compose up` with local PostgreSQL (`127.0.0.1:5432`) — zero application code rewrite needed.

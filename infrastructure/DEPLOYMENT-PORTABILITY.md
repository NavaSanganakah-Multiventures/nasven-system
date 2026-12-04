# Deployment Portability — VPS first, Cloud Run now, no code fork

NASVEN's backend is **one Node codebase**. The same `server.ts` process runs on
the canonical VPS and on Google Cloud Run; only environment variables and the
storage/DB endpoints differ. Moving between them is a **configuration change**,
never a code change.

| Host | Status | Runtime | Entry point |
|---|---|---|---|
| Own Linux VPS | **Canonical target** | `node-vps` (PM2 + Caddy) | `backend/services/core-api/src/server.ts` |
| Google Cloud Run | **Interim host** | `node-vps` (container) | the same `server.ts` |
| Cloudflare Workers | **Retired** (dormant code) | `workers` | `worker.ts` — not deployed |

Frontends may stay on Cloudflare Workers/Pages; only the **backend** Worker is
retired. See `infrastructure/cloudflare/wrangler.jsonc` and
`.github/workflows/deploy-worker.yml` (manual-only, legacy).

---

## 1. The contract both hosts share

| Setting | VPS | Cloud Run | Read by |
|---|---|---|---|
| `NODE_ENV` | `production` | `production` | `core/config/env.ts` |
| `RUNTIME` | `node-vps` (default) | `node-vps` | `core/config/env.ts` |
| `PLATFORM` | `vps` (default) | `cloud-run` | diagnostics / host-only gates |
| `PORT` | `3000` | `8080` | `core/config/env.ts` |
| `PGHOST` / `PGPORT` / `PGDATABASE` / `PGUSER` | local PG or Neon | Neon | db adapter |
| `PGSSLMODE` | optional | `require` | PostgreSQL client |
| `NASVEN_DB_PASSWORD` | `.env` | Secret Manager | `core/config/env.ts` |
| `STORAGE_VAULT_PATH` | `/var/nasven/storage` | `/var/nasven/storage` (GCS mount) | storage adapter |
| `PYTHON_WORKER_URL` | `http://127.0.0.1:8000` | Cloud Run worker URL | jobs dispatcher |
| `INTERNAL_WORKER_SECRET` | `.env` | Secret Manager | jobs / scheduler |
| `JWT_*`, `RAZORPAY_*`, `SMTP_*`, `LIVEKIT_*` | `.env` | Secret Manager | `core/config/env.ts` |
| `ALLOWED_ORIGINS` | `.env` | env file | CORS middleware |

The storage adapter always writes under `STORAGE_VAULT_PATH`; on the VPS that is
a real disk, on Cloud Run it is a Cloud Storage FUSE mount. Business code does
not know the difference.

`/health` reports the active host:

```json
{ "status": "UP", "platform": "cloud-run", "environment": "production" }
```

---

## 2. Moving Cloud Run → VPS (the planned direction)

1. **Stop writes** (short window) or accept a final sync.
2. **Copy media** to the VPS vault:
   ```bash
   rclone sync gcs:nasven-media /var/nasven/storage --checksum --progress
   ```
   (or restore the VPS backup).
3. **Set the same env names** in `/home/ubuntu/nasven-backend/.env`; use the
   local PostgreSQL host or the same Neon host. `PLATFORM` can stay unset.
4. **Deploy / restart**:
   ```bash
   bash infrastructure/scripts/setup-vps.sh
   pm2 restart nasven-core-api || pm2 start \
     "npx tsx backend/services/core-api/src/server.ts" --name nasven-core-api
   ```
5. **Point DNS** at the VPS and let Caddy issue/renew
   `infrastructure/caddy/Caddyfile` (`api.nasven.com`).
6. **No code change, no rebuild of application logic** — only env + DNS.

## 3. Moving VPS → Cloud Run (current interim path)

1. Run `infrastructure/cloud-run/deploy-track-a.sh` (it deploys the same code),
   or let `.github/workflows/deploy-cloud-run.yml` do it on every backend push
   (one-time setup: `bootstrap-github-actions.sh`; see the Cloud Run README §3.2).
2. Copy media from the VPS vault to GCS with `rclone`.
3. Test the `*.run.app` URLs; then optionally create the domain mapping.
4. Keep the VPS `pm2` service stopped or on standby for rollback.

---

## 4. What is deliberately VPS-only

These are not part of the portable Node process and must not be called on
Cloud Run:

- Caddy hosting panel / certificate writer (`modules/hosting/*`)
- LiveKit / coturn media services
- `pg_dump` backup scripts and `infrastructure/scripts/*` that touch the host
- anything under `/var/nasven` outside `STORAGE_VAULT_PATH`

They stay on the VPS; Cloud Run only runs the API and the heavy worker.

---

## 5. Retiring the backend Worker

Already done in the repo:

- `deploy-worker.yml` is `workflow_dispatch` only (no `push` trigger).
- `wrangler.jsonc` no longer claims `api.nasven.com` and has no cron trigger.

Remaining manual cutover step (needs Cloudflare dashboard access):

1. Confirm `api.nasven.com` answers from Cloud Run/VPS.
2. Remove the Worker custom domain in Cloudflare if it still exists.
3. Delete `deploy-worker.yml` (and `secrets-sync.yml` if no Worker remains).

The Workers adapter code stays dormant for now. Deleting it is a separate
refactor with no deployment benefit; the CI dry-run keeps it buildable.

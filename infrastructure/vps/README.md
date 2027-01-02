# NASVEN VPS Bootstrap — AWS Lightsail 2 GB

This is the runbook for provisioning the interim production VPS on an
**AWS Lightsail 2 GB** instance (`Small-2GB`, 2 vCPU / 2 GB RAM / 60 GB SSD).
The runtime is Docker Compose: Hono `server.ts`, the Python FastAPI heavy
worker, Caddy and `cloudflared` run as containers. PostgreSQL is managed
(Neon) and reached through `DATABASE_URL`. The one-time host bootstrap still
provisions the machine (swap, Caddy config, origin certificates, storage
vault); Docker then takes over the application processes.

The repository target is a checkout at `/home/ubuntu/nasven-backend`; every
command below assumes that path.

---

## 0. What the bootstrap installs

| Component | Runtime | Port |
|---|---|---|
| Hono core API (`server.ts`) | Docker `nasven/core-api` | 127.0.0.1:3000 |
| Managed PostgreSQL (Neon) | external via `DATABASE_URL` | TLS |
| Python heavy worker (FastAPI + WeasyPrint) | Docker `nasven/heavy-worker` | 127.0.0.1:8000 |
| Caddy reverse proxy | Docker (host network) | 80 / 443 |
| Cloudflare Tunnel (`cloudflared`) | Docker (host network) | outbound only |
| Legacy local PostgreSQL | systemd (disabled after cutover) | 127.0.0.1:5432 |
| LiveKit, staging DB, replication tools | system scripts 0001–0009 | internal |
| Swap guard (2 GB) | system script 0010 | — |
| Heavy-worker venv + PM2 registration | system script 0011 | — |

`setup-vps.sh` is a **one-time** bootstrap: it writes
`/etc/nasven_installed.lock` and records itself in
`system_script_executions`. Re-running it exits immediately. Later changes are
applied with `infrastructure/scripts/auto-deploy.sh` (which runs
`migrate-db.sh` + `run-scripts.sh`).

---

## 1. Recreate the Lightsail instance

1. Lightsail console → **Create instance**.
2. Region: the region that already holds your data (`ap-south-1` Mumbai or
   `ap-southeast-1` Singapore — keep it stable).
3. Blueprint: **Ubuntu 24.04 LTS**.
4. Plan: **Small-2GB ($12/month, 2 vCPU, 2 GB RAM, 60 GB SSD)**.
5. Attach the SSH key you already use, create, and wait for **Running**.
6. Allocate a **static IP** and attach it (otherwise the public IP changes on
   reboot).

Keep the instance at one bundle. The Lightsail free / credit allowance is per
account and per bundle; a second bundle is billed separately.

---

## 2. First SSH and repository checkout

```bash
ssh ubuntu@<STATIC_IP>

sudo apt-get update -y
sudo apt-get install -y git
git clone https://github.com/NavaSanganakah-Multiventures/nasven-system.git \
  /home/ubuntu/nasven-backend
cd /home/ubuntu/nasven-backend
```

If the repository already exists:

```bash
cd /home/ubuntu/nasven-backend
git pull --ff-only origin main
```

---

## 3. One-time bootstrap

Run as the **ubuntu user**, without `sudo` in front. The script calls `sudo`
where it needs root and must keep PM2 under the login user:

```bash
cd /home/ubuntu/nasven-backend
bash infrastructure/scripts/setup-vps.sh
```

The script performs, in order:

1. `apt` health check, Node.js 22.24.0+ (22.x), PM2.
2. PostgreSQL + least-privilege `nasven_user` / `nasven_db`.
3. Schema, migrations and composite indexes.
4. `npm install --legacy-peer-deps`.
5. Local storage vault at `/var/nasven/storage`.
6. `.env` for the deploy user (`chmod 600`) with random JWT, worker and
   migration secrets.
7. PM2 `nasven-core-api` on port 3000.
8. Caddy install and configuration copy.
9. System scripts `0001`–`0011` (including 2 GB swap and the heavy worker).

The first run can take 15–30 minutes on a 2 GB instance because the Python
worker downloads WeasyPrint/Pango wheels. The host PM2/Caddy units created here
are legacy: the first Docker deploy stops them and starts the containers
(`api`, `heavy-worker`, `caddy`, `cloudflared`).

---

## 4. Verify

```bash
sudo docker compose ps
free -h
curl -s http://127.0.0.1:3000/health
curl -s http://127.0.0.1:8000/health
curl -s https://api.nasven.com/health
sudo swapon --show
```

Expected:

- `api`, `heavy-worker`, `caddy` and `cloudflared` are `Up`/`healthy`.
- `/health` returns `UP` for both local ports, and `https://api.nasven.com/health`
  reports `"platform":"vps"` / `"mode":"postgresql-pool"`.
- `Swap:` shows ~2 GB.
- `/var/nasven/storage/{public,private}` exist.
- The database reports `mode: postgresql-pool` and `platform: vps`.

Logs:

```bash
sudo docker compose logs --tail=100 api
sudo docker compose logs --tail=100 heavy-worker
```

If the heavy worker is missing (older checkout), run the system-script runner
again; the runner skips everything already recorded and applies only the new
scripts:

```bash
bash infrastructure/scripts/run-scripts.sh
```

---

## 5. Public HTTPS

Two ingress paths exist on this instance:

- **`api.nasven.com` — Cloudflare Tunnel (current production).** The Lightsail
  network firewall allows inbound 80 but **blocks inbound 443**, and CI has no
  AWS credentials to change it. A remotely-managed Cloudflare Tunnel
  (`nasven-vps`) gives a proxied path to `127.0.0.1:3000` without opening ports
  or uploading an origin certificate.
- **Other domains — Caddy.** Caddy still listens on 80/443 and serves the
  panel-managed domains. Those domains only work externally once inbound 443
  is opened in the Lightsail **Networking** tab (or each is added to the
  tunnel's public hostnames).

### `api.nasven.com` via tunnel

Current bindings:

| Item | Value |
|---|---|
| Tunnel name | `nasven-vps` |
| Tunnel ID | `731196a7-5e79-4cfe-97eb-a36c9e3091c1` (recheck in the dashboard) |
| Ingress | `api.nasven.com` → `http://127.0.0.1:3000` |
| DNS | proxied `CNAME` → `731196a7-….cfargotunnel.com`, TTL auto |
| Connector | `cloudflared` systemd service, enabled on boot |

Verify:

```bash
systemctl status cloudflared --no-pager
sudo journalctl -u cloudflared -n 20 --no-pager
curl -s https://api.nasven.com/health
```

The health payload must contain `"platform":"vps"` and
`"mode":"postgresql-pool"`. If it reports `"mode":"hyperdrive"`, DNS still
points at the retired Worker.

Recreate the tunnel from the Cloudflare dashboard:

1. **Networks → Tunnels → Create a tunnel** (`Cloudflared`), name it
   `nasven-vps`.
2. Install the connector on the VPS with the dashboard command (adds
   `/etc/systemd/system/cloudflared.service` and a token; the token is not in
   this repository). `sudo systemctl enable --now cloudflared`.
3. **Public hostname:** `api.nasven.com` → `http://127.0.0.1:3000`.
4. In **DNS**, replace the old record with a proxied `CNAME` to
   `<TUNNEL_ID>.cfargotunnel.com`. Remove any Worker custom domain bound to
   `api.nasven.com` first (Workers & Pages → the Worker → Settings → Domains
   & Routes).

Do not install `cloudflared` from a repo secret manually; rotate the tunnel
token in the dashboard if it leaks.

### Caddy path (other domains)

After bootstrap, the API listens on `127.0.0.1:3000` only. To reach it before
the panel is configured, use an SSH tunnel:

```bash
ssh -L 3000:127.0.0.1:3000 ubuntu@<STATIC_IP>
curl http://127.0.0.1:3000/health
```

To serve a domain through Caddy:

1. Open inbound **443** in the Lightsail **Networking** tab (80 alone is not
   enough once Caddy redirects to HTTPS).
2. Point the Cloudflare `A` record at the Lightsail static IP (DNS-only, or
   proxied with SSL mode **Full (strict)**).
3. In the Admin hosting panel, add the domain with `redirect_to = NULL` and
   reverse proxy `127.0.0.1:3000`.
4. Upload the Cloudflare Origin CA certificate for the domain and press
   **Apply** (the panel calls `/usr/local/sbin/nasven-caddy-apply`). Per-domain
   files live in `/etc/ssl/nasven/<domain>/{cert,key}.pem`; system script
   `0012` generates self-signed fallbacks so Caddy can start before upload.

Do not edit `/etc/caddy/Caddyfile` directly; the next panel apply overwrites it.

---

## 6. Resource budget on 2 GB

| Process | Idle RSS (approx.) |
|---|---:|
| Ubuntu + systemd + Caddy | 300–400 MB |
| PostgreSQL | 150–250 MB |
| Hono core API | 150–250 MB |
| Python heavy worker (FastAPI only) | 150–250 MB |
| LiveKit | 80–120 MB |
| **Idle total** | **~850 MB – 1.3 GB** |
| One WeasyPrint PDF render (spike) | +400–800 MB |

Rules for this size:

- One worker process (`--workers 1`), one PDF job at a time.
- Keep the 2 GB swap enabled; `vm.swappiness=10`.
- Do not run staging, LiveKit and a PDF burst at the same time on a 2 GB box.
- Upgrade to 4 GB before enabling heavy parallel PDF traffic.

---

## 7. Deploy from GitHub Actions

Set these repository secrets (`Settings → Secrets and variables → Actions`):

| Secret | Example |
|---|---|
| `VPS_HOST` | Lightsail static IP, e.g. `3.6.15.179` |
| `VPS_USERNAME` | `ubuntu` (Lightsail Ubuntu default) |
| `VPS_SSH_KEY` | full private key matching the Lightsail key pair |
| `VPS_PORT` | `22` |
| `VPS_APP_DIR` | `/home/ubuntu/nasven-backend` |
| `NEON_DATABASE_URL` | managed PostgreSQL URL (`?sslmode=require`) |

The TCP secrets above plus `NEON_DATABASE_URL` are required. `CLOUDFLARE_API_TOKEN`
and `CLOUDFLARE_ACCOUNT_ID` are read to refresh the tunnel token on each deploy. The SSH key secret must be the **complete** private key
file, including the `-----BEGIN ... PRIVATE KEY-----` and end lines. The key
pair must be selected/attached when the Lightsail instance is created or the
OS is reinstalled; if you generate a new key pair, update `VPS_SSH_KEY`.

`deploy-vps.yml` runs on every push to `main`:

1. Lint + build + endpoint tests.
2. SSH to the VPS and refresh `DATABASE_URL` + `TUNNEL_TOKEN` in `.env`.
3. Clone the repo if `VPS_APP_DIR` is missing.
4. **Fresh machine only:** if `/etc/nasven_installed.lock` is absent, run
   `setup-vps.sh` once for the host prerequisites (swap, Caddy config, certs,
   storage, `.env`).
5. `docker compose build` for the API and worker.
6. `docker compose run --rm migrate` against Neon.
7. Start `api`, `heavy-worker`, `caddy` and `cloudflared`.
8. Fail loudly if local or public `/health` checks fail.

The first Docker deploy also stops the legacy PM2 apps and host
`caddy`/`cloudflared` units; it rolls them back automatically if health checks
fail. See `infrastructure/docker/README.md` for the stack, commands and manual
rollback.

**IMPLEMENTED — subsequent Docker rollouts:** Before building, the deployment
entrypoint requires healthy local API/worker and public VPS health and captures
all four running services' immutable image IDs. It keeps each image under a
local `nasven/rollback-<service>:<image-id>` tag. Missing/unhealthy previous
services or a failed retention step stop the deployment before migrations.
If container startup or health verification fails, the entrypoint recreates
the four services using those retained images, without building/pulling or
removing volumes, then verifies actual image identity and health. The failed
deployment remains a failure even if restoration succeeds. Failed restoration
requires operator recovery. The first PM2 cutover behavior is unchanged.

**IMPLEMENTED — fail-clean previous-image preflight:** On an existing stack the
health/immutable-image capture runs before chmod or modification of .env,
build, migration or container recreation. Verify every running image ID can be
inspected exactly before tagging; report the service and missing/mismatched
digest and refuse rollout if any image cannot be retained. Existing-stack
Docker unavailability also refuses (never attempts host bootstrap).
A missing old image is not repaired by this safeguard. Do not use a mutable
tag, rebuild, pull, export a container, prune, restart or bypass the lock to
guess an old image. An operator must first verify Docker daemon/store context,
running service IDs and exact local image identities read-only; recover only a
trusted previously retained artifact with matching immutable identity under
separate approval. Keep currently healthy containers running.

**PARTIAL — rollback boundary:** This restores images, not the prior Compose
configuration, environment/secrets, vault contents, or database schema.
Migrations run once and must be compatible with the previous release; no
automatic database rollback is attempted. Incompatible migrations require a
separate approved recovery plan. Retained image tags are local and must not be
pruned until an operator has verified the replacement and approved retention
cleanup. The hosted Linux CI also rehearses image restore with disposable
real Docker containers, synthetic healthchecks and no published ports. It is
not a live VPS rollback or schema test. A successful rehearsal and Director
rollout approval are required before a runtime migration.


Manual deploy:

```bash
ssh ubuntu@<STATIC_IP>
cd /home/ubuntu/nasven-backend
bash infrastructure/scripts/auto-deploy.sh
```

### Resetting an old VPS

A full reset erases the database and `/var/nasven/storage`. Take a snapshot
first if anything must survive.

1. Lightsail console → instance → **Snapshot** (optional backup), then
   **Stop**.
2. **Reinstall OS** (or delete and recreate) with **Ubuntu 24.04** and the
   **same 2 GB bundle** and **same SSH key pair**.
3. Re-attach the static IP (`3.6.15.179`) after the instance is running.
4. Push to `main` (or run the deploy workflow manually). Because the lock file
   is gone, the workflow bootstraps the clean machine automatically.

The lock file is `/etc/nasven_installed.lock`. Do not delete it on a working
server unless you intend to re-run the one-time bootstrap.

---

## 8. Backups

Nightly PostgreSQL dumps are handled by `infrastructure/backups/r2-backup.sh`.
It writes `/var/nasven/backups/nasven_db_<timestamp>.sql.gz`, keeps seven days
locally, and copies the dump to the `r2:nasven-backups/database/` prefix when
`rclone` is installed.

One-time setup on the VPS:

```bash
sudo apt-get install -y rclone
rclone config          # create a remote named "r2" (S3-compatible, Cloudflare R2)
sudo crontab -e        # add: 30 2 * * * /home/ubuntu/nasven-backend/infrastructure/backups/r2-backup.sh
```

`pg_dump` connects as `nasven_user` over `127.0.0.1`; give cron a `~/.pgpass`
entry for that user (mode `600`) so the dump needs no interactive password.
Run the script once by hand and restore the dump into a scratch database before
relying on it.

Media files live in `/var/nasven/storage`; mirror or back them up separately
from PostgreSQL. Do not treat the instance's own disk as the only copy.

---

## 9. Troubleshooting

| Symptom | Check |
|---|---|
| `setup-vps.sh` exits immediately | `/etc/nasven_installed.lock` exists — this is expected; use `auto-deploy.sh` |
| `apt update` fails | broken third-party source under `/etc/apt/sources.list.d/` |
| Caddy does not start | missing per-domain certs — add the domain in the panel, then Apply |
| Worker health fails | `sudo docker compose logs --tail=100 heavy-worker` |
| PDF OOM / restart | confirm swap is on, worker is `--workers 1`, and only one PDF runs |
| API 502 from Caddy | `curl 127.0.0.1:3000/health`; `sudo docker compose ps` |
| `api.nasven.com/health` shows `hyperdrive` | DNS/Worker still bound — see §5 tunnelling steps |
| External 443 times out | Lightsail networking tab blocks 443; use the tunnel or open the port |
| Tunnel up but API 502 | `sudo docker compose logs cloudflared`; `curl 127.0.0.1:3000/health` |
| Port 80/443 already used | another proxy (Coolify/Traefik) owns the ports — stop it first |

---

## 10. Lightsail free / credit note

Lightsail's 750 free hours per month apply while the account's offer is
active; after it ends the `$12/month` bundle is charged to the account. Keep
the AWS Billing → Free Tier and Credits pages checked, and keep PostgreSQL
backups plus media copies outside the instance so an expiry never becomes a
data-loss event.

---

## 11. Media storage: local disk or Cloudflare R2

The default driver is `local`: files live in `/var/nasven/storage` and are
streamed by the API. To keep media off the instance (recommended, because the
Lightsail machine can be deleted), switch the same code to Cloudflare R2.

1. Create an R2 bucket (for example `nasven-media`).
2. Create an R2 API token with **Object Read & Write** for that bucket. Note
   the account ID, Access Key ID and Secret Access Key.
3. Append to `/home/ubuntu/nasven-backend/.env`:

   ```bash
   STORAGE_DRIVER=r2
   R2_ACCOUNT_ID=<cloudflare-account-id>
   R2_ACCESS_KEY_ID=<access-key-id>
   R2_SECRET_ACCESS_KEY=<secret-access-key>
   R2_BUCKET=nasven-media
   # Optional: custom domain or r2.dev URL for public objects
   R2_PUBLIC_BASE_URL=https://media.nasven.com
   ```

4. Restart both containers:

   ```bash
   sudo docker compose up -d --force-recreate api heavy-worker
   ```

Both the Hono API and the Python worker read the same `.env`. New uploads and
generated PDFs go to R2; `media_files.storage_key` keeps the identical
`<public|private>/<orgId>/<name>` layout, so switching back is only an env
change.

> The Docker image installs `requirements.txt` at build time, so a dependency
> change needs `sudo docker compose build heavy-worker`.

### Behaviour by zone

| Zone | Storage | Delivery |
|---|---|---|
| `public/...` | R2 (or disk) | `302` redirect to `R2_PUBLIC_BASE_URL` when set, otherwise streamed by the API |
| `private/...` | R2 (or disk) | Always streamed by the authenticated, tenant-checked API |

`R2_PUBLIC_BASE_URL` must point at a **public** bucket/domain. Never make the
private prefix public. If the variable is empty, public files fall back to the
API stream, which still works.

### Rollback

Set `STORAGE_DRIVER=local` and restart. Existing R2 objects are untouched;
files created on R2 before the switch are still readable through the R2
credentials, so roll back only after copying them to the disk vault if you
need them locally.



**PARTIAL — Node22 bootstrap/restore alignment:** Fresh bootstrap and full
restore use the NodeSource 22.x line and verify Node >=22.24.0 within 22.x plus
working npm; unknown/newer installed major versions are not downgraded
automatically. Restore rechecks after applying the system layer, before DB
and storage operations. DB-only recovery does not install or check Node.
This is a companion to the pinned core Docker/CI runtime migration, not a
production rollout. Both changes remain blocked on reviewed and verified
image rollback safeguards and explicit Director rollout approval. Full VPS
bootstrap and restore were not executed by the regression suite.

### Check running image identities before recovery

From a separate reviewed checkout on the VPS, run
`bash infrastructure/scripts/check-rollback-images.sh /absolute/path/to/deployed-app`
with the same sudo and Compose project settings as deployment. The check reads
running identities and local image IDs only. It prints service names, status
and immutable image IDs. Keep this output internal.

Any BLOCKED result stops release preparation. Check Docker permissions and
the local store. Recover missing IDs only from trusted exact artifacts under
Director approval and repeat the check. Never substitute a mutable tag.
Four OK results are a point-in-time identity check. They do not verify layer
integrity, retention tags, health, or the previous environment. Reconcile the
previous .env separately against a trusted backup without printing values.
Keep Account deployment held until the live registration config matches and
a real token succeeds once and fails on replay.

For a remote check, dispatch **Inspect VPS rollback images** from main while
deployments are idle. The runner tests the exact diagnostic script against
mock Docker before connecting. SSH requires the existing VPS_HOST_KEY_FINGERPRINT
and accepts only the matching key. If verification fails, confirm the fingerprint
through the provider console before any retry. This workflow has no repair mode.

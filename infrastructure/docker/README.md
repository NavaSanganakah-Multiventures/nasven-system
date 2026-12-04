# NASVEN Docker runtime

Production runs the application stack with Docker Compose on the Lightsail VPS.
Host systemd only keeps Docker itself; Caddy and `cloudflared` are containers
too (host networking), and PostgreSQL lives outside the VPS on Neon via
`DATABASE_URL`.

```
Cloudflare edge
  └─ api.nasven.com ── cloudflared (container, host net) ──▶ 127.0.0.1:3000
  └─ other domains ──▶ caddy (container, host net) ──▶ host services / 127.0.0.1:3000
                                                            api (container)
heavy-worker (container) ◀── api (PYTHON_WORKER_URL=http://heavy-worker:8000)
api + heavy-worker ──▶ Neon PostgreSQL (DATABASE_URL, SSL)
```

## Services

| Service | Image | Port | Notes |
|---|---|---|---|
| `api` | `nasven/core-api:latest` | 127.0.0.1:3000 | Hono/tsx, health `/health` |
| `heavy-worker` | `nasven/heavy-worker:latest` | 127.0.0.1:8000 | FastAPI + WeasyPrint |
| `migrate` | same as `api` | — | one-shot, runs `migrate-db.sh` then exits |
| `caddy` | `caddy:2-alpine` | 80/443 (host net) | reads `/etc/caddy/Caddyfile`, `/etc/ssl/nasven` |
| `cloudflared` | `cloudflare/cloudflared` | outbound | tunnel `nasven-vps` → `127.0.0.1:3000` |
| `postgres` | `postgres:17-alpine` | internal | optional `--profile local-db` only |

The storage vault is bind-mounted from `/var/nasven/storage` (override with
`STORAGE_HOST_PATH`) into both the API and the worker.

## Environment

`.env` in the repository root (mode `600`) is shared by the containers:

```dotenv
NODE_ENV=production
PLATFORM=vps
PORT=3000
DATABASE_URL=postgresql://...        # Neon / managed Postgres
JWT_ACCESS_SECRET=...
JWT_REFRESH_SECRET=...
MIGRATION_ADMIN_SECRET=...
INTERNAL_WORKER_SECRET=...
STORAGE_VAULT_PATH=/var/nasven/storage
STORAGE_DRIVER=local                 # or r2
TUNNEL_TOKEN=...                     # injected by deploy-vps.yml
```

`DATABASE_URL` wins over `PG*`/`NASVEN_DB_PASSWORD`. The adapter enables TLS for
non-local hosts and disables it for `localhost`/compose service names. Set
`DB_SSL_REJECT_UNAUTHORIZED=false` only for a self-signed origin.

## Day-to-day commands

```bash
cd /home/ubuntu/nasven-backend

sudo docker compose ps
sudo docker compose logs -f api
sudo docker compose logs -f heavy-worker
sudo docker compose build api heavy-worker
sudo docker compose run --rm migrate
sudo docker compose up -d --remove-orphans
curl -s http://127.0.0.1:3000/health
curl -s https://api.nasven.com/health
```

Caddy reload after the hosting panel rewrites `/etc/caddy/Caddyfile`:

```bash
sudo docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
```

## First cutover and rollback

`infrastructure/scripts/docker-deploy.sh` builds first, runs migrations, then
stops the legacy PM2 apps plus the host `caddy`/`cloudflared` units and starts
the containers. If health checks fail it automatically:

1. `docker compose down`
2. re-enables `postgresql`, `caddy`, `cloudflared`
3. `pm2 resurrect`

The marker `/etc/nasven_docker.lock` makes later deploys plain rolling
restarts. The legacy local PostgreSQL data stays on disk under
`/var/lib/postgresql`; it is disabled, not deleted.

Manual rollback after a successful cutover:

```bash
sudo docker compose down
sudo systemctl enable --now postgresql caddy cloudflared
pm2 resurrect
```

## Cache and disk hygiene

Images and build cache can grow quickly on a 60 GB disk:

```bash
sudo docker system df
sudo docker image prune -f
sudo docker builder prune -f --keep-storage 2GB
```

Do not prune volumes: `nasven_pgdata` holds the optional local database and
`caddy_data` holds TLS state.

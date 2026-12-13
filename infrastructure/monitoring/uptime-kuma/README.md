# Uptime Kuma (GCP Helper VPS)

External uptime monitoring for Nasven, running on the **Google Cloud free
VPS** (`e2-micro`). It watches the production system from outside, so an
outage of the primary Lightsail VPS still produces an alert.

Related rule: `rules/15-observability.md` — internal metrics (`/metrics`,
Prometheus scrape on loopback) stay exactly as they are. This monitor only
probes **public** endpoints; never point it at `/metrics`.

## Monitors to create (first-run setup)

In the Uptime Kuma UI, after creating the admin account:

| Name | Type | URL | Interval | Notes |
| --- | --- | --- | --- | --- |
| API liveness | HTTP(s) | `https://api.nasven.com/live` | 60s | Process-only probe, **no DB query** — safe to poll fast, never wakes Neon |
| API readiness (DB) | HTTP(s) | `https://api.nasven.com/health` | 600s (10 min) | Runs a DB check; a 1-min interval would keep Neon compute awake 24/7 and defeat scale-to-zero |
| Frontend nasven.com | HTTP(s) | `https://www.nasven.com/` | 300s | Expect HTTP 200 |
| Frontend astrology | HTTP(s) | `https://astrology.nasven.com/` | 300s | Expect HTTP 200 |

Notifications: add **Telegram** (bot token + chat id) and/or Discord webhook
under *Notifications*, then attach it to each monitor. Alert rules from
`infrastructure/monitoring/alerts.yml` remain for in-stack metrics alerting;
this monitor covers external availability only.

## Install (via GitHub Actions — recommended)

Uses the existing GCP SSH secrets (`GCP_HOST`, `GCP_USERNAME`, `GCP_SSH_KEY`,
optional `GCP_PORT`):

```bash
# Inspect first (OS/RAM/disk/docker state, read-only):
gh workflow run uptime-monitor.yml -f action=inspect

# Install: ensures 4 GB swap + Docker, copies this compose file to
# /opt/uptime-kuma on the GCP VPS, pulls and starts Uptime Kuma:
gh workflow run uptime-monitor.yml -f action=install

# Later checks:
gh workflow run uptime-monitor.yml -f action=status
```

## Open the UI (SSH tunnel — port is loopback-only)

```bash
ssh -L 3001:127.0.0.1:3001 <GCP_USERNAME>@<GCP_HOST>
# then open http://localhost:3001 and create the admin account on first run
```

## Manual install (directly on the VPS)

```bash
sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile \
  && sudo mkswap /swapfile && sudo swapon /swapfile
sudo apt-get update -y
sudo apt-get install -y docker.io docker-compose-v2 || sudo apt-get install -y docker-compose-plugin
sudo mkdir -p /opt/uptime-kuma/data
cd /opt/uptime-kuma   # copy docker-compose.yml from this folder here
sudo docker compose pull
sudo docker compose up -d
curl -fs http://127.0.0.1:3001/ >/dev/null && echo "Uptime Kuma is up"
```

## Notes

- Data lives in `/opt/uptime-kuma/data` (SQLite). Back it up with the rest of
  the helper-VPS state; losing it only loses monitor history/settings.
- Keep the container loopback-bound. If the UI must be reachable without a
  tunnel, put it behind the WireGuard mesh address — not a public port.
- The monitor intentionally does **not** replace `prometheus.yml`/`alerts.yml`
  or the `/metrics` endpoint (Rule 15).

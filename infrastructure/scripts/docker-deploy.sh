#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Docker Compose production deploy (idempotent)
#
# Called by .github/workflows/deploy-vps.yml over SSH. Builds the API and
# heavy-worker images, runs schema migrations against DATABASE_URL, then starts
# the full stack. The first run also cuts over from the legacy PM2/systemd
# units and rolls them back automatically if health verification fails. Later
# rollouts retain and restore the exact running images on startup/health failure.
#
# Environment (injected by CI, optional when running by hand):
#   NASVEN_DATABASE_URL   value for DATABASE_URL in .env
#   NASVEN_TUNNEL_TOKEN   Cloudflare Tunnel token for the cloudflared container
#   NASVEN_APP_SECRETS_B64 base64 JSON of application secrets merged into .env
#                          (packed by infrastructure/scripts/pack-app-secrets.py;
#                          merge logic lives in sync-vps-env.sh)
# ==============================================================================

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$APP_DIR"

COMPOSE=(sudo docker compose -f "$APP_DIR/docker-compose.yml")
LOCK_FILE="${NASVEN_DOCKER_LOCK_FILE:-/etc/nasven_docker.lock}"
# shellcheck source=infrastructure/scripts/docker-image-rollback.sh
source "$APP_DIR/infrastructure/scripts/docker-image-rollback.sh"

log() { echo "[docker-deploy] $*"; }

if [ ! -f .env ]; then
    log "ERROR: $APP_DIR/.env is missing. Run infrastructure/scripts/setup-vps.sh once."
    exit 1
fi

upsert_env() {
    local key="$1" value="$2"
    KEY="$key" VALUE="$value" python3 - <<'PY'
import os, pathlib
key, value = os.environ["KEY"], os.environ["VALUE"]
path = pathlib.Path(".env")
lines = path.read_text().splitlines()
out, replaced = [], False
for line in lines:
    if line.startswith(key + "="):
        if not replaced:
            out.append(f"{key}={value}")
            replaced = True
        continue
    out.append(line)
if not replaced:
    out.append(f"{key}={value}")
path.write_text("\n".join(out) + "\n")
PY
}

wait_api() {
    for _ in $(seq 1 40); do
        if curl -sf --max-time 5 http://127.0.0.1:3000/health | grep -q '"status":"UP"'; then
            return 0
        fi
        sleep 3
    done
    return 1
}

wait_worker() {
    for _ in $(seq 1 40); do
        if curl -sf --max-time 5 http://127.0.0.1:8000/health | grep -q '"status":"UP"'; then
            return 0
        fi
        sleep 3
    done
    return 1
}

wait_public() {
    for _ in $(seq 1 30); do
        body="$(curl -sf --max-time 10 https://api.nasven.com/health || true)"
        if printf '%s' "$body" | grep -q '"platform":"vps"' &&
           printf '%s' "$body" | grep -q '"status":"UP"'; then
            return 0
        fi
        sleep 4
    done
    return 1
}

rollback_cutover() {
    log "Rolling back to the legacy PM2/systemd runtime..."
    "${COMPOSE[@]}" down --remove-orphans >/dev/null 2>&1 || true
    sudo systemctl enable --now postgresql >/dev/null 2>&1 || true
    sudo systemctl enable --now caddy >/dev/null 2>&1 || true
    sudo systemctl enable --now cloudflared >/dev/null 2>&1 || true
    pm2 resurrect >/dev/null 2>&1 || true
    log "Rollback finished. Check pm2 status and the systemd units."
}

FIRST_CUTOVER=0
if [ ! -f "$LOCK_FILE" ]; then
    FIRST_CUTOVER=1
else
    # Existing-stack preflight must run BEFORE changing persisted .env or
    # building/migrating. A missing rollback artifact requires operator recovery.
    if ! sudo docker compose version >/dev/null 2>&1; then
        log "ERROR: Docker Compose unavailable for existing stack; refusing rollout."
        exit 1
    fi
    if ! wait_api || ! wait_worker || ! wait_public || ! capture_running_images; then
        log "ERROR: No verified previous Docker stack; refusing rollout."
        exit 1
    fi
fi

chmod 600 .env
if [ -n "${NASVEN_DATABASE_URL:-}" ]; then
    upsert_env DATABASE_URL "$NASVEN_DATABASE_URL"
    log "DATABASE_URL updated from CI secret."
fi
if [ -n "${NASVEN_TUNNEL_TOKEN:-}" ]; then
    upsert_env TUNNEL_TOKEN "$NASVEN_TUNNEL_TOKEN"
    log "TUNNEL_TOKEN updated from CI secret."
fi
if [ -n "${NASVEN_APP_SECRETS_B64:-}" ]; then
    bash "$APP_DIR/infrastructure/scripts/sync-vps-env.sh"
    log "Application secrets merged into .env from CI."
fi

if ! grep -q '^DATABASE_URL=' .env; then
    log "ERROR: DATABASE_URL is not set. Refusing to start the stack against an unknown database."
    exit 1
fi
if ! grep -q '^TUNNEL_TOKEN=' .env; then
    log "WARN: TUNNEL_TOKEN is not set; public api.nasven.com will stay offline."
fi

# First-time PM2 cutover retains the existing one-time Docker installation.
if [ "$FIRST_CUTOVER" -eq 1 ] && ! sudo docker compose version >/dev/null 2>&1; then
    log "Installing Docker..."
    bash "$APP_DIR/infrastructure/scripts/system/0013_install_docker.sh"
fi

# --- Build first (host services still serving) ------------------------------
log "Building images..."
"${COMPOSE[@]}" build api heavy-worker

log "Applying database migrations..."
"${COMPOSE[@]}" run --rm migrate

if [ "$FIRST_CUTOVER" -eq 1 ]; then
    log "First Docker deploy: cutting over from PM2 + systemd."
    pm2 save >/dev/null 2>&1 || true
    pm2 delete nasven-core-api nasven-heavy-worker >/dev/null 2>&1 || true
    sudo systemctl disable --now caddy >/dev/null 2>&1 || true
    sudo systemctl disable --now cloudflared >/dev/null 2>&1 || true
    trap rollback_cutover ERR
fi

rollout_failed() {
    log "ERROR: Deployment failed: $1"
    if [ "$FIRST_CUTOVER" -eq 1 ]; then
        trap - ERR
        rollback_cutover
    elif restore_running_images; then
        log "Previous images restored and health verified; deployment remains FAILED."
    else
        log "ERROR: Rollback failed; operator recovery required."
    fi
    exit 1
}

log "Starting containers..."
if ! "${COMPOSE[@]}" up -d --remove-orphans api heavy-worker caddy cloudflared; then
    rollout_failed "container startup"
fi

log "Waiting for local health checks..."
if ! wait_api; then rollout_failed "API health"; fi
if ! wait_worker; then rollout_failed "heavy-worker health"; fi

log "Waiting for public health through the tunnel..."
if ! wait_public; then rollout_failed "public health"; fi
log "Public VPS health verified."

if [ "$FIRST_CUTOVER" -eq 1 ]; then
    trap - ERR
    sudo touch "$LOCK_FILE"
    # Neon is the database now; the legacy local PostgreSQL is no longer used.
    sudo systemctl disable --now postgresql >/dev/null 2>&1 || true
    log "Cutover complete. Legacy PostgreSQL stopped (data retained on disk)."
else
    sudo touch "$LOCK_FILE" 2>/dev/null || true
fi

# --- Legacy frontend processes must not run on the VPS ----------------------
# Frontends are deployed to Cloudflare (see .github/workflows/deploy-frontend.yml).
# PM2 entries such as `nasven-site` are leftovers from the old VPS hosting and
# would keep serving stale builds on loopback ports. Remove them after the
# backend is confirmed healthy.
if command -v pm2 >/dev/null 2>&1; then
    for app in nasven-site nasven-admin-portal navasanganakah-site; do
        if pm2 describe "$app" >/dev/null 2>&1; then
            log "Removing legacy PM2 frontend process: $app"
            pm2 delete "$app" >/dev/null 2>&1 || true
        fi
    done
    pm2 save >/dev/null 2>&1 || true
fi

"${COMPOSE[@]}" ps
log "Deployment finished successfully."

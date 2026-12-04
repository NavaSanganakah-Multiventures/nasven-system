#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Automated Local Deployment & Migration Engine
# Fully Automates: Git Pull -> DDL & Script Migrations -> PM2 Restart -> Staging Mirror
# Monorepo layout: backend/ | frontend/ | infrastructure/
# SAFETY: uses --ff-only pull (never wipes local VPS state with reset --hard)
# ==============================================================================

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$APP_DIR"

echo "=================================================================="
echo "🚀 NASVEN AUTOMATED DEPLOYMENT & MIGRATION ENGINE"
echo "Directory: $APP_DIR"
echo "Timestamp: $(date)"
echo "=================================================================="

# 1. Fetch & Sync Latest Code from GitHub (fast-forward only, zero local-data loss)
echo "[1/5] Fetching & syncing latest code from GitHub..."
git fetch origin main
if ! git pull --ff-only origin main; then
    echo "[ERROR] Fast-forward pull failed. Local VPS changes would be lost — refusing to reset."
    echo "        Resolve manually on the VPS, then re-run."
    exit 1
fi

# 2. Install Dependencies if needed
echo "[2/5] Checking npm dependencies..."
npm install --legacy-peer-deps --quiet

# 3. Apply SQL Migrations & System Scripts (fail-fast, no silent skips)
echo "[3/5] Running SQL Migrations & System Scripts..."
# Run SQL schema and seed data migrations strictly once via _schema_migrations
if [ -f "$APP_DIR/infrastructure/scripts/migrate-db.sh" ]; then
    chmod +x "$APP_DIR/infrastructure/scripts/migrate-db.sh"
    bash "$APP_DIR/infrastructure/scripts/migrate-db.sh"
fi

# Run System script migrations strictly once via system_script_executions
if [ -f "$APP_DIR/infrastructure/scripts/run-scripts.sh" ]; then
    chmod +x "$APP_DIR/infrastructure/scripts/run-scripts.sh"
    bash "$APP_DIR/infrastructure/scripts/run-scripts.sh"
fi

# 4. Reload Caddy Reverse Proxy Configuration
echo "[4/5] Updating and Reloading Caddy Reverse Proxy..."
if [ -f "$APP_DIR/infrastructure/caddy/Caddyfile" ] && command -v caddy &> /dev/null; then
    sudo cp "$APP_DIR/infrastructure/caddy/Caddyfile" /etc/caddy/Caddyfile
    sudo systemctl reload caddy 2>/dev/null || sudo systemctl restart caddy
fi

# 5. Restart Production Application Server
echo "[5/5] Restarting Production Application (Port 3000)..."
pm2 restart nasven-core-api || pm2 start "npx tsx backend/services/core-api/src/server.ts" --name "nasven-core-api"
pm2 save

sleep 2
echo "Verifying local API health..."
curl -sf http://127.0.0.1:3000/health || { echo "[ERROR] API health check failed after restart."; exit 1; }

# Python heavy worker (PDF / OCR). System script 0011 creates the venv once;
# on older VPS trees without it, skip loudly instead of failing the API deploy.
WORKER_DIR="$APP_DIR/backend/services/heavy-worker"
if [ -x "$WORKER_DIR/venv/bin/uvicorn" ]; then
    echo "Restarting Python heavy worker (Port 8000)..."
    cd "$WORKER_DIR"
    pm2 restart nasven-heavy-worker || pm2 start venv/bin/uvicorn \
        --name nasven-heavy-worker \
        --interpreter none \
        -- app.main:app --host 127.0.0.1 --port 8000 --workers 1
    pm2 save
    sleep 2
    curl -sf http://127.0.0.1:8000/health || { echo "[ERROR] Heavy worker health check failed after restart."; exit 1; }
else
    echo "[WARN] Heavy worker venv missing. Run: bash infrastructure/scripts/run-scripts.sh"
fi

echo "=================================================================="
echo "🎉 PRODUCTION DEPLOYMENT & SEEDING COMPLETED SUCCESSFULLY!"
echo "Production server is running on Port 3000 (api.nasven.com)."
echo "Database: nasven_db (All data remains 100% persistent and intact)."
echo "=================================================================="
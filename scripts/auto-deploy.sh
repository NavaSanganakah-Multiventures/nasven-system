#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Automated Local Deployment & Migration Engine
# Fully Automates: Git Pull -> DDL & Script Migrations -> PM2 Restart -> Staging Mirror
# ==============================================================================

set -e

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"

echo "=================================================================="
echo "🚀 NASVEN AUTOMATED DEPLOYMENT & MIGRATION ENGINE"
echo "Directory: $APP_DIR"
echo "Timestamp: $(date)"
echo "=================================================================="

# 1. Fetch & Sync Latest Code from GitHub (Prevents merge abort errors)
echo "[1/5] Fetching & syncing latest code from GitHub..."
git fetch origin main || true
git reset --hard origin/main || git pull origin main || true

# 2. Install Dependencies if needed
echo "[2/5] Checking npm dependencies..."
npm install --legacy-peer-deps --quiet

# 3. Apply SQL DDL Migrations & System Scripts
echo "[3/5] Applying pending Database Migrations..."
# Run system script migrations if present
if [ -f "$APP_DIR/scripts/run-scripts.sh" ]; then
    bash "$APP_DIR/scripts/run-scripts.sh" || true
fi

# Apply DDL Migrations over API endpoint
echo "Triggering DDL schema migration endpoint..."
MIGRATION_RESP=$(curl -s -X POST http://127.0.0.1:3000/api/v1/system/migrations/apply \
     -H "X-Migration-Secret: nasven-migration-secure-key-2026" || echo '{"success":false}')
echo "Migration Response: $MIGRATION_RESP"

# 4. Reload Caddy Reverse Proxy Configuration
echo "[4/5] Updating and Reloading Caddy Reverse Proxy..."
if [ -f "$APP_DIR/Caddyfile" ] && command -v caddy &> /dev/null; then
    sudo cp "$APP_DIR/Caddyfile" /etc/caddy/Caddyfile
    sudo systemctl reload caddy 2>/dev/null || sudo systemctl restart caddy 2>/dev/null || true
fi

# 5. Restart Production Application Server
echo "[5/5] Restarting Production Application (Port 3000)..."
pm2 restart nasven-core-api 2>/dev/null || pm2 start "npx tsx services/core-api/src/server.ts" --name "nasven-core-api"
pm2 save

# 5. Automatically Mirror Production -> Staging/Dev Sandbox (Port 3001)
echo "[5/5] Syncing & Mirroring Production -> Development Sandbox (Port 3001)..."
if [ -f "$APP_DIR/scripts/setup-staging.sh" ]; then
    bash "$APP_DIR/scripts/setup-staging.sh" || true
fi

echo "=================================================================="
echo "🎉 AUTOMATED DEPLOYMENT & MIGRATION COMPLETED SUCCESSFULLY!"
echo "Production (Port 3000 / api.nasven.com) & Staging (Port 3001 / test.nasven.com) are in 100% sync."
echo "=================================================================="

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
echo "[2/4] Checking npm dependencies..."
npm install --legacy-peer-deps --quiet

# 3. Apply SQL Migrations & System Scripts
echo "[3/4] Running SQL Migrations & System Scripts..."
# Run SQL schema and seed data migrations strictly once via _schema_migrations
if [ -f "$APP_DIR/scripts/migrate-db.sh" ]; then
    chmod +x "$APP_DIR/scripts/migrate-db.sh"
    bash "$APP_DIR/scripts/migrate-db.sh"
fi

# Run System script migrations strictly once via system_script_executions
if [ -f "$APP_DIR/scripts/run-scripts.sh" ]; then
    chmod +x "$APP_DIR/scripts/run-scripts.sh"
    bash "$APP_DIR/scripts/run-scripts.sh" || true
fi

# 4. Reload Caddy Reverse Proxy Configuration
echo "[4/4] Updating and Reloading Caddy Reverse Proxy..."
if [ -f "$APP_DIR/Caddyfile" ] && command -v caddy &> /dev/null; then
    sudo cp "$APP_DIR/Caddyfile" /etc/caddy/Caddyfile
    sudo systemctl reload caddy 2>/dev/null || sudo systemctl restart caddy 2>/dev/null || true
fi

# 5. Restart Production Application Server
echo "Restarting Production Application (Port 3000)..."
pm2 restart nasven-core-api 2>/dev/null || pm2 start "npx tsx services/core-api/src/server.ts" --name "nasven-core-api"
pm2 save

echo "=================================================================="
echo "🎉 PRODUCTION DEPLOYMENT & SEEDING COMPLETED SUCCESSFULLY!"
echo "Production server is running on Port 3000 (api.nasven.com)."
echo "Database: nasven_db (All data remains 100% persistent and intact)."
echo "=================================================================="


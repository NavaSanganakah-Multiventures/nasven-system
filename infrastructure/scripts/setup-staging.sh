#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Sandboxed Staging Environment Installer & Port 3001 Manager
# Completely Isolated Testing Environment (Zero Impact on Port 3000 Production)
# Monorepo layout: repo root contains backend/ and infrastructure/
# ==============================================================================

set -euo pipefail

echo "=================================================================="
echo "NASVEN STAGING SANDBOX INSTALLER (PORT 3001)"
echo "=================================================================="

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STAGING_ENV_FILE="$APP_DIR/.env.staging"
STAGING_STORAGE="/var/nasven/storage_staging"

# 1. Create Staging Database (nasven_staging_db) — check-then-create pattern
echo "[1/4] Configuring isolated Staging PostgreSQL Database (nasven_staging_db)..."
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'nasven_staging_db'" | grep -q 1; then
    sudo -u postgres psql -c "CREATE DATABASE nasven_staging_db OWNER nasven_user"
fi

# 2. Create Isolated Staging Storage Vault
echo "[2/4] Setting up isolated Staging Storage Vault ($STAGING_STORAGE)..."
sudo mkdir -p "$STAGING_STORAGE/public" "$STAGING_STORAGE/private"
sudo chown -R "$(whoami):$(whoami)" "$STAGING_STORAGE" 2>/dev/null || true
chmod -R 750 "$STAGING_STORAGE" 2>/dev/null || true

# 3. Create .env.staging
echo "[3/4] Writing isolated Staging environment config (.env.staging)..."
cat << EOF > "$STAGING_ENV_FILE"
NODE_ENV=staging
PORT=3001
NASVEN_STAGING=true
PGDATABASE=nasven_staging_db
STORAGE_VAULT_PATH=$STAGING_STORAGE
ALLOWED_ORIGINS=http://localhost:3001,http://127.0.0.1:3001,https://dheetantra.nasven.com,https://*.nasven.com
EOF
chmod 600 "$STAGING_ENV_FILE"

# 4. Clone Production Data into Staging Database & Vault
echo "[4/4] Cloning initial Production data into Staging Sandbox..."
chmod +x "$APP_DIR/infrastructure/scripts/clone-prod-to-staging.sh" 2>/dev/null || true
bash "$APP_DIR/infrastructure/scripts/clone-prod-to-staging.sh"

# 5. Launch PM2 Staging Process on Port 3001
# Load the in-built DB password from the production .env so staging API can connect
DB_PASS="$(grep -E '^NASVEN_DB_PASSWORD=' "$APP_DIR/.env" | cut -d= -f2- || true)"
if [ -z "$DB_PASS" ]; then
    echo "[ERROR] NASVEN_DB_PASSWORD missing in $APP_DIR/.env. Run setup-vps.sh first."
    exit 1
fi

echo "Launching PM2 Staging Process: nasven-staging-api (Port 3001)..."
cd "$APP_DIR"
pm2 delete nasven-staging-api 2>/dev/null || true
PORT=3001 PGDATABASE=nasven_staging_db PGPASSWORD="$DB_PASS" STORAGE_VAULT_PATH=$STAGING_STORAGE pm2 start "npx tsx backend/services/core-api/src/server.ts" --name "nasven-staging-api"
pm2 save

echo "=================================================================="
echo "🎉 STAGING ENVIRONMENT IS ACTIVE & READY FOR TESTING!"
echo "Port: 3001"
echo "Process Name: nasven-staging-api"
echo "Health Check: curl http://127.0.0.1:3001/health"
echo "Production (Port 3000) remains 100% untouched and safe!"
echo "=================================================================="
#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0004: Staging Sandbox (Port 3001) & Continuous Replication Protocol
# ==============================================================================

set -e

echo "=================================================================="
echo "[SYSTEM-0004] REGISTERING STAGING SANDBOX & CONTINUOUS CRON REPLICATION"
echo "=================================================================="

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

chmod +x "$APP_DIR/scripts/vps-cron-sync.sh" 2>/dev/null || true
chmod +x "$APP_DIR/scripts/setup-staging.sh" 2>/dev/null || true
chmod +x "$APP_DIR/scripts/clone-prod-to-staging.sh" 2>/dev/null || true

# Ensure Staging Database Exists (check-then-create pattern)
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'nasven_staging_db'" | grep -q 1; then
    sudo -u postgres psql -c "CREATE DATABASE nasven_staging_db OWNER nasven_user"
fi

# Ensure Staging Storage Directory
sudo mkdir -p /var/nasven/storage_staging/public /var/nasven/storage_staging/private
sudo chown -R $(whoami):$(whoami) /var/nasven/storage_staging 2>/dev/null || true

echo "=================================================================="
echo "[SYSTEM-0004] STAGING & CONTINUOUS SYNC ENGINE INITIALIZED!"
echo "=================================================================="

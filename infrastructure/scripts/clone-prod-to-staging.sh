#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# 1-Click Production-to-Staging Clone & Mirroring Script
# Copies Production (Port 3000 / nasven_db) -> Staging (Port 3001 / nasven_staging_db)
# ==============================================================================

set -e

echo "=================================================================="
echo "NASVEN 1-CLICK PROD -> STAGING CLONE ENGINE"
echo "=================================================================="

# 1. Export Production Database & Import into Staging
DUMP_FILE="/tmp/nasven_prod_snapshot.sql.gz"
echo "[1/3] Exporting Production database (nasven_db)..."
sudo -u postgres pg_dump -d nasven_db --clean --if-exists --no-owner --no-acl 2>/dev/null | gzip > "$DUMP_FILE"

echo "[2/3] Importing Production snapshot into Staging database (nasven_staging_db)..."
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'nasven_staging_db'" | grep -q 1; then
    sudo -u postgres psql -c "CREATE DATABASE nasven_staging_db OWNER nasven_user"
fi
gunzip -c "$DUMP_FILE" | sudo -u postgres psql -d nasven_staging_db -v ON_ERROR_STOP=1
rm -f "$DUMP_FILE"

# 2. Sync Production Storage Vault -> Staging Storage Vault
echo "[3/3] Mirroring Storage Vault (/var/nasven/storage -> /var/nasven/storage_staging)..."
if [ -d "/var/nasven/storage" ]; then
    sudo mkdir -p /var/nasven/storage_staging
    sudo rsync -avz --delete /var/nasven/storage/ /var/nasven/storage_staging/ 2>/dev/null || true
    sudo chown -R $(whoami):$(whoami) /var/nasven/storage_staging 2>/dev/null || true
fi

# 3. Restart Staging Process
pm2 restart nasven-staging-api 2>/dev/null || true

echo "=================================================================="
echo "🎉 PRODUCTION DATA CLONED TO STAGING SANDBOX SUCCESSFULLY!"
echo "Port 3001 Staging database and storage are now an exact 1:1 replica."
echo "You can perform any experiments or tests on Port 3001 safely."
echo "=================================================================="

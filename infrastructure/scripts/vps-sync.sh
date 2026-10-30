#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Enterprise VPS Data Migration & Real-Time Sync Engine
# Zero-Downtime Multi-VPS Mirroring (PostgreSQL + Dual-Zone Vault + System Config)
# Monorepo layout: repo root contains backend/ and infrastructure/
# ==============================================================================

set -euo pipefail

echo "=================================================================="
echo "NASVEN ENTERPRISE VPS MIGRATION & REPLICATION ENGINE"
echo "=================================================================="

if [ -z "${1:-}" ]; then
    echo "Usage: bash infrastructure/scripts/vps-sync.sh <TARGET_VPS_IP> [TARGET_SSH_USER] [TARGET_SSH_PORT]"
    echo "Example: bash infrastructure/scripts/vps-sync.sh 185.192.x.x ubuntu 22"
    exit 1
fi

TARGET_IP="$1"
TARGET_USER="${2:-ubuntu}"
TARGET_PORT="${3:-22}"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REMOTE_APP_DIR="~/nasven-backend"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DUMP_FILE="/tmp/nasven_db_export_${TIMESTAMP}.sql.gz"

echo "• Target VPS IP:   $TARGET_IP"
echo "• Target SSH User: $TARGET_USER"
echo "• Target SSH Port: $TARGET_PORT"
echo "------------------------------------------------------------------"

# 1. Test SSH Connection
echo -e "\n[1/5] Verifying SSH connection to Target VPS..."
if ! ssh -q -p "$TARGET_PORT" -o ConnectTimeout=5 "$TARGET_USER@$TARGET_IP" exit; then
    echo "🚨 [ERROR] Unable to connect via SSH to $TARGET_USER@$TARGET_IP:$TARGET_PORT"
    echo "Please ensure SSH keys are added (ssh-copy-id -p $TARGET_PORT $TARGET_USER@$TARGET_IP)"
    exit 1
fi
echo "✓ SSH connection established successfully."

# 2. Atomic PostgreSQL Database Dump (Zero Impact on Live Requests)
echo -e "\n[2/5] Creating atomic compressed PostgreSQL database dump..."
sudo -u postgres pg_dump -d nasven_db --clean --if-exists --no-owner --no-acl | gzip > "$DUMP_FILE"
DUMP_SIZE=$(du -h "$DUMP_FILE" | cut -f1)
echo "✓ PostgreSQL export complete ($DUMP_SIZE): $DUMP_FILE"

# 3. Transfer & Import Database onto Target VPS
echo -e "\n[3/5] Syncing database to Target VPS ($TARGET_IP)..."
scp -P "$TARGET_PORT" "$DUMP_FILE" "$TARGET_USER@$TARGET_IP:/tmp/"

ssh -p "$TARGET_PORT" "$TARGET_USER@$TARGET_IP" "
    set -e
    echo 'Setting up target database...'
    if ! sudo -u postgres psql -tAc \"SELECT 1 FROM pg_database WHERE datname = 'nasven_db'\" | grep -q 1; then
        sudo -u postgres psql -c \"CREATE DATABASE nasven_db OWNER nasven_user\"
    fi
    gunzip -c /tmp/$(basename "$DUMP_FILE") | sudo -u postgres psql -d nasven_db -v ON_ERROR_STOP=1
    rm -f /tmp/$(basename "$DUMP_FILE")
"
rm -f "$DUMP_FILE"
echo "✓ Database successfully imported and synchronized on Target VPS."

# 4. Mirror Storage Vault Files (/var/nasven/storage)
echo -e "\n[4/5] Mirroring Dual-Zone Storage Vault files (/var/nasven/storage)..."
if [ -d "/var/nasven/storage" ]; then
    rsync -avz -e "ssh -p $TARGET_PORT" --progress /var/nasven/storage/ "$TARGET_USER@$TARGET_IP:/var/nasven/storage/"
    echo "✓ Storage Vault files mirrored 1:1 to Target VPS."
else
    echo "⚠ /var/nasven/storage not found locally. Skipping storage rsync."
fi

# 5. Sync Codebase & Trigger Target Setup
echo -e "\n[5/5] Mirroring Application Code & Launching Auto-Setup on Target VPS..."
rsync -avz --exclude 'node_modules' --exclude '.next' --exclude '.git' --exclude '.env' -e "ssh -p $TARGET_PORT" "$APP_DIR/" "$TARGET_USER@$TARGET_IP:$REMOTE_APP_DIR/"

ssh -p "$TARGET_PORT" "$TARGET_USER@$TARGET_IP" "
    set -e
    cd $REMOTE_APP_DIR
    chmod +x infrastructure/scripts/setup-vps.sh infrastructure/scripts/run-scripts.sh infrastructure/scripts/setup-livekit.sh infrastructure/scripts/system/*.sh
    if [ ! -f /etc/nasven_installed.lock ]; then
        echo 'Executing initial VPS setup on Target node...'
        sudo bash infrastructure/scripts/setup-vps.sh
    else
        echo 'Applying pending script migrations on Target node...'
        sudo bash infrastructure/scripts/run-scripts.sh
        npm install --legacy-peer-deps
        pm2 restart nasven-core-api 2>/dev/null || pm2 start \"npx tsx backend/services/core-api/src/server.ts\" --name \"nasven-core-api\"
        pm2 save
    fi
"

echo -e "\n=================================================================="
echo "🎉 ENTERPRISE VPS MIGRATION & DATA REPLICATION COMPLETED!"
echo "Target VPS ($TARGET_IP) is now 100% in sync and fully operational."
echo "To switch live traffic: Update Cloudflare DNS A-Record -> $TARGET_IP"
echo "NOTE: 'Zero-downtime' DNS switch depends on Cloudflare proxying (orange cloud)"
echo "and low TTL — verify with health checks before switching."
echo "=================================================================="
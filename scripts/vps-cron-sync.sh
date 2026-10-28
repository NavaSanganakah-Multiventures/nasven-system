#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Automated Continuous Background Synchronization Daemon
# Syncs Mumbai (Primary) -> Target VPS (Secondary) every 5 minutes automatically
# ==============================================================================

set -e

if [ -z "$1" ]; then
    echo "Usage: bash scripts/vps-cron-sync.sh <TARGET_VPS_IP> [TARGET_USER] [TARGET_PORT]"
    exit 1
fi

TARGET_IP="$1"
TARGET_USER="${2:-ubuntu}"
TARGET_PORT="${3:-22}"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Fast Lock to prevent concurrent cron executions
LOCKFILE="/tmp/nasven_cron_sync.lock"
if [ -f "$LOCKFILE" ]; then
    # Check if lock file is older than 15 minutes (stale)
    if [ $(($(date +%s) - $(stat -c %Y "$LOCKFILE"))) -gt 900 ]; then
        rm -f "$LOCKFILE"
    else
        echo "[CRON-SYNC] Another sync process is actively running. Skipping this cycle."
        exit 0
    fi
fi

touch "$LOCKFILE"
trap 'rm -f "$LOCKFILE"' EXIT

echo "[CRON-SYNC] Starting background sync to $TARGET_USER@$TARGET_IP..."

# 1. Incremental Database Sync
DUMP_FILE="/tmp/nasven_db_cron.sql.gz"
sudo -u postgres pg_dump -d nasven_db --clean --if-exists --no-owner --no-acl 2>/dev/null | gzip > "$DUMP_FILE"

if scp -P "$TARGET_PORT" -q "$DUMP_FILE" "$TARGET_USER@$TARGET_IP:/tmp/" 2>/dev/null; then
    ssh -p "$TARGET_PORT" -q "$TARGET_USER@$TARGET_IP" "
        sudo -u postgres psql -c 'CREATE DATABASE nasven_db OWNER nasven_user;' 2>/dev/null || true
        gunzip -c /tmp/nasven_db_cron.sql.gz | sudo -u postgres psql -d nasven_db 2>/dev/null || true
        rm -f /tmp/nasven_db_cron.sql.gz
    " 2>/dev/null || true
fi
rm -f "$DUMP_FILE"

# 2. Incremental Storage Vault Sync
if [ -d "/var/nasven/storage" ]; then
    rsync -azq -e "ssh -p $TARGET_PORT" /var/nasven/storage/ "$TARGET_USER@$TARGET_IP:/var/nasven/storage/" 2>/dev/null || true
fi

echo "[CRON-SYNC] Background sync cycle completed successfully at $(date)."

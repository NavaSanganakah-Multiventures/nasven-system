#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Automated Continuous Background Synchronization Daemon
# Syncs Primary VPS -> Target VPS every 5 minutes automatically (via cron)
# Monorepo layout: repo root contains backend/ and infrastructure/
# ==============================================================================

set -euo pipefail

if [ -z "${1:-}" ]; then
    echo "Usage: bash infrastructure/scripts/vps-cron-sync.sh <TARGET_VPS_IP> [TARGET_USER] [TARGET_PORT]"
    exit 1
fi

TARGET_IP="$1"
TARGET_USER="${2:-ubuntu}"
TARGET_PORT="${3:-22}"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

# Fast Lock to prevent concurrent cron executions
LOCKFILE="/tmp/nasven_cron_sync.lock"
if [ -f "$LOCKFILE" ]; then
    # Check if lock file is older than 15 minutes (stale)
    if [ $(( $(date +%s) - $(stat -c %Y "$LOCKFILE") )) -gt 900 ]; then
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
if ! sudo -u postgres pg_dump -d nasven_db --clean --if-exists --no-owner --no-acl 2>/dev/null | gzip > "$DUMP_FILE"; then
    echo "[CRON-SYNC] [ERROR] Local pg_dump failed. Aborting this cycle."
    rm -f "$DUMP_FILE"
    exit 1
fi

if scp -P "$TARGET_PORT" -q "$DUMP_FILE" "$TARGET_USER@$TARGET_IP:/tmp/" 2>/dev/null; then
    if ! ssh -p "$TARGET_PORT" -q "$TARGET_USER@$TARGET_IP" "
        set -e
        if ! sudo -u postgres psql -tAc 'SELECT 1 FROM pg_database WHERE datname = '\''nasven_db'\''' | grep -q 1; then
            sudo -u postgres psql -c 'CREATE DATABASE nasven_db OWNER nasven_user'
        fi
        gunzip -c /tmp/nasven_db_cron.sql.gz | sudo -u postgres psql -d nasven_db -v ON_ERROR_STOP=1
        rm -f /tmp/nasven_db_cron.sql.gz
    "; then
        echo "[CRON-SYNC] [ERROR] Remote database import failed. Storage sync skipped this cycle."
        rm -f "$DUMP_FILE"
        exit 1
    fi
else
    echo "[CRON-SYNC] [ERROR] scp transfer to $TARGET_IP failed. Aborting this cycle."
    rm -f "$DUMP_FILE"
    exit 1
fi
rm -f "$DUMP_FILE"

# 2. Incremental Storage Vault Sync
if [ -d "/var/nasven/storage" ]; then
    rsync -azq -e "ssh -p $TARGET_PORT" /var/nasven/storage/ "$TARGET_USER@$TARGET_IP:/var/nasven/storage/" 2>/dev/null || echo "[CRON-SYNC] [WARN] Storage rsync failed (retry next cycle)."
fi

echo "[CRON-SYNC] Background sync cycle completed successfully at $(date)."
#!/bin/bash
# NASVEN Automated PostgreSQL Dump & Cloudflare R2 Sync
set -euo pipefail

BACKUP_DIR="/var/nasven/backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DUMP_FILE="${BACKUP_DIR}/nasven_db_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

echo "[INFO] Starting PostgreSQL backup: ${DUMP_FILE}"
pg_dump -U nasven_user -h 127.0.0.1 nasven_db | gzip > "${DUMP_FILE}"

# Sync to Cloudflare R2 bucket
if command -v rclone &> /dev/null; then
    echo "[INFO] Syncing to Cloudflare R2..."
    rclone copy "${DUMP_FILE}" r2:nasven-backups/database/
fi

# Retain last 7 days locally
find "${BACKUP_DIR}" -type f -name "*.sql.gz" -mtime +7 -delete
echo "[SUCCESS] Backup complete."


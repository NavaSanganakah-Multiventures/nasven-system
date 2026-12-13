#!/bin/bash
# NASVEN Automated PostgreSQL Dump & Cloudflare R2 Sync (ENCRYPTED upload)
#
# Audit 2026-12-13: this script previously uploaded a PLAINTEXT pg_dump to
# R2, contradicting Rule 11 ("encrypted and uploaded"). Dumps are now
# AES-256-CBC encrypted (PBKDF2, passphrase from BACKUP_PASSPHRASE env --
# fail-fast when unset) before any upload. Restore:
#   openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASSPHRASE \
#     -in nasven_db_<ts>.sql.gz.enc | gunzip > dump.sql
# Note: production DB is external Neon; the primary encrypted engine is
# nasven-backup-engine.sh. This script remains for the local-PG profile.
set -euo pipefail

if [ -z "${BACKUP_PASSPHRASE:-}" ]; then
  echo "[FATAL] BACKUP_PASSPHRASE is not set — refusing to upload an unencrypted dump." >&2
  exit 1
fi

BACKUP_DIR="/var/nasven/backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DUMP_FILE="${BACKUP_DIR}/nasven_db_${TIMESTAMP}.sql.gz.enc"

mkdir -p "${BACKUP_DIR}"

echo "[INFO] Starting encrypted PostgreSQL backup: ${DUMP_FILE}"
pg_dump -U nasven_user -h 127.0.0.1 nasven_db | gzip \
  | openssl enc -aes-256-cbc -salt -pbkdf2 -pass env:BACKUP_PASSPHRASE -out "${DUMP_FILE}"

# Sync to Cloudflare R2 bucket (ciphertext only)
if command -v rclone &> /dev/null; then
    echo "[INFO] Syncing encrypted backup to Cloudflare R2..."
    rclone copy "${DUMP_FILE}" r2:nasven-backups/database/
fi

# Retain last 7 days locally (encrypted artifacts)
find "${BACKUP_DIR}" -type f -name "*.sql.gz.enc" -mtime +7 -delete
echo "[SUCCESS] Encrypted backup complete."

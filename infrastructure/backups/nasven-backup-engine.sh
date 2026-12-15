#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Sovereign Enterprise Encrypted Backup Engine (AES-256-CBC + PBKDF2)
# Atomic Database Dump + Dual-Zone Storage + SSL & Secrets + Off-Site Vault
# ==============================================================================

set -euo pipefail

BACKUP_DIR="${NASVEN_BACKUP_DIR:-/var/nasven/backups}"
STORAGE_DIR="${NASVEN_STORAGE_DIR:-/var/nasven/storage}"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
# mktemp -d (0700, unpredictable) instead of a predictable /tmp path — the
# staging dir holds plaintext dumps + a .env copy (audit 2026-12-13).
TEMP_DIR="$(mktemp -d /tmp/nasven_backup_XXXXXXXX)"
SNAPSHOT_NAME="nasven_snapshot_${TIMESTAMP}"
BUNDLE_FILE="${BACKUP_DIR}/${SNAPSHOT_NAME}.tar"
STATUS_FILE="${BACKUP_DIR}/last_backup.json"

# Resolve Encryption Passphrase (from env or VPS .env)
PASSPHRASE="${BACKUP_PASSPHRASE:-}"
if [ -z "$PASSPHRASE" ] && [ -f "${APP_DIR}/.env" ]; then
    PASSPHRASE=$(grep -E '^BACKUP_PASSPHRASE=' "${APP_DIR}/.env" | cut -d '=' -f2- | tr -d '"' | tr -d "'" || true)
fi
export BACKUP_PASSPHRASE="$PASSPHRASE"
if [ -z "$PASSPHRASE" ]; then
    # SECURITY: never fall back to a hardcoded key. A constant in this repository
    # is not a secret - anyone holding the R2 bucket could decrypt the database.
    echo "🚨 [FATAL] BACKUP_PASSPHRASE is not set (environment or ${APP_DIR}/.env)."
    echo "    Refusing to write a weakly-encrypted snapshot."
    echo "    Fix: echo \"BACKUP_PASSPHRASE=\$(openssl rand -base64 32)\" >> ${APP_DIR}/.env"
    exit 1
fi

echo "=================================================================="
echo "NASVEN SOVEREIGN ENCRYPTED BACKUP ENGINE"
echo "Timestamp: $TIMESTAMP"
echo "Backup Directory: $BACKUP_DIR"
echo "=================================================================="

mkdir -p "$BACKUP_DIR" "$TEMP_DIR"

# Cleanup trap
cleanup() {
    rm -rf "$TEMP_DIR"
}
trap cleanup EXIT

# 1. Atomic PostgreSQL Database Dump
# Two deployment models exist in this repo:
#   docker-compose.yml -> postgres:17-alpine in container "nasven-postgres-db"
#   setup-vps.sh       -> host PostgreSQL cluster
# Dumping the wrong one produces an empty file, so detect first.
echo -e "\n[1/5] Dumping PostgreSQL Database (nasven_db)..."
DB_DUMP_RAW="${TEMP_DIR}/nasven_db.sql.gz"
GLOBALS_DUMP_RAW="${TEMP_DIR}/globals.sql.gz"
PG_CONTAINER="${NASVEN_PG_CONTAINER:-nasven-postgres-db}"
if command -v docker &> /dev/null && docker ps --format '{{.Names}}' 2>/dev/null | grep -qx "$PG_CONTAINER"; then
    echo "• Deployment model: Docker Compose (container $PG_CONTAINER)"
    docker exec "$PG_CONTAINER" pg_dumpall -U nasven_user --globals-only | gzip -9 > "$GLOBALS_DUMP_RAW"
    docker exec "$PG_CONTAINER" pg_dump -U nasven_user -d nasven_db --clean --if-exists --no-owner --no-acl | gzip -9 > "$DB_DUMP_RAW"
else
    echo "• Deployment model: host PostgreSQL"
    sudo -u postgres pg_dumpall --globals-only | gzip -9 > "$GLOBALS_DUMP_RAW"
    sudo -u postgres pg_dump -d nasven_db --clean --if-exists --no-owner --no-acl | gzip -9 > "$DB_DUMP_RAW"
fi
if [ ! -s "$DB_DUMP_RAW" ]; then
    echo "🚨 [FATAL] Database dump is empty - aborting before an empty snapshot is stored."
    exit 1
fi
DB_SIZE=$(du -h "$DB_DUMP_RAW" | cut -f1)
echo "✓ Database dump complete ($DB_SIZE) + roles/globals captured"

# 2. Archive Dual-Zone Storage Vault (/var/nasven/storage)
echo -e "\n[2/5] Archiving Dual-Zone Storage Vault..."
STORAGE_TAR_RAW="${TEMP_DIR}/storage_vault.tar.gz"
# Under Compose the media vault lives in the nasven_media_vault volume,
# NOT in /var/nasven/storage - backing up only the path loses every upload.
if command -v docker &> /dev/null && docker volume ls -q 2>/dev/null | grep -qx "${NASVEN_MEDIA_VOLUME:-nasven_media_vault}"; then
    echo "• Source: docker volume ${NASVEN_MEDIA_VOLUME:-nasven_media_vault}"
    docker run --rm -v "${NASVEN_MEDIA_VOLUME:-nasven_media_vault}":/src:ro -v "${TEMP_DIR}":/out alpine:3 \
        tar -czf /out/storage_vault.tar.gz -C /src .
    STORAGE_SIZE=$(du -h "$STORAGE_TAR_RAW" | cut -f1)
    echo "✓ Storage archive complete ($STORAGE_SIZE)"
elif [ -d "$STORAGE_DIR" ]; then
    tar -czf "$STORAGE_TAR_RAW" -C "$(dirname "$STORAGE_DIR")" "$(basename "$STORAGE_DIR")"
    STORAGE_SIZE=$(du -h "$STORAGE_TAR_RAW" | cut -f1)
    echo "✓ Storage archive complete ($STORAGE_SIZE)"
else
    tar -czf "$STORAGE_TAR_RAW" --files-from /dev/null
    echo "⚠ Storage directory not found, created empty archive"
fi

# 3. Archive System Metadata, SSL & Secrets (.env + /etc/ssl/nasven)
echo -e "\n[3/5] Archiving System Secrets & SSL Certificates..."
META_TAR_RAW="${TEMP_DIR}/system_meta.tar.gz"
mkdir -p "${TEMP_DIR}/meta"
if [ -f "${APP_DIR}/.env" ]; then
    cp "${APP_DIR}/.env" "${TEMP_DIR}/meta/vps.env"
fi
if [ -d "/etc/ssl/nasven" ]; then
    sudo cp -r /etc/ssl/nasven "${TEMP_DIR}/meta/ssl" 2>/dev/null || true
fi
tar -czf "$META_TAR_RAW" -C "${TEMP_DIR}/meta" .
echo "✓ System metadata archived"

# 4. AES-256-CBC Encryption with PBKDF2 (100,000 Iterations)
echo -e "\n[4/5] Encrypting Archives with Military-Grade AES-256..."
openssl enc -aes-256-cbc -salt -pbkdf2 -iter 100000 \
    -in "$DB_DUMP_RAW" -out "${TEMP_DIR}/database.sql.gz.enc" \
    -pass env:BACKUP_PASSPHRASE

# Roles/globals: without this member a fresh VPS has no nasven_user and the
# restore cannot create or own the database.
openssl enc -aes-256-cbc -salt -pbkdf2 -iter 100000 \
    -in "$GLOBALS_DUMP_RAW" -out "${TEMP_DIR}/globals.sql.gz.enc" \
    -pass env:BACKUP_PASSPHRASE

openssl enc -aes-256-cbc -salt -pbkdf2 -iter 100000 \
    -in "$STORAGE_TAR_RAW" -out "${TEMP_DIR}/storage.tar.gz.enc" \
    -pass env:BACKUP_PASSPHRASE

openssl enc -aes-256-cbc -salt -pbkdf2 -iter 100000 \
    -in "$META_TAR_RAW" -out "${TEMP_DIR}/meta.tar.gz.enc" \
    -pass env:BACKUP_PASSPHRASE

# Generate Manifest
DB_SHA256=$(sha256sum "${TEMP_DIR}/database.sql.gz.enc" | cut -d ' ' -f1)
GLOBALS_SHA256=$(sha256sum "${TEMP_DIR}/globals.sql.gz.enc" | cut -d ' ' -f1)
STORAGE_SHA256=$(sha256sum "${TEMP_DIR}/storage.tar.gz.enc" | cut -d ' ' -f1)
META_SHA256=$(sha256sum "${TEMP_DIR}/meta.tar.gz.enc" | cut -d ' ' -f1)

cat <<EOF > "${TEMP_DIR}/manifest.json"
{
  "brand": "NASVEN",
  "company": "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED",
  "snapshotName": "${SNAPSHOT_NAME}",
  "timestamp": "${TIMESTAMP}",
  "encryption": "AES-256-CBC-PBKDF2-100K",
  "files": {
    "database": { "file": "database.sql.gz.enc", "sha256": "${DB_SHA256}" },
    "globals": { "file": "globals.sql.gz.enc", "sha256": "${GLOBALS_SHA256}" },
    "storage": { "file": "storage.tar.gz.enc", "sha256": "${STORAGE_SHA256}" },
    "metadata": { "file": "meta.tar.gz.enc", "sha256": "${META_SHA256}" }
  }
}
EOF

# Package into final unified Snapshot Bundle
tar -cf "$BUNDLE_FILE" -C "$TEMP_DIR" manifest.json database.sql.gz.enc globals.sql.gz.enc storage.tar.gz.enc meta.tar.gz.enc
BUNDLE_SIZE=$(du -h "$BUNDLE_FILE" | cut -f1)
echo "✓ Snapshot bundle created: $BUNDLE_FILE ($BUNDLE_SIZE)"

# 5. Off-Site Cloud Vault Sync (Cloudflare R2 via rclone)
echo -e "\n[5/5] Syncing to Off-Site Cloud Vault (Cloudflare R2)..."
R2_SYNCED="false"
if command -v rclone &> /dev/null; then
    if rclone listremotes | grep -q "^r2:"; then
        rclone copy "$BUNDLE_FILE" r2:nasven-backups/snapshots/
        R2_SYNCED="true"
        echo "✓ Successfully synced snapshot to Cloudflare R2 bucket: nasven-backups"
    else
        echo "ℹ R2 remote not configured in rclone. Snapshot preserved in local vault."
    fi
else
    echo "ℹ rclone not installed. Snapshot preserved in local vault."
fi

# Local Retention Policy: Retain last 7 snapshots locally
find "$BACKUP_DIR" -maxdepth 1 -name "nasven_snapshot_*.tar" -type f | sort -r | tail -n +8 | xargs -r rm -f

# Write Public Status File for API and Admin Console
cat <<EOF > "$STATUS_FILE"
{
  "success": true,
  "snapshotName": "${SNAPSHOT_NAME}",
  "timestamp": "$(date -u +"%Y-%m-%dT%H:%M:%SZ")",
  "bundleFile": "${BUNDLE_FILE}",
  "size": "${BUNDLE_SIZE}",
  "encryption": "AES-256-CBC",
  "r2Synced": ${R2_SYNCED},
  "databaseSha256": "${DB_SHA256}",
  "storageSha256": "${STORAGE_SHA256}"
}
EOF
chmod 644 "$STATUS_FILE"

echo -e "\n=================================================================="
echo "🎉 SOVEREIGN ENCRYPTED BACKUP COMPLETED SUCCESSFULLY!"
echo "Snapshot: $BUNDLE_FILE"
echo "Status:   $STATUS_FILE"
echo "=================================================================="

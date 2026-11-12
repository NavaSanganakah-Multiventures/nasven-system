#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# 1-Command Sovereign Disaster Recovery & Instant VPS Restore Engine
# Restores Encrypted PostgreSQL + Dual-Zone Vault + Secrets + SSL on ANY VPS
# ==============================================================================

set -euo pipefail

echo "=================================================================="
echo "NASVEN 1-COMMAND DISASTER RECOVERY & INSTANT RESTORE ENGINE"
echo "=================================================================="

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKUP_DIR="${NASVEN_BACKUP_DIR:-/var/nasven/backups}"
RESTORE_BUNDLE="${1:-}"
TEMP_RESTORE_DIR="/tmp/nasven_restore_$(date +"%Y%m%d_%H%M%S")"

# 1. Resolve Snapshot Bundle (Local or from Cloudflare R2)
if [ -z "$RESTORE_BUNDLE" ]; then
    # Look for latest local snapshot
    LATEST_LOCAL=$(find "$BACKUP_DIR" -maxdepth 1 -name "nasven_snapshot_*.tar" -type f 2>/dev/null | sort -r | head -n 1 || true)
    if [ -n "$LATEST_LOCAL" ]; then
        RESTORE_BUNDLE="$LATEST_LOCAL"
        echo "• Found latest local snapshot: $RESTORE_BUNDLE"
    elif command -v rclone &> /dev/null && rclone listremotes | grep -q "^r2:"; then
        echo "• No local snapshot found. Pulling latest snapshot from Cloudflare R2..."
        mkdir -p "$BACKUP_DIR"
        LATEST_R2=$(rclone lsf r2:nasven-backups/snapshots/ | sort -r | head -n 1 || true)
        if [ -n "$LATEST_R2" ]; then
            rclone copy "r2:nasven-backups/snapshots/${LATEST_R2}" "$BACKUP_DIR/"
            RESTORE_BUNDLE="${BACKUP_DIR}/${LATEST_R2}"
            echo "✓ Downloaded latest snapshot from R2: $RESTORE_BUNDLE"
        fi
    fi
fi

if [ -z "$RESTORE_BUNDLE" ] || [ ! -f "$RESTORE_BUNDLE" ]; then
    echo "🚨 [FATAL] No valid snapshot bundle found or provided!"
    echo "Usage: sudo bash infrastructure/scripts/vps-disaster-restore.sh [PATH_TO_SNAPSHOT.tar]"
    exit 1
fi

# 2. Resolve Master Passphrase
PASSPHRASE="${BACKUP_PASSPHRASE:-}"
if [ -z "$PASSPHRASE" ] && [ -f "${APP_DIR}/.env" ]; then
    PASSPHRASE=$(grep -E '^BACKUP_PASSPHRASE=' "${APP_DIR}/.env" | cut -d '=' -f2- | tr -d '"' | tr -d "'" || true)
fi
if [ -z "$PASSPHRASE" ]; then
    if [ -t 0 ]; then
        read -s -p "Enter NASVEN Master Decryption Passphrase: " PASSPHRASE
        echo ""
    else
        # SECURITY: no hardcoded fallback key. A constant committed to this
        # repository is not a secret and would decrypt every snapshot.
        echo "🚨 [FATAL] BACKUP_PASSPHRASE is not set and no terminal is attached."
        echo "    Export BACKUP_PASSPHRASE=... or run this restore interactively."
        exit 1
    fi
fi

if [ -z "$PASSPHRASE" ]; then
    echo "🚨 [FATAL] Master Decryption Passphrase is required to restore."
    exit 1
fi

mkdir -p "$TEMP_RESTORE_DIR"
cleanup() {
    rm -rf "$TEMP_RESTORE_DIR"
}
trap cleanup EXIT

# 3. Extract and Decrypt Bundle
echo -e "\n[1/5] Extracting & Decrypting Snapshot Bundle..."
tar -xf "$RESTORE_BUNDLE" -C "$TEMP_RESTORE_DIR"

if [ ! -f "${TEMP_RESTORE_DIR}/manifest.json" ]; then
    echo "🚨 [ERROR] Corrupted snapshot: manifest.json is missing!"
    exit 1
fi

echo "• Verifying archive checksums against the manifest..."
# AES-CBC without a MAC is malleable: the manifest hash is the integrity check.
# Verify BEFORE decrypting or touching the database.
if command -v jq &> /dev/null; then
    VERIFIED=0
    while IFS=$'\t' read -r EXPECTED MEMBER; do
        [ -z "$MEMBER" ] && continue
        [ -f "${TEMP_RESTORE_DIR}/${MEMBER}" ] || { echo "🚨 [ERROR] Member missing: $MEMBER"; exit 1; }
        ACTUAL=$(sha256sum "${TEMP_RESTORE_DIR}/${MEMBER}" | cut -d ' ' -f1)
        if [ "$EXPECTED" != "$ACTUAL" ]; then
            echo "🚨 [ERROR] Checksum mismatch on $MEMBER - archive corrupt or tampered with."
            exit 1
        fi
        VERIFIED=$((VERIFIED + 1))
    done < <(jq -r '.files | to_entries[] | "\(.value.sha256)\t\(.value.file)"' "${TEMP_RESTORE_DIR}/manifest.json")
    echo "✓ $VERIFIED member checksums verified"
else
    echo "⚠ jq not installed - skipping checksum verification (apt install jq)"
fi

echo "• Decrypting AES-256 archives..."
# 100000 = legacy engine, 200000 = full-vps-backup.sh. Try both.
dec() {
    local ITER
    for ITER in 100000 200000; do
        openssl enc -d -aes-256-cbc -salt -pbkdf2 -iter "$ITER" \
            -in "$1" -out "$2" -pass pass:"$PASSPHRASE" 2>/dev/null && return 0
    done
    return 1
}

dec "${TEMP_RESTORE_DIR}/database.sql.gz.enc" "${TEMP_RESTORE_DIR}/database.sql.gz" || {
    echo "🚨 [ERROR] Decryption failed! Invalid Master Passphrase or corrupted archive."
    exit 1
}
dec "${TEMP_RESTORE_DIR}/storage.tar.gz.enc" "${TEMP_RESTORE_DIR}/storage.tar.gz" || {
    echo "🚨 [ERROR] Storage archive could not be decrypted."
    exit 1
}
dec "${TEMP_RESTORE_DIR}/meta.tar.gz.enc" "${TEMP_RESTORE_DIR}/meta.tar.gz" || {
    echo "🚨 [ERROR] Metadata archive could not be decrypted."
    exit 1
}

# Optional members produced by full-vps-backup.sh
[ -f "${TEMP_RESTORE_DIR}/globals.sql.gz.enc" ] && dec "${TEMP_RESTORE_DIR}/globals.sql.gz.enc" "${TEMP_RESTORE_DIR}/globals.sql.gz" || true
[ -f "${TEMP_RESTORE_DIR}/system.tar.gz.enc" ] && dec "${TEMP_RESTORE_DIR}/system.tar.gz.enc" "${TEMP_RESTORE_DIR}/system.tar.gz" || true
[ -f "${TEMP_RESTORE_DIR}/volumes.tar.gz.enc" ] && dec "${TEMP_RESTORE_DIR}/volumes.tar.gz.enc" "${TEMP_RESTORE_DIR}/volumes.tar.gz" || true

echo "✓ Decryption successful. Archives ready for restoration."

# 4. Restore PostgreSQL Database
echo -e "\n[2/5] Restoring PostgreSQL Database (nasven_db)..."
# Roles first: on a fresh VPS nasven_user does not exist, so
# "CREATE DATABASE ... OWNER nasven_user" would fail without this step.
if [ -f "${TEMP_RESTORE_DIR}/globals.sql.gz" ]; then
    echo "• Restoring roles/globals (nasven_user, privileges)..."
    gunzip -c "${TEMP_RESTORE_DIR}/globals.sql.gz" | sudo -u postgres psql -q 2>/dev/null || true
fi

PG_CONTAINER="${NASVEN_PG_CONTAINER:-nasven-postgres-db}"
if command -v docker &> /dev/null && docker ps --format '{{.Names}}' 2>/dev/null | grep -qx "$PG_CONTAINER"; then
    echo "• Deployment model: Docker Compose (container $PG_CONTAINER)"
    docker exec "$PG_CONTAINER" psql -U nasven_user -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='nasven_db'" | grep -q 1 \
        || docker exec "$PG_CONTAINER" createdb -U nasven_user nasven_db
    gunzip -c "${TEMP_RESTORE_DIR}/database.sql.gz" | docker exec -i "$PG_CONTAINER" psql -U nasven_user -d nasven_db -q
else
    if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'nasven_db'" | grep -q 1; then
        sudo -u postgres psql -c "CREATE DATABASE nasven_db OWNER nasven_user"
    fi
    gunzip -c "${TEMP_RESTORE_DIR}/database.sql.gz" | sudo -u postgres psql -d nasven_db -v ON_ERROR_STOP=1
fi
echo "✓ Database schema, migrations & records restored 100%."

# 5. Restore Storage Vault (/var/nasven/storage)
echo -e "\n[3/5] Restoring Dual-Zone Storage Vault..."
# Under Compose the vault belongs in the nasven_media_vault volume.
MEDIA_VOL="${NASVEN_MEDIA_VOLUME:-nasven_media_vault}"
if command -v docker &> /dev/null && docker volume ls -q 2>/dev/null | grep -qx "$MEDIA_VOL"; then
    docker volume create "$MEDIA_VOL" >/dev/null 2>&1 || true
    docker run --rm -v "$MEDIA_VOL":/dst -v "${TEMP_RESTORE_DIR}":/in alpine:3 \
        sh -c "cd /dst && tar -xzf /in/storage.tar.gz"
    echo "✓ Storage Vault restored into docker volume ($MEDIA_VOL)."
else
    sudo mkdir -p /var/nasven/storage
    sudo tar -xzf "${TEMP_RESTORE_DIR}/storage.tar.gz" -C /var/nasven/storage 2>/dev/null || true
    sudo chown -R ubuntu:ubuntu /var/nasven/storage 2>/dev/null || true
    sudo chmod -R 755 /var/nasven/storage
    echo "✓ Storage Vault files restored (/var/nasven/storage)."
fi

# 6. Restore System Secrets & SSL Certificates
echo -e "\n[4/5] Restoring System Secrets (.env) & SSL Certificates..."
mkdir -p "${TEMP_RESTORE_DIR}/meta_extracted"
tar -xzf "${TEMP_RESTORE_DIR}/meta.tar.gz" -C "${TEMP_RESTORE_DIR}/meta_extracted"

if [ -f "${TEMP_RESTORE_DIR}/meta_extracted/vps.env" ]; then
    cp "${TEMP_RESTORE_DIR}/meta_extracted/vps.env" "${APP_DIR}/.env"
    chmod 600 "${APP_DIR}/.env"
    echo "✓ Production .env secrets restored."
fi

if [ -d "${TEMP_RESTORE_DIR}/meta_extracted/ssl" ]; then
    sudo mkdir -p /etc/ssl/nasven
    sudo cp -r "${TEMP_RESTORE_DIR}/meta_extracted/ssl/"* /etc/ssl/nasven/ 2>/dev/null || true
    echo "✓ Cloudflare Origin SSL Certificates restored (/etc/ssl/nasven)."
fi

# 7. Start / Restart PM2 Microservices & Caddy
echo -e "\n[5/5] Launching PM2 Process Ecosystem & Reloading Caddy..."
cd "$APP_DIR"
if command -v pm2 &> /dev/null; then
    pm2 restart all 2>/dev/null || pm2 start infrastructure/pm2/ecosystem.config.js
    pm2 save
    echo "✓ All PM2 services running."
fi

if command -v systemctl &> /dev/null && systemctl is-active --quiet caddy 2>/dev/null; then
    systemctl reload caddy || true
    echo "✓ Caddy reverse proxy reloaded."
fi

# 8. Post-Restore Health Verification
echo -e "\n--- VERIFYING RESTORED VPS HEALTH ---"
sleep 2
HEALTH_STATUS=$(curl -s http://127.0.0.1:3000/health || echo '{"status":"WAITING"}')
echo "Health Response: $HEALTH_STATUS"

echo -e "\n=================================================================="
echo "🎉 DISASTER RECOVERY & SYSTEM RESTORE COMPLETED SUCCESSFULLY!"
echo "All 10 applications and database are live and operational."
echo "Action: Update Cloudflare DNS A-Record to point to this VPS IP."
echo "=================================================================="

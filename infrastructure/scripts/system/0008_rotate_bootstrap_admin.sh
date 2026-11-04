#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0008: Bootstrap Admin Credential Re-Hardening (RUNS ONCE)
#
# Migration 0023 locks every account that still uses the repo-committed
# bootstrap hash. This script then rotates the master admin password to a
# cryptographically random per-VPS value and stores it only in the VPS .env.
# Demo/corporate accounts are locked unconditionally.
#
# This script is idempotent from the runner's perspective: it is recorded in
# system_script_executions and skipped on later deploys.
#
# Recovery after restoring a database backup onto a replacement VPS:
# the restored system_script_executions row makes run-scripts.sh skip this
# script while the new VPS .env has no MASTER_ADMIN_PASSWORD. Run it manually:
#   bash infrastructure/scripts/system/0008_rotate_bootstrap_admin.sh
# It will generate a new password, update the restored DB, and write it to .env.
# ==============================================================================

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
ENV_FILE="$APP_DIR/.env"
DB_NAME="nasven_db"
DEFAULT_MASTER_ADMIN_EMAIL="dheetantra@nasven.com"
BOOTSTRAP_HASH='$2b$12$8X5.9nNzjX6Cr4z4iFiGIeMu1/GuPcsDK6fIMDW2RoGiU/Cfua9bO'

if [ ! -f "$ENV_FILE" ]; then
    echo "[ERROR] $ENV_FILE not found. Run infrastructure/scripts/setup-vps.sh first."
    exit 1
fi

MASTER_ADMIN_EMAIL="$(grep -E '^MASTER_ADMIN_EMAIL=' "$ENV_FILE" | cut -d= -f2- || true)"
MASTER_ADMIN_EMAIL="${MASTER_ADMIN_EMAIL:-$DEFAULT_MASTER_ADMIN_EMAIL}"
ENV_PASSWORD="$(grep -E '^MASTER_ADMIN_PASSWORD=' "$ENV_FILE" | cut -d= -f2- || true)"

echo "=================================================================="
echo "[SYSTEM-0008] VERIFYING MASTER ADMIN CREDENTIALS"
echo "=================================================================="

CURRENT_HASH="$(sudo -u postgres psql -t -A -d "$DB_NAME" -v ON_ERROR_STOP=1 \
    -v email="$MASTER_ADMIN_EMAIL" <<'SQL'
SELECT password_hash FROM users WHERE email = :'email';
SQL
)"
CURRENT_HASH="$(echo "$CURRENT_HASH" | tr -d '[:space:]')"

if [ -z "$CURRENT_HASH" ]; then
    echo "[ERROR] Master admin account '$MASTER_ADMIN_EMAIL' not found. Aborting."
    exit 1
fi

NEEDS_ROTATION=0

# Quoted expansions are literal in [[ ]]; only the LOCKED_ACCOUNT_ prefix is
# treated as a glob. This detects both the migration placeholder and the exact
# repo-committed bootstrap hash.
if [ "$CURRENT_HASH" = "$BOOTSTRAP_HASH" ] || [[ "$CURRENT_HASH" == LOCKED_ACCOUNT_* ]]; then
    NEEDS_ROTATION=1
fi

if [ -z "$ENV_PASSWORD" ]; then
    NEEDS_ROTATION=1
elif [ "$NEEDS_ROTATION" -eq 0 ]; then
    # Verify that the password stored in .env actually matches the database.
    PASSWORD_MATCH="$(sudo -u postgres psql -t -A -d "$DB_NAME" -v ON_ERROR_STOP=1 \
        -v email="$MASTER_ADMIN_EMAIL" -v pass="$ENV_PASSWORD" <<'SQL'
SELECT (password_hash = crypt(:'pass', password_hash))::text
FROM users
WHERE email = :'email';
SQL
    )"
    PASSWORD_MATCH="$(echo "$PASSWORD_MATCH" | tr -d '[:space:]')"
    if [ "$PASSWORD_MATCH" != "t" ]; then
        NEEDS_ROTATION=1
    fi
fi

if [ "$NEEDS_ROTATION" -eq 1 ]; then
    MASTER_ADMIN_PASS="$(openssl rand -base64 18 | tr -dc 'A-Za-z0-9' | cut -c1-20)"
    if [ -z "$MASTER_ADMIN_PASS" ]; then
        echo "[ERROR] Failed to generate a secure password. Aborting."
        exit 1
    fi

    sudo -u postgres psql -d "$DB_NAME" -v ON_ERROR_STOP=1 \
        -v email="$MASTER_ADMIN_EMAIL" -v pass="$MASTER_ADMIN_PASS" <<'SQL'
UPDATE users
SET password_hash = crypt(:'pass', gen_salt('bf', 12)),
    is_verified = TRUE
WHERE email = :'email';
SQL

    if grep -q '^MASTER_ADMIN_EMAIL=' "$ENV_FILE"; then
        sed -i "s|^MASTER_ADMIN_EMAIL=.*|MASTER_ADMIN_EMAIL=$MASTER_ADMIN_EMAIL|" "$ENV_FILE"
    else
        echo "MASTER_ADMIN_EMAIL=$MASTER_ADMIN_EMAIL" >> "$ENV_FILE"
    fi

    if grep -q '^MASTER_ADMIN_PASSWORD=' "$ENV_FILE"; then
        sed -i "s|^MASTER_ADMIN_PASSWORD=.*|MASTER_ADMIN_PASSWORD=$MASTER_ADMIN_PASS|" "$ENV_FILE"
    else
        echo "MASTER_ADMIN_PASSWORD=$MASTER_ADMIN_PASS" >> "$ENV_FILE"
    fi

    chmod 600 "$ENV_FILE"
    echo "[SYSTEM-0008] Master admin password rotated and stored in $ENV_FILE."
else
    sudo -u postgres psql -d "$DB_NAME" -v ON_ERROR_STOP=1 \
        -v email="$MASTER_ADMIN_EMAIL" <<'SQL'
UPDATE users SET is_verified = TRUE WHERE email = :'email';
SQL
    echo "[SYSTEM-0008] Master admin password already rotated; no change needed."
fi

# Lock demo/corporate seed accounts unconditionally. A non-bcrypt placeholder
# can never match a login because password_hash is NOT NULL.
sudo -u postgres psql -d "$DB_NAME" -v ON_ERROR_STOP=1 <<'SQL'
UPDATE users
SET password_hash = 'LOCKED_ACCOUNT_' || gen_random_uuid()::text,
    is_verified = FALSE
WHERE email IN ('info@navasanganakah.com', 'student.demo@nasven.com');
SQL

echo "[SYSTEM-0008] Demo/corporate accounts locked."
echo "[SYSTEM-0008] COMPLETE."

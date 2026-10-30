#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0006: Master Admin Credential Hardening (RUNS STRICTLY ONCE)
#
# SECURITY: Migration 0010 seeds a well-known bootstrap password for CI/tests.
# This run-once script replaces it on production with a cryptographically
# random per-VPS password (bcrypt via pgcrypto), locks the demo/corporate
# accounts, and stores the new password in the repo-root .env.
# Tracked by run-scripts.sh in system_script_executions (never re-runs).
# ==============================================================================

set -euo pipefail

echo "=================================================================="
echo "[SYSTEM-0006] ROTATING MASTER ADMIN CREDENTIALS TO RANDOM VALUES"
echo "=================================================================="

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
ENV_FILE="$APP_DIR/.env"

if [ ! -f "$ENV_FILE" ]; then
    echo "[ERROR] $ENV_FILE not found. Run infrastructure/scripts/setup-vps.sh first."
    exit 1
fi

# 1. Generate cryptographically random master password (alphanumeric only)
MASTER_ADMIN_PASS=$(openssl rand -base64 18 | tr -dc 'A-Za-z0-9' | cut -c1-20)
if [ -z "$MASTER_ADMIN_PASS" ]; then
    echo "[ERROR] Failed to generate a secure password."
    exit 1
fi

# 2. Update master admin hash in PostgreSQL (pgcrypto bcrypt, 12 rounds)
echo "[SYSTEM-0006] Updating master admin password hash in nasven_db..."
sudo -u postgres psql -d nasven_db -v ON_ERROR_STOP=1 -c "UPDATE users SET password_hash = crypt('$MASTER_ADMIN_PASS', gen_salt('bf', 12)), is_verified = TRUE WHERE email = 'dheetantra@nasven.com';"

# 3. Lock demo/corporate accounts so no repo-committed password remains active.
# (password_hash is NOT NULL — a non-bcrypt placeholder can never match a login)
sudo -u postgres psql -d nasven_db -v ON_ERROR_STOP=1 -c "UPDATE users SET password_hash = 'LOCKED_ACCOUNT_' || gen_random_uuid()::text, is_verified = FALSE WHERE email IN ('info@navasanganakah.com', 'student.demo@nasven.com');"

# 4. Persist credentials in .env (never in git — .env is gitignored)
if grep -q "^MASTER_ADMIN_EMAIL=" "$ENV_FILE"; then
    sed -i "s/^MASTER_ADMIN_EMAIL=.*/MASTER_ADMIN_EMAIL=dheetantra@nasven.com/" "$ENV_FILE"
else
    echo "MASTER_ADMIN_EMAIL=dheetantra@nasven.com" >> "$ENV_FILE"
fi
if grep -q "^MASTER_ADMIN_PASSWORD=" "$ENV_FILE"; then
    sed -i "s/^MASTER_ADMIN_PASSWORD=.*/MASTER_ADMIN_PASSWORD=$MASTER_ADMIN_PASS/" "$ENV_FILE"
else
    echo "MASTER_ADMIN_PASSWORD=$MASTER_ADMIN_PASS" >> "$ENV_FILE"
fi
chmod 600 "$ENV_FILE"

echo "=================================================================="
echo "[SYSTEM-0006] COMPLETE: Master admin password rotated per-VPS."
echo "Credentials: $ENV_FILE (MASTER_ADMIN_EMAIL / MASTER_ADMIN_PASSWORD)"
echo "Demo accounts (info@navasanganakah.com, student.demo@nasven.com) locked."
echo "=================================================================="
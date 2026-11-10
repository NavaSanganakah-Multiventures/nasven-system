#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# VPS Production Initial Bootstrap Engine (STRICTLY ONE-TIME EXECUTION)
# Zero Vendor Lock-In | In-Built Local PostgreSQL | Dual Migration Protection
# Monorepo layout: backend/ | frontend/ | infrastructure/  (repo root is APP_DIR)
# ==============================================================================

set -euo pipefail

LOCK_FILE="/etc/nasven_installed.lock"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$APP_DIR"

# ------------------------------------------------------------------------------
# 1. HARD-LOCK CHECK: NEVER RERUN ON AN ALREADY PROVISIONED VPS
# ------------------------------------------------------------------------------
if [ -f "$LOCK_FILE" ]; then
    echo "=================================================================="
    echo "🚨 [SECURITY LOCK ACTIVATED] setup-vps.sh HAS ALREADY BEEN EXECUTED!"
    echo "Re-running setup-vps.sh is permanently BLOCKED to prevent data loss."
    echo "------------------------------------------------------------------"
    echo "• To apply new system/bash scripts: bash infrastructure/scripts/run-scripts.sh"
    echo "• To restart the live custom server: pm2 restart nasven-core-api"
    echo "• To check system health: curl http://127.0.0.1:3000/health"
    echo "=================================================================="
    exit 0
fi

# Also check database record if postgres is already running
if command -v psql &> /dev/null; then
    IS_INSTALLED=$(sudo -u postgres psql -t -A -d nasven_db -c "SELECT COUNT(*) FROM system_script_executions WHERE script_name = 'setup-vps.sh' AND status = 'SUCCESS';" 2>/dev/null || echo "0")
    if [ "$IS_INSTALLED" -gt 0 ]; then
        echo "=================================================================="
        echo "🚨 [DATABASE LOCK ACTIVATED] setup-vps.sh execution already recorded in database!"
        echo "Re-running is permanently blocked to safeguard your live data."
        echo "=================================================================="
        sudo touch "$LOCK_FILE" 2>/dev/null || true
        exit 0
    fi
fi

echo "=================================================================="
echo "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN"
echo "ONE-TIME VPS PRODUCTION PROVISIONING & SECURITY BOOTSTRAP"
echo "=================================================================="

# 2. Pre-flight: APT must be healthy (one broken third-party source breaks
# every later step, including NodeSource). Fail with actionable guidance.
echo -e "\n[1/9] Verifying apt repositories are healthy..."
APT_LOG="/tmp/nasven_apt_update.log"
if ! sudo apt update -qq 2>"$APT_LOG"; then
    echo "=================================================================="
    echo "🚨 [ERROR] 'apt update' failed. Usually a broken third-party repository."
    echo "   Recent errors:"
    grep -E "^E:|^W:" "$APT_LOG" | head -n 5 || true
    echo "   Find the broken source:"
    echo "     grep -Rl 'http' /etc/apt/sources.list.d/ 2>/dev/null"
    echo "   Remove it (example):"
    echo "     sudo rm -f /etc/apt/sources.list.d/github-cli.list"
    echo "   Then re-run this script."
    echo "=================================================================="
    exit 1
fi
sudo apt install -y curl wget git jq build-essential

# 3. Install Node.js 20 LTS (NodeSource) & PM2
# Ubuntu 24.04 ships nodejs v18 which "Conflicts: npm" — installing both the
# distribution nodejs AND npm together fails with "held broken packages".
# NodeSource's nodejs 20 bundles npm, so we PURGE the distribution nodejs
# first and never mix it with the Ubuntu npm package.
if ! command -v node &> /dev/null || [ "$(node -v | cut -c2- | cut -d. -f1)" -lt 20 ]; then
    echo -e "\n[2/9] Installing Node.js 20 LTS (NodeSource)..."
    echo "Purging distribution nodejs (v18 conflicts with the npm package)..."
    sudo apt purge -y nodejs nodejs-doc libnode109 2>/dev/null || true
    if ! curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -; then
        echo "[WARN] NodeSource setup failed. Falling back to distribution nodejs."
        sudo apt install -y nodejs
    else
        sudo apt install -y nodejs
    fi
fi

# NodeSource's nodejs bundles npm. Install the distribution npm package only
# as a rare fallback when node exists but npm is still missing.
if ! command -v npm &> /dev/null; then
    echo "npm missing — installing distribution npm package (fallback)..."
    if ! sudo apt install -y npm; then
        echo "[WARN] Distribution npm package could not be installed (known Ubuntu conflict)."
        echo "       NodeSource's nodejs 20 normally bundles npm — re-run the NodeSource install."
    fi
fi

NODE_MAJOR="$(node -v | cut -c2- | cut -d. -f1)"
if [ "$NODE_MAJOR" -lt 20 ]; then
    echo "=================================================================="
    echo "🚨 [ERROR] Node.js 20 LTS is required, but the VPS has $(node -v)."
    echo "   Fix manually, then re-run this script:"
    echo "   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -"
    echo "   sudo apt install -y nodejs npm"
    echo "=================================================================="
    exit 1
fi
echo "✓ Node.js $(node -v) & npm $(npm -v) ready."

if ! command -v pm2 &> /dev/null; then
    echo -e "\n[3/9] Installing PM2 Process Manager globally..."
    # Keep user PATH so sudo can resolve the npm binary
    sudo env "PATH=$PATH" npm install -g pm2
fi

# 4. Install PostgreSQL Server
if ! command -v psql &> /dev/null; then
    echo -e "\n[4/9] Installing PostgreSQL server & contrib..."
    sudo apt install -y postgresql postgresql-contrib
    sudo systemctl enable postgresql
    sudo systemctl start postgresql
fi

# Configure Internal PostgreSQL Engine (Zero External Exposure)
# Least-privilege application role: LOGIN only. NO SUPERUSER, NO CREATEDB.
echo "Configuring In-Built PostgreSQL database (nasven_user / nasven_db)..."
INTERNAL_DB_PASS=$(openssl rand -hex 24)

sudo -u postgres psql -c "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'nasven_user') THEN CREATE ROLE nasven_user WITH LOGIN PASSWORD '$INTERNAL_DB_PASS'; ELSE ALTER ROLE nasven_user WITH LOGIN PASSWORD '$INTERNAL_DB_PASS'; END IF; END \$\$;"
# Create the database only when missing (portable check-then-create pattern)
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'nasven_db'" | grep -q 1; then
    sudo -u postgres psql -c "CREATE DATABASE nasven_db OWNER nasven_user"
fi

# 5. Database Schema & Grants (fail-fast: no silent errors)
echo -e "\n[5/9] Applying PostgreSQL Core Schema & Grants..."
# Export as BOTH names: the TS migration engine's .env loader would otherwise
# pick the stale NASVEN_DB_PASSWORD from the previous run's .env file.
export PGPASSWORD="$INTERNAL_DB_PASS"
export NASVEN_DB_PASSWORD="$INTERNAL_DB_PASS"

# Extensions (uuid-ossp, pgcrypto) are applied by the postgres superuser.
# NOTE: use stdin redirect instead of psql -f — the postgres OS user cannot
# read files inside /home/<user>/ (the shell opens the file instead).
# NOTE: indexes.sql runs AFTER migrations (many of its indexes reference
# columns/tables created by migrations 0011/0012, e.g. lms_courses.visibility).
sudo -u postgres psql -d nasven_db -v ON_ERROR_STOP=1 < "$APP_DIR/backend/shared/database/schema.sql"

# Least-privilege grants: app role gets full rights on its DB objects
# WITHOUT superuser. Future objects created by postgres are covered too.
sudo -u postgres psql -d nasven_db -v ON_ERROR_STOP=1 -c "
GRANT USAGE ON SCHEMA public TO nasven_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO nasven_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO nasven_user;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO nasven_user;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO nasven_user;
"

# Transfer ownership of bootstrap-created tables/sequences to the app role.
# The migration engine runs as nasven_user and needs TABLE OWNERSHIP to
# create indexes / alter tables (GRANT alone is insufficient).
# Per-object loop: extensions (uuid-ossp, pgcrypto) are owned by postgres and
# are "required by the database system" — REASSIGN OWNED refuses to move
# them, so we transfer only tables/views/sequences and leave extensions as-is.
sudo -u postgres psql -d nasven_db -v ON_ERROR_STOP=1 -c "
DO \$\$
DECLARE r RECORD;
BEGIN
    FOR r IN
        SELECT c.oid, c.relname
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relkind IN ('r','p','v','S')
          AND pg_get_userbyid(c.relowner) = 'postgres'
    LOOP
        EXECUTE format('ALTER TABLE public.%I OWNER TO nasven_user', r.relname);
    END LOOP;
END
\$\$;
"

# 6. Install Dependencies (required before the programmatic migration engine)
echo -e "\n[6/9] Installing npm dependencies..."
npm install --legacy-peer-deps

# 7. Apply Versioned Migrations via the Atomic TS Migration Engine
# (tracks every file in _schema_migrations; re-runs are strictly skipped)
echo -e "\n[7/9] Applying versioned database migrations..."
NODE_ENV=production PGHOST=127.0.0.1 PGPORT=5432 PGDATABASE=nasven_db PGUSER=nasven_user NASVEN_DB_PASSWORD="$INTERNAL_DB_PASS" \
  npx tsx backend/scripts/ci/run-migrations.ts

# Apply performance indexes AFTER migrations: several indexes depend on
# columns/tables that only exist once migrations 0011/0012 have run
# (e.g. lms_courses.visibility, lms_scholar_register). All statements are
# IF NOT EXISTS, so this is idempotent on every re-run.
echo -e "\nApplying composite B-Tree performance indexes..."
sudo -u postgres psql -d nasven_db -v ON_ERROR_STOP=1 < "$APP_DIR/backend/shared/database/indexes.sql"

# 8. Master admin credentials are hardened by system scripts 0006/0008
# (run once via run-scripts.sh after migrations: rotates the bootstrap
#  password to a per-VPS random value and locks demo accounts).
echo -e "\n[8/9] Master admin credential hardening registered (system scripts 0006/0008)."

# 9. Setup Local Storage Vault
STORAGE_PATH="/home/ubuntu/nasven_storage"
mkdir -p "$STORAGE_PATH"
chmod 755 "$STORAGE_PATH"

# 10. Generate Production .env (ZERO DATABASE URLS - 100% IN-BUILT)
echo -e "\n[9/9] Generating Secure Production Environment (.env)..."
JWT_ACC_SEC=$(openssl rand -hex 32)
JWT_REF_SEC=$(openssl rand -hex 32)
MIG_SEC=$(openssl rand -hex 24)
WORKER_SEC=$(openssl rand -hex 24)

cat << EOF > .env
NODE_ENV=production
PORT=3000
NASVEN_VPS_LIVE=true
NASVEN_DB_PASSWORD=$INTERNAL_DB_PASS
JWT_ACCESS_SECRET=$JWT_ACC_SEC
JWT_REFRESH_SECRET=$JWT_REF_SEC
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=30d
INTERNAL_WORKER_SECRET=$WORKER_SEC
ALLOWED_ORIGINS=https://dheetantra.nasven.com,https://navasanganakah.com,https://*.nasven.com,https://*.navasanganakah.com
MIGRATION_ADMIN_SECRET=$MIG_SEC
# Superadmin console perimeter. Set this to your office/static IPs or a CIDR
# (e.g. 103.21.244.0/22,49.36.1.7). LEFT EMPTY, /api/v1/system/* and the admin
# console refuse everyone — that is the secure default.
ADMIN_ALLOWED_IPS=
ADMIN_EMERGENCY_KEY=
TRUST_CLOUDFLARE_HEADERS=false
STORAGE_MAX_UPLOAD_BYTES=10485760
META_VERIFY_TOKEN=
META_APP_SECRET=
EOF

chmod 600 .env

if ! grep -q '^ADMIN_ALLOWED_IPS=.' .env; then
  echo "!!  ADMIN_ALLOWED_IPS is empty: the admin console and /api/v1/system/*"
  echo "!!  will refuse ALL requests (fail-closed) until you set your IPs in .env"
fi

# Ensure In-Built Local Storage Vault Directories
sudo mkdir -p /var/nasven/storage/public /var/nasven/storage/private
sudo chown -R "$(whoami):$(whoami)" /var/nasven/storage 2>/dev/null || true
chmod -R 750 /var/nasven/storage 2>/dev/null || true

# Launch Custom Server (TypeScript runs directly via tsx)
echo -e "\nLaunching PM2 process (nasven-core-api)..."
pm2 delete nasven-core-api 2>/dev/null || true
pm2 start "npx tsx backend/services/core-api/src/server.ts" --name "nasven-core-api"
pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u "$(whoami)" --hp "$HOME" 2>/dev/null || true

# Setup Caddy Reverse Proxy
if [ -f "$APP_DIR/infrastructure/caddy/Caddyfile" ]; then
    if ! command -v caddy &> /dev/null; then
        echo "Installing Caddy web server..."
        sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
        # --batch --yes: headless SSH sessions have no /dev/tty for gpg prompts
        curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg 2>/dev/null || true
        sudo chmod 644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg 2>/dev/null || true
        curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list 2>/dev/null || true
        sudo apt update -y 2>/dev/null || true
        sudo apt install -y caddy 2>/dev/null || true
    else
        # Caddy may already exist from Ubuntu repos as old 2.6.2 — upgrade to
        # official repo (>= 2.7 fixes TLS handshake failures when the same
        # certificate is loaded for multiple sites, i.e. the panel wildcard flow).
        sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https 2>/dev/null || true
        curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg 2>/dev/null || true
        sudo chmod 644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg 2>/dev/null || true
        curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list 2>/dev/null || true
        sudo apt update -y 2>/dev/null || true
        sudo apt install -y --only-upgrade caddy 2>/dev/null || sudo apt install -y caddy 2>/dev/null || true
    fi

    if command -v caddy &> /dev/null; then
        CADDY_VER="$(caddy version 2>/dev/null | head -1 | cut -d' ' -f1)"
        echo "✓ Caddy version: ${CADDY_VER:-unknown} (>= 2.7 recommended for wildcard multi-site TLS)"
    fi

    if command -v caddy &> /dev/null; then
        # The Caddyfile expects TLS certs at /etc/ssl/nasven/. If they are not
        # provided yet, generate a long-lived self-signed ORIGIN certificate so
        # Caddy can start. For production, replace these with Cloudflare Origin
        # CA certificates and set Cloudflare SSL mode to "Full (strict)".
        if [ ! -f /etc/ssl/nasven/cert.pem ] || [ ! -f /etc/ssl/nasven/key.pem ]; then
            echo "Generating self-signed origin certificate (/etc/ssl/nasven/)..."
            sudo mkdir -p /etc/ssl/nasven
            # Wildcard SAN (*.nasven.com + nasven.com) so every subdomain is
            # covered and Caddy does not attempt ACME issuance for the rest.
            sudo openssl req -x509 -nodes -newkey rsa:2048 -days 3650 \
                -keyout /etc/ssl/nasven/key.pem \
                -out /etc/ssl/nasven/cert.pem \
                -subj "/CN=*.nasven.com" \
                -addext "subjectAltName=DNS:*.nasven.com,DNS:nasven.com" 2>/dev/null || true
            echo "⚠ Replace /etc/ssl/nasven/* with Cloudflare Origin CA certs for 'Full (strict)' SSL mode."
        fi
        # Ubuntu runs Caddy as the 'caddy' system user — the TLS key must be
        # group-readable by caddy, or the service dies at startup.
        sudo chown root:caddy /etc/ssl/nasven/key.pem 2>/dev/null || sudo chown root:root /etc/ssl/nasven/key.pem
        sudo chmod 640 /etc/ssl/nasven/key.pem
        sudo chmod 644 /etc/ssl/nasven/cert.pem
        # Provision navasanganakah.com certificate directory if absent
        if [ ! -f /etc/ssl/nasven/navasanganakah.com/cert.pem ] || [ ! -f /etc/ssl/nasven/navasanganakah.com/key.pem ]; then
            echo "Generating fallback certificate for navasanganakah.com..."
            sudo mkdir -p /etc/ssl/nasven/navasanganakah.com
            sudo openssl req -x509 -nodes -newkey rsa:2048 -days 3650 \
                -keyout /etc/ssl/nasven/navasanganakah.com/key.pem \
                -out /etc/ssl/nasven/navasanganakah.com/cert.pem \
                -subj "/CN=*.navasanganakah.com" \
                -addext "subjectAltName=DNS:*.navasanganakah.com,DNS:navasanganakah.com" 2>/dev/null || true
            sudo chown root:caddy /etc/ssl/nasven/navasanganakah.com/key.pem 2>/dev/null || sudo chown root:root /etc/ssl/nasven/navasanganakah.com/key.pem
            sudo chmod 640 /etc/ssl/nasven/navasanganakah.com/key.pem
            sudo chmod 644 /etc/ssl/nasven/navasanganakah.com/cert.pem
        fi

        sudo cp "$APP_DIR/infrastructure/caddy/Caddyfile" /etc/caddy/Caddyfile

        # Warn loudly when another reverse proxy (e.g. Coolify/Traefik) owns 80/443
        if sudo ss -ltn 2>/dev/null | grep -qE ':(80|443)\s'; then
            echo "⚠ [WARN] Port 80/443 is already in use — another proxy is running:"
            sudo ss -ltnp 2>/dev/null | grep -E ':(80|443)\s' || true
            echo "  Stop it first (e.g. Coolify: sudo docker compose -f /data/coolify/source/docker-compose.yml down),"
            echo "  then run: sudo systemctl restart caddy"
        fi

        if sudo systemctl restart caddy 2>/dev/null; then
            echo "✓ Caddy reverse proxy active (systemd)."
        else
            echo "[WARN] systemd restart of caddy failed — falling back to PM2-managed Caddy."
            # Keep the key root:caddy 640 (same as the systemd path) so that a
            # later switch back to systemd keeps working. The PM2 process runs
            # as the deploying user (root in the standard sudo bash flow) and
            # binds 80/443 via CAP_NET_BIND_SERVICE.
            sudo setcap 'cap_net_bind_service=+ep' "$(command -v caddy)" 2>/dev/null || true
            pm2 delete nasven-caddy 2>/dev/null || true
            pm2 start "caddy run --config /etc/caddy/Caddyfile" --name nasven-caddy
            pm2 save
            echo "✓ Caddy running under PM2 (process: nasven-caddy)."
        fi
    fi
else
    echo "⚠ Caddyfile not found at infrastructure/caddy/Caddyfile. Skipping reverse proxy setup."
fi

# Run System Script Migration Runner
echo -e "\n[10/10] Running system script migration runner..."
chmod +x "$APP_DIR/infrastructure/scripts/run-scripts.sh"
bash "$APP_DIR/infrastructure/scripts/run-scripts.sh"

# Record One-Time Completion in Database & Create Local Lockfile
sudo -u postgres psql -d nasven_db -c "
INSERT INTO system_script_executions (script_name, status, metadata)
VALUES ('setup-vps.sh', 'SUCCESS', '{\"type\":\"one_time_bootstrap\",\"date\":\"$(date -Iseconds)\"}')
ON CONFLICT (script_name) DO UPDATE SET status = 'SUCCESS';
" 2>/dev/null || true

sudo touch "$LOCK_FILE"
sudo chmod 444 "$LOCK_FILE"

sleep 3
echo -e "\n=================================================================="
echo "VERIFYING LOCAL CUSTOM SERVER HEALTH..."
curl -sf http://127.0.0.1:3000/health || { echo "[ERROR] API health check failed after setup."; exit 1; }
echo ""
echo "=================================================================="
echo "ONE-TIME VPS SETUP COMPLETED SUCCESSFULLY & PERMANENTLY LOCKED!"
echo "Master Credentials have been saved in .env (chmod 600)"
echo "Backup your keys to a secure vault: JWT_ACCESS_SECRET, JWT_REFRESH_SECRET"
echo "=================================================================="
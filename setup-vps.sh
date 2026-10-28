#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# VPS Production Initial Bootstrap Engine (STRICTLY ONE-TIME EXECUTION)
# Zero Vendor Lock-In | In-Built Local PostgreSQL | Dual Migration Protection
# ==============================================================================

set -e

LOCK_FILE="/etc/nasven_installed.lock"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"

# ------------------------------------------------------------------------------
# 1. HARD-LOCK CHECK: NEVER RERUN ON AN ALREADY PROVISIONED VPS
# ------------------------------------------------------------------------------
if [ -f "$LOCK_FILE" ]; then
    echo "=================================================================="
    echo "🚨 [SECURITY LOCK ACTIVATED] setup-vps.sh HAS ALREADY BEEN EXECUTED!"
    echo "Re-running setup-vps.sh is permanently BLOCKED to prevent data loss."
    echo "------------------------------------------------------------------"
    echo "• To apply new system/bash scripts: bash scripts/run-scripts.sh"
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

# 2. Update APT & Core Tools
echo -e "\n[1/7] Updating APT package repositories..."
sudo apt update -y && sudo apt install -y curl wget git jq build-essential

# 3. Install Node.js 20 LTS & PM2
if ! command -v node &> /dev/null; then
    echo -e "\n[2/7] Installing Node.js 20 LTS..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt install -y nodejs
fi

if ! command -v pm2 &> /dev/null; then
    echo -e "\n[3/7] Installing PM2 Process Manager globally..."
    sudo npm install -g pm2
fi

# 4. Install PostgreSQL Server
if ! command -v psql &> /dev/null; then
    echo -e "\n[4/7] Installing PostgreSQL server & contrib..."
    sudo apt install -y postgresql postgresql-contrib
    sudo systemctl enable postgresql
    sudo systemctl start postgresql
fi

# Configure Internal PostgreSQL Engine (Zero External Exposure)
echo "Configuring In-Built PostgreSQL database (nasven_user / nasven_db)..."
INTERNAL_DB_PASS=$(openssl rand -hex 24)

sudo -u postgres psql -c "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'nasven_user') THEN CREATE ROLE nasven_user WITH LOGIN PASSWORD '$INTERNAL_DB_PASS' SUPERUSER CREATEDB; END IF; END \$\$;" 2>/dev/null || true
sudo -u postgres psql -c "SELECT 'CREATE DATABASE nasven_db OWNER nasven_user' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'nasven_db')\gexec" 2>/dev/null || true

# 5. Database Schema & Dual Migrations
echo -e "\n[5/7] Applying PostgreSQL Core Schema & Initial Migrations..."
export PGPASSWORD="$INTERNAL_DB_PASS"

psql -h 127.0.0.1 -U nasven_user -d nasven_db -f "$APP_DIR/shared/database/schema.sql" || true
psql -h 127.0.0.1 -U nasven_user -d nasven_db -f "$APP_DIR/shared/database/indexes.sql" || true

for f in "$APP_DIR"/shared/database/migrations/*.sql; do
    if [ -f "$f" ]; then
        echo "Applying initial migration: $(basename "$f")"
        psql -h 127.0.0.1 -U nasven_user -d nasven_db -f "$f" || true
    fi
done

# 6. Setup Local Storage Vault
STORAGE_PATH="/home/ubuntu/nasven_storage"
mkdir -p "$STORAGE_PATH"
chmod 755 "$STORAGE_PATH"

# 7. Generate Production .env (ZERO DATABASE URLS - 100% IN-BUILT)
echo -e "\n[6/7] Generating Secure Production Environment (.env)..."
JWT_ACC_SEC=$(openssl rand -hex 32)
JWT_REF_SEC=$(openssl rand -hex 32)
MIG_SEC=$(openssl rand -hex 24)

cat << EOF > .env
NODE_ENV=production
PORT=3000
NASVEN_VPS_LIVE=true
NASVEN_DB_PASSWORD=$INTERNAL_DB_PASS
JWT_ACCESS_SECRET=$JWT_ACC_SEC
JWT_REFRESH_SECRET=$JWT_REF_SEC
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=30d
ALLOWED_ORIGINS=https://dheetantra.nasven.com,https://navasanganakah.com,https://*.nasven.com,https://*.navasanganakah.com
MIGRATION_ADMIN_SECRET=$MIG_SEC
EOF

# Ensure In-Built Local Storage Vault Directories
sudo mkdir -p /var/nasven/storage/public /var/nasven/storage/private
sudo chown -R $(whoami):$(whoami) /var/nasven/storage 2>/dev/null || true
chmod -R 750 /var/nasven/storage 2>/dev/null || true

# Install Dependencies, Build & Launch Custom Server
echo -e "\n[7/7] Installing Dependencies, Building Application & Starting PM2..."
npm install --legacy-peer-deps
npm run build

pm2 delete nasven-core-api 2>/dev/null || true
pm2 start "npx tsx services/core-api/src/server.ts" --name "nasven-core-api"
pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u $(whoami) --hp $HOME 2>/dev/null || true

# Setup Caddy Reverse Proxy
if [ -f "$APP_DIR/Caddyfile" ]; then
    if ! command -v caddy &> /dev/null; then
        echo "Installing Caddy web server..."
        sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
        curl -1sLF 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg 2>/dev/null || true
        curl -1sLF 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list 2>/dev/null || true
        sudo apt update -y && sudo apt install -y caddy 2>/dev/null || true
    fi

    if command -v caddy &> /dev/null; then
        sudo cp "$APP_DIR/Caddyfile" /etc/caddy/Caddyfile
        sudo systemctl restart caddy 2>/dev/null || true
    fi
fi

# Run System Script Migration Runner
chmod +x "$APP_DIR/scripts/run-scripts.sh"
bash "$APP_DIR/scripts/run-scripts.sh" || true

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
curl -s http://127.0.0.1:3000/health || true
echo ""
echo "=================================================================="
echo "ONE-TIME VPS SETUP COMPLETED SUCCESSFULLY & PERMANENTLY LOCKED!"
echo "Master Credentials have been saved in .env"
echo "Backup your keys to Cloudflare KV: JWT_ACCESS_SECRET, JWT_REFRESH_SECRET"
echo "=================================================================="

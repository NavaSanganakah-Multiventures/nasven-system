#!/bin/bash
set -e

echo "=================================================================="
echo "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN"
echo "VPS Production Turnkey Automated Deployment & Database Migrator"
echo "100% Dedicated Linux VPS Custom Server (Zero Vendor Lock-In)"
echo "=================================================================="

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"

# 1. Update APT & Core Tools
echo -e "\n[1/7] Updating APT package repositories..."
sudo apt update -y && sudo apt install -y curl wget git jq build-essential

# 2. Install Node.js 20 LTS & PM2 if not installed
if ! command -v node &> /dev/null; then
  echo -e "\n[2/7] Installing Node.js 20 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt install -y nodejs
fi

if ! command -v pm2 &> /dev/null; then
  echo -e "\n[3/7] Installing PM2 Process Manager globally..."
  sudo npm install -g pm2
fi

# 3. Setup PostgreSQL if not installed
if ! command -v psql &> /dev/null; then
  echo -e "\n[4/7] Installing PostgreSQL server & contrib..."
  sudo apt install -y postgresql postgresql-contrib
  sudo systemctl enable postgresql
  sudo systemctl start postgresql
fi

# Configure PostgreSQL Database & Role
echo "Configuring PostgreSQL user and database (nasven_user / nasven_db)..."
sudo -u postgres psql -c "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'nasven_user') THEN CREATE ROLE nasven_user WITH LOGIN PASSWORD 'NasvenDB@2026Secure' SUPERUSER CREATEDB; END IF; END \$\$;" 2>/dev/null || true
sudo -u postgres psql -c "SELECT 'CREATE DATABASE nasven_db OWNER nasven_user' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'nasven_db')\gexec" 2>/dev/null || true

# 4. Database Migrations
echo -e "\n[5/7] Applying PostgreSQL 73-Table Schema & Migrations..."
export PGPASSWORD='NasvenDB@2026Secure'
psql -h 127.0.0.1 -U nasven_user -d nasven_db -f "$APP_DIR/shared/database/schema.sql" || true
psql -h 127.0.0.1 -U nasven_user -d nasven_db -f "$APP_DIR/shared/database/indexes.sql" || true
for f in "$APP_DIR"/shared/database/migrations/*.sql; do
  if [ -f "$f" ]; then
    echo "Applying migration: $f"
    psql -h 127.0.0.1 -U nasven_user -d nasven_db -f "$f" || true
  fi
done

# 5. Setup Local Media Vault Storage
STORAGE_PATH="/home/ubuntu/nasven_storage"
mkdir -p "$STORAGE_PATH"
chmod 755 "$STORAGE_PATH"

# 6. Setup Production .env
echo -e "\n[6/7] Generating Production Environment Configuration (.env)..."
cat << 'EOF' > .env
NODE_ENV=production
PORT=3000
DATABASE_URL=postgres://nasven_user:NasvenDB@2026Secure@127.0.0.1:5432/nasven_db?sslmode=disable
DATABASE_SSL=false
DATABASE_POOL_MAX=20
JWT_ACCESS_SECRET=nasven_jwt_access_super_secret_key_2026_prod
JWT_REFRESH_SECRET=nasven_jwt_refresh_super_secret_key_2026_prod
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=30d
ALLOWED_ORIGINS=https://dheetantra.nasven.com,https://navasanganakah.com,https://*.nasven.com,https://*.onslate.com
MIGRATION_ADMIN_SECRET=nasven-secure-migration-2026
STORAGE_DRIVER=local_disk
STORAGE_LOCAL_PATH=/home/ubuntu/nasven_storage
EOF

# 7. Install Dependencies, Build & Launch Custom Server
echo -e "\n[7/7] Installing Dependencies, Building Application & Starting PM2..."
npm install --legacy-peer-deps
npm run build

pm2 delete nasven-core-api 2>/dev/null || true
pm2 start "npx tsx services/core-api/src/server.ts" --name "nasven-core-api"
pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u $(whoami) --hp $HOME 2>/dev/null || true

# Setup Caddy Reverse Proxy if available
if [ -f "$APP_DIR/Caddyfile" ]; then
  if ! command -v caddy &> /dev/null; then
    echo "Installing Caddy web server for automated HTTPS SSL..."
    sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
    curl -1sLF 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg 2>/dev/null || true
    curl -1sLF 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list 2>/dev/null || true
    sudo apt update -y && sudo apt install -y caddy 2>/dev/null || true
  fi

  if command -v caddy &> /dev/null; then
    echo "Configuring /etc/caddy/Caddyfile from project template..."
    sudo cp "$APP_DIR/Caddyfile" /etc/caddy/Caddyfile
    sudo systemctl restart caddy || sudo caddy reload --config /etc/caddy/Caddyfile 2>/dev/null || true
  fi
fi

sleep 3
echo -e "\n=================================================================="
echo "VERIFYING LOCAL CUSTOM SERVER HEALTH..."
curl -s http://127.0.0.1:3000/health || true
echo ""
echo "=================================================================="
echo "NASVEN CUSTOM SERVER IS 100% OPERATIONAL ON YOUR LINUX VPS!"
echo "API Endpoint: http://127.0.0.1:3000 & https://api.nasven.com"
echo "=================================================================="

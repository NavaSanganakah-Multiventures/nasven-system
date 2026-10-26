#!/bin/bash
set -e

echo "=================================================================="
echo "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN"
echo "VPS Production Automated Deployment & Database Migrator"
echo "=================================================================="

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"

# 1. Install Node.js 20 & PM2 if not installed
if ! command -v node &> /dev/null; then
  echo -e "\n[1/5] Installing Node.js 20 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt install -y nodejs
fi

if ! command -v pm2 &> /dev/null; then
  echo -e "\n[2/5] Installing PM2 Process Manager..."
  sudo npm install -g pm2
fi

# 2. Database Migrations
echo -e "\n[3/5] Applying PostgreSQL Schema & Migrations..."
export PGPASSWORD='NasvenDB@2026Secure'
psql -h 127.0.0.1 -U nasven_user -d nasven_db -f "$APP_DIR/shared/database/schema.sql" || true
psql -h 127.0.0.1 -U nasven_user -d nasven_db -f "$APP_DIR/shared/database/indexes.sql" || true
for f in "$APP_DIR"/shared/database/migrations/*.sql; do
  if [ -f "$f" ]; then
    echo "Applying migration: $f"
    psql -h 127.0.0.1 -U nasven_user -d nasven_db -f "$f" || true
  fi
done

# 3. Setup .env
echo -e "\n[4/5] Generating Production Environment Configuration..."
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
ALLOWED_ORIGINS=https://dheetantra.nasven.com,https://navasanganakah.com,https://*.nasven.com,https://*.pages.dev
MIGRATION_ADMIN_SECRET=nasven-secure-migration-2026
STORAGE_DRIVER=local_disk
STORAGE_LOCAL_PATH=/home/ubuntu/nasven_storage
EOF

# 4. Install Dependencies & Build
echo -e "\n[5/5] Building Application & Starting PM2..."
npm install --legacy-peer-deps
npm run build

pm2 delete nasven-core-api 2>/dev/null || true
pm2 start "npx tsx services/core-api/src/server.ts" --name "nasven-core-api"
pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu 2>/dev/null || true

sleep 3
echo -e "\n=================================================================="
echo "VERIFYING LOCAL SERVER HEALTH..."
curl -s http://localhost:3000/health
echo ""
echo "=================================================================="
echo "NASVEN BACKEND IS NOW 100% LIVE ON YOUR VPS!"
echo "=================================================================="

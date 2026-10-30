#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# SQL Schema & Data Migration Runner Engine
#
# Thin wrapper around the ATOMIC TypeScript migration engine
# (backend/scripts/ci/run-migrations.ts -> DatabaseMigrator).
# Tracks migrations in _schema_migrations. Guarantees strictly ONCE execution,
# real transactional application, and checksum drift detection.
# ==============================================================================

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$APP_DIR"

echo "=================================================================="
echo "NASVEN SQL MIGRATION RUNNER (Atomic TS Engine)"
echo "=================================================================="

# Load in-built DB credentials generated during one-time setup
export PGPASSWORD="$(grep -E '^NASVEN_DB_PASSWORD=' .env | cut -d= -f2- || true)"
if [ -z "$PGPASSWORD" ]; then
    echo "[ERROR] NASVEN_DB_PASSWORD missing in $APP_DIR/.env. Run infrastructure/scripts/setup-vps.sh first."
    exit 1
fi

NODE_ENV=production PGHOST=127.0.0.1 PGPORT=5432 PGDATABASE=nasven_db PGUSER=nasven_user \
  npx tsx backend/scripts/ci/run-migrations.ts

echo "=================================================================="
echo "SQL MIGRATION RUN COMPLETED (see summary above)."
echo "=================================================================="
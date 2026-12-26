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

# Load in-built DB credentials generated during one-time setup. When the app
# runs in Docker against a managed Postgres, the credentials arrive as
# environment variables instead and .env may be absent from the image.
if [ -f .env ]; then
    if [ -z "${NASVEN_DB_PASSWORD:-}" ]; then
        export NASVEN_DB_PASSWORD="$(grep -E '^NASVEN_DB_PASSWORD=' .env | head -1 | cut -d= -f2- || true)"
    fi
    if [ -z "${DATABASE_URL:-}" ]; then
        export DATABASE_URL="$(grep -E '^DATABASE_URL=' .env | head -1 | cut -d= -f2- || true)"
    fi
fi

if [ -n "${DATABASE_URL:-}" ]; then
    echo "[migrate] Using DATABASE_URL (host $(printf '%s' "$DATABASE_URL" | sed -E 's#^[^@]*@##; s#/.*##'))"
elif [ -z "${NASVEN_DB_PASSWORD:-}" ]; then
    echo "[ERROR] neither DATABASE_URL nor NASVEN_DB_PASSWORD is set. Provision the database first."
    exit 1
fi

export NODE_ENV=production USE_REAL_DB=true ALLOW_MOCK_FALLBACK=false
export PGHOST="${PGHOST:-127.0.0.1}" PGPORT="${PGPORT:-5432}"
export PGDATABASE="${PGDATABASE:-nasven_db}" PGUSER="${PGUSER:-nasven_user}"
node_modules/.bin/tsx backend/scripts/ci/run-migrations.ts
node_modules/.bin/tsx backend/scripts/ci/verify-database-schema.ts

echo "=================================================================="
echo "SQL MIGRATION RUN COMPLETED (see summary above)."
echo "=================================================================="
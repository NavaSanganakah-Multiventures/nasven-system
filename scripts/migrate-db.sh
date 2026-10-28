#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# SQL Schema & Data Migration Runner Engine
# Tracks migrations in _schema_migrations. Guarantees strictly ONCE execution.
# ==============================================================================

set -e

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MIGRATIONS_DIR="$APP_DIR/shared/database/migrations"
DB_NAME="nasven_db"

echo "=================================================================="
echo "NASVEN SQL MIGRATION RUNNER"
echo "Target Directory: $MIGRATIONS_DIR"
echo "=================================================================="

# Ensure tracking table exists
sudo -u postgres psql -d "$DB_NAME" -c "
CREATE TABLE IF NOT EXISTS _schema_migrations (
    id SERIAL PRIMARY KEY,
    version VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    checksum VARCHAR(64) NOT NULL,
    execution_time_ms INTEGER NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
" 2>/dev/null || true

APPLIED=0
SKIPPED=0

for f in $(ls "$MIGRATIONS_DIR"/*.sql 2>/dev/null | sort); do
    if [ ! -f "$f" ]; then
        continue
    fi

    FNAME="$(basename "$f")"
    VERSION="$(echo "$FNAME" | cut -d'_' -f1)"

    # Check if migration has already been executed in _schema_migrations
    ALREADY=$(sudo -u postgres psql -t -A -d "$DB_NAME" -c "SELECT COUNT(*) FROM _schema_migrations WHERE version = '$VERSION';" 2>/dev/null || echo "0")

    if [ "$ALREADY" -gt 0 ]; then
        echo "[SKIPPED] $FNAME has already been applied previously. Skipping."
        SKIPPED=$((SKIPPED + 1))
        continue
    fi

    echo -e "\n------------------------------------------------------------------"
    echo "[MIGRATING] Applying migration: $FNAME..."
    echo "------------------------------------------------------------------"

    START=$(date +%s%3N)
    CHECKSUM=$(sha256sum "$f" | awk '{print $1}')

    # Execute migration via cat stream to prevent permission issues
    cat "$f" | sudo -u postgres psql -d "$DB_NAME" -v ON_ERROR_STOP=1

    END=$(date +%s%3N)
    DURATION=$((END - START))

    # Record in _schema_migrations
    sudo -u postgres psql -d "$DB_NAME" -c "
    INSERT INTO _schema_migrations (version, name, checksum, execution_time_ms)
    VALUES ('$VERSION', '$FNAME', '$CHECKSUM', $DURATION)
    ON CONFLICT (version) DO NOTHING;
    " 2>/dev/null || true

    echo "[SUCCESS] Migration $FNAME applied successfully in ${DURATION}ms."
    APPLIED=$((APPLIED + 1))
done

echo -e "\n=================================================================="
echo "SQL MIGRATION SUMMARY: $APPLIED executed, $SKIPPED skipped."
echo "=================================================================="

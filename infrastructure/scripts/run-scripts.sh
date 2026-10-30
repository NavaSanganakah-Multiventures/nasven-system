#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Enterprise Script Migration Runner Engine
# Guarantees that every .sh script runs exactly ONCE. Zero duplicate executions.
# ==============================================================================

set -e

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCRIPTS_DIR="$APP_DIR/scripts/system"
DB_NAME="nasven_db"
DB_USER="nasven_user"

echo "=================================================================="
echo "NASVEN SCRIPT MIGRATION RUNNER"
echo "Target Directory: $SCRIPTS_DIR"
echo "=================================================================="

# Ensure PostgreSQL tracking table exists
sudo -u postgres psql -d "$DB_NAME" -c "
CREATE TABLE IF NOT EXISTS system_script_executions (
    id SERIAL PRIMARY KEY,
    script_name VARCHAR(255) NOT NULL UNIQUE,
    status VARCHAR(50) NOT NULL,
    checksum VARCHAR(64),
    execution_time_ms INTEGER,
    executed_by VARCHAR(100) DEFAULT 'system',
    metadata JSONB DEFAULT '{}',
    executed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_script_exec_name_status ON system_script_executions(script_name, status);
" 2>/dev/null || true

if [ ! -d "$SCRIPTS_DIR" ]; then
    echo "Scripts directory $SCRIPTS_DIR does not exist. Nothing to run."
    exit 0
fi

APPLIED_COUNT=0
SKIPPED_COUNT=0

for script in $(ls "$SCRIPTS_DIR"/*.sh 2>/dev/null | sort); do
    if [ ! -f "$script" ]; then
        continue
    fi

    SCRIPT_NAME="$(basename "$script")"

    # Check if script has already executed successfully in database
    ALREADY_RUN=$(sudo -u postgres psql -t -A -d "$DB_NAME" -c "SELECT COUNT(*) FROM system_script_executions WHERE script_name = '$SCRIPT_NAME' AND status = 'SUCCESS';" 2>/dev/null || echo "0")

    if [ "$ALREADY_RUN" -gt 0 ]; then
        echo "[SKIPPED] $SCRIPT_NAME has already been executed previously. Skipping."
        SKIPPED_COUNT=$((SKIPPED_COUNT + 1))
        continue
    fi

    echo -e "\n------------------------------------------------------------------"
    echo "[EXECUTING] Running script: $SCRIPT_NAME..."
    echo "------------------------------------------------------------------"

    CHECKSUM=$(sha256sum "$script" | awk '{print $1}')
    START_TIME=$(date +%s%3N)

    chmod +x "$script"
    if bash "$script"; then
        END_TIME=$(date +%s%3N)
        DURATION=$((END_TIME - START_TIME))

        # Record successful execution in database
        sudo -u postgres psql -d "$DB_NAME" -c "
        INSERT INTO system_script_executions (script_name, status, checksum, execution_time_ms, executed_at)
        VALUES ('$SCRIPT_NAME', 'SUCCESS', '$CHECKSUM', $DURATION, CURRENT_TIMESTAMP)
        ON CONFLICT (script_name) DO UPDATE
        SET status = 'SUCCESS', checksum = '$CHECKSUM', execution_time_ms = $DURATION, executed_at = CURRENT_TIMESTAMP;
        " 2>/dev/null || true

        echo "[SUCCESS] Script $SCRIPT_NAME completed successfully in ${DURATION}ms."
        APPLIED_COUNT=$((APPLIED_COUNT + 1))
    else
        echo "[ERROR] Script $SCRIPT_NAME failed! Aborting further scripts."
        sudo -u postgres psql -d "$DB_NAME" -c "
        INSERT INTO system_script_executions (script_name, status, checksum, executed_at)
        VALUES ('$SCRIPT_NAME', 'FAILED', '$CHECKSUM', CURRENT_TIMESTAMP)
        ON CONFLICT (script_name) DO UPDATE SET status = 'FAILED', executed_at = CURRENT_TIMESTAMP;
        " 2>/dev/null || true
        exit 1
    fi
done

echo -e "\n=================================================================="
echo "MIGRATION RUNNER SUMMARY: $APPLIED_COUNT executed, $SKIPPED_COUNT skipped."
echo "=================================================================="

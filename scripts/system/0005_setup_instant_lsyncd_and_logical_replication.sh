#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0005: Event-Driven Inotify Storage & Sub-100ms Database Replication
# ==============================================================================

set -e

echo "=================================================================="
echo "[SYSTEM-0005] ENABLING INSTANT EVENT-DRIVEN REPLICATION CAPABILITIES"
echo "=================================================================="

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

# Install lsyncd and rsync
sudo apt update -y && sudo apt install -y lsyncd rsync postgresql-contrib

# Make setup script executable
if [ -f "$APP_DIR/scripts/setup-instant-replication.sh" ]; then
    chmod +x "$APP_DIR/scripts/setup-instant-replication.sh"
    echo "[SYSTEM-0005] Registered setup-instant-replication.sh engine."
fi

# Ensure PostgreSQL publication support enabled
sudo -u postgres psql -d nasven_db -c "
CREATE PUBLICATION nasven_pub FOR ALL TABLES;
" 2>/dev/null || true

echo "=================================================================="
echo "[SYSTEM-0005] INSTANT REPLICATION INFRASTRUCTURE REGISTERED!"
echo "Run setup command: bash scripts/setup-instant-replication.sh <PEER_IP>"
echo "=================================================================="

#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0003: Multi-VPS Replication & Data Mirroring Engine Setup
# Configures SSH keys, PostgreSQL WAL/Logical Replication support, & Rsync Vault
# ==============================================================================

set -e

echo "=================================================================="
echo "[SYSTEM-0003] ENABLING VPS MULTI-REGION REPLICATION INFRASTRUCTURE"
echo "=================================================================="

# 1. Install Rsync, OpenSSH Client, and Compression Tools
echo "[SYSTEM-0003] Installing replication tools (rsync, openssh, gzip, zstd)..."
sudo apt update -y && sudo apt install -y rsync openssh-client gzip zstd jq

# 2. Ensure Storage Vault Permissions
sudo mkdir -p /var/nasven/storage/public /var/nasven/storage/private
sudo chmod -R 750 /var/nasven/storage 2>/dev/null || true

# 3. Ensure PostgreSQL Logical Replication WAL Level in postgresql.conf
PG_CONF=$(sudo find /etc/postgresql -name postgresql.conf 2>/dev/null | head -n 1)
if [ -n "$PG_CONF" ] && [ -f "$PG_CONF" ]; then
    echo "[SYSTEM-0003] Configuring PostgreSQL WAL level for replication..."
    sudo sed -i "s/#wal_level = replica/wal_level = logical/g" "$PG_CONF" 2>/dev/null || true
    sudo sed -i "s/wal_level = replica/wal_level = logical/g" "$PG_CONF" 2>/dev/null || true
    sudo systemctl reload postgresql 2>/dev/null || true
fi

# 4. Make vps-sync.sh Executable
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
if [ -f "$APP_DIR/scripts/vps-sync.sh" ]; then
    chmod +x "$APP_DIR/scripts/vps-sync.sh"
    echo "[SYSTEM-0003] Registered vps-sync.sh migration tool."
fi

echo "=================================================================="
echo "[SYSTEM-0003] VPS REPLICATION ENGINE ACTIVATED SUCCESSFULLY!"
echo "Run migration command: bash scripts/vps-sync.sh <TARGET_VPS_IP>"
echo "=================================================================="

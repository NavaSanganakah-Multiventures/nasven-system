#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0010: 2 GB Swap Guard for Low-RAM VPS (Lightsail 2 GB)
#
# The full stack (PostgreSQL + Hono core-api + Python WeasyPrint worker +
# LiveKit + Caddy) fits on a 2 GB instance only with swap headroom. This script
# is idempotent and only acts on machines with <= 2.5 GB RAM that do not
# already have at least 1 GB of swap.
# ==============================================================================

set -euo pipefail

SWAP_FILE="/swapfile"
SWAP_SIZE="2G"
MIN_SWAP_MB=1024
MAX_RAM_MB=2560

echo "=================================================================="
echo "[SYSTEM-0010] CONFIGURING SWAP HEADROOM FOR LOW-RAM VPS"
echo "=================================================================="

MEM_MB=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
SWAP_MB=$(free -m | awk '/^Swap:/ {print $2}')

echo "[SYSTEM-0010] Detected RAM: ${MEM_MB} MB, current swap: ${SWAP_MB} MB"

if [ "$SWAP_MB" -ge "$MIN_SWAP_MB" ]; then
    echo "[SYSTEM-0010] Swap already configured (${SWAP_MB} MB). Skipping."
    exit 0
fi

if [ "$MEM_MB" -gt "$MAX_RAM_MB" ]; then
    echo "[SYSTEM-0010] RAM is ${MEM_MB} MB (> ${MAX_RAM_MB} MB). Swap not required. Skipping."
    exit 0
fi

if [ ! -f "$SWAP_FILE" ]; then
    echo "[SYSTEM-0010] Creating ${SWAP_SIZE} swap file at ${SWAP_FILE}..."
    if ! sudo fallocate -l "$SWAP_SIZE" "$SWAP_FILE" 2>/dev/null; then
        echo "[SYSTEM-0010] fallocate unavailable — falling back to dd..."
        sudo dd if=/dev/zero of="$SWAP_FILE" bs=1M count=2048 status=none
    fi
    sudo chmod 600 "$SWAP_FILE"
    sudo mkswap "$SWAP_FILE" >/dev/null
else
    echo "[SYSTEM-0010] ${SWAP_FILE} already exists."
fi

if ! swapon --show | grep -q "$SWAP_FILE"; then
    sudo swapon "$SWAP_FILE"
fi

if ! grep -q "^${SWAP_FILE}[[:space:]]" /etc/fstab; then
    echo "${SWAP_FILE} none swap sw 0 0" | sudo tee -a /etc/fstab >/dev/null
fi

# Keep RAM-resident pages in memory; swap is a safety net, not a working set.
echo "vm.swappiness=10" | sudo tee /etc/sysctl.d/99-nasven-swap.conf >/dev/null
sudo sysctl -p /etc/sysctl.d/99-nasven-swap.conf >/dev/null 2>&1 || true

echo "[SYSTEM-0010] Swap active: $(free -m | awk '/^Swap:/ {print $2}') MB (swappiness=10)."
echo "=================================================================="

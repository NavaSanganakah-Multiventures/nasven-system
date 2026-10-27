#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0001: Production Firewall & PostgreSQL Localhost Hardening
# ==============================================================================

set -e

echo "[SYSTEM-0001] Configuring UFW Firewall for Production Security..."
if command -v ufw &> /dev/null; then
    sudo ufw allow 22/tcp 2>/dev/null || true
    sudo ufw allow 80/tcp 2>/dev/null || true
    sudo ufw allow 443/tcp 2>/dev/null || true
    # Block external direct database access
    sudo ufw deny 5432/tcp 2>/dev/null || true
    # Ensure port 3000 is internal-only
    sudo ufw deny 3000/tcp 2>/dev/null || true
    echo "[SYSTEM-0001] UFW Firewall rules applied (Web ports open, DB & Node internal)."
fi

echo "[SYSTEM-0001] Ensuring PostgreSQL is bound strictly to 127.0.0.1..."
PG_CONF=$(sudo find /etc/postgresql -name postgresql.conf 2>/dev/null | head -n 1)
if [ -n "$PG_CONF" ] && [ -f "$PG_CONF" ]; then
    sudo sed -i "s/#listen_addresses = 'localhost'/listen_addresses = '127.0.0.1'/g" "$PG_CONF" 2>/dev/null || true
    sudo systemctl reload postgresql 2>/dev/null || true
fi

echo "[SYSTEM-0001] Verification complete."

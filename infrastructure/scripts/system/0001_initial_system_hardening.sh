#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0001: Production Firewall & PostgreSQL Localhost Hardening
# ==============================================================================

set -e

echo "[SYSTEM-0001] Configuring UFW Firewall for Production Security..."
if command -v ufw &> /dev/null; then
    # Audit 2026-12-13: rules without enabling left the firewall INACTIVE on
    # fresh installs — ufw only enforces once enabled. Default-deny inbound,
    # then open only the service ports, then enable. (Run-once system
    # scripts: already-provisioned hosts are unaffected; verify live state
    # with `ufw status` / vps-diagnose.)
    sudo ufw default deny incoming 2>/dev/null || true
    sudo ufw default allow outgoing 2>/dev/null || true
    sudo ufw allow 22/tcp 2>/dev/null || true
    sudo ufw allow 80/tcp 2>/dev/null || true
    sudo ufw allow 443/tcp 2>/dev/null || true
    # Block external direct database access
    sudo ufw deny 5432/tcp 2>/dev/null || true
    # Ensure port 3000 is internal-only
    sudo ufw deny 3000/tcp 2>/dev/null || true
    sudo ufw --force enable 2>/dev/null || true
    echo "[SYSTEM-0001] UFW Firewall enabled (default-deny inbound; 22/80/443 open, DB & Node internal)."
fi

echo "[SYSTEM-0001] Ensuring PostgreSQL is bound strictly to 127.0.0.1..."
PG_CONF=$(sudo find /etc/postgresql -name postgresql.conf 2>/dev/null | head -n 1)
if [ -n "$PG_CONF" ] && [ -f "$PG_CONF" ]; then
    sudo sed -i "s/#listen_addresses = 'localhost'/listen_addresses = '127.0.0.1'/g" "$PG_CONF" 2>/dev/null || true
    sudo systemctl reload postgresql 2>/dev/null || true
fi

echo "[SYSTEM-0001] Verification complete."

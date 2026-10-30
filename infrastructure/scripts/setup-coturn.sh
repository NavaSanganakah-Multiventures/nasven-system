#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Self-Hosted Coturn STUN / TURN WebRTC Server Installer
# SECURITY: TURN credentials are NEVER hardcoded. They are read from repo-root
#           .env, or randomly generated and persisted on first run.
# ==============================================================================
set -euo pipefail

echo "=================================================================="
echo "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN"
echo "Self-Hosted Coturn STUN / TURN WebRTC Server Installer"
echo "=================================================================="

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="$APP_DIR/.env"

# 1. Read TURN credentials from .env, or generate & persist random credentials
TURN_USER="nasven_turn_user"
TURN_PASS=""
if [ -f "$ENV_FILE" ] && grep -q "^TURN_PASSWORD=" "$ENV_FILE"; then
    TURN_PASS=$(grep "^TURN_PASSWORD=" "$ENV_FILE" | cut -d '=' -f2- | tr -d ' "')
fi
if [ -z "$TURN_PASS" ]; then
    echo "[1/5] No TURN password found — generating cryptographically random password..."
    TURN_PASS=$(openssl rand -hex 20)
    grep -q "^TURN_PASSWORD=" "$ENV_FILE" 2>/dev/null || echo "TURN_PASSWORD=$TURN_PASS" >> "$ENV_FILE"
    chmod 600 "$ENV_FILE"
fi

# 2. Install Coturn
echo "[2/5] Installing coturn package from Ubuntu official repository..."
sudo apt update
sudo apt install -y coturn

# 3. Enable Coturn Daemon in /etc/default/coturn
echo "[3/5] Enabling Coturn daemon service..."
sudo sed -i 's/#TURNSERVER_ENABLED=1/TURNSERVER_ENABLED=1/' /etc/default/coturn 2>/dev/null || true

# 4. Configure /etc/turnserver.conf
echo "[4/5] Writing /etc/turnserver.conf configuration..."
sudo tee /etc/turnserver.conf << EOF
# Coturn STUN / TURN Server Configuration for Nasven Suite
listening-port=3478
tls-listening-port=5349
fingerprint
lt-cred-mech
realm=nasven.com
server-name=nasven.com
user=${TURN_USER}:${TURN_PASS}
total-quota=200
stale-nonce=600
no-loopback-peers
no-multicast-peers
log-file=/var/log/turnserver.log
EOF
sudo chmod 640 /etc/turnserver.conf
sudo chown root:turnserver /etc/turnserver.conf 2>/dev/null || true

# 5. Restart and enable Coturn service
echo "[5/5] Starting and enabling coturn systemd service..."
sudo systemctl enable --now coturn
sudo systemctl restart coturn

echo "=================================================================="
echo "SUCCESS: Self-Hosted Coturn STUN/TURN Server is active on port 3478!"
echo "TURN credentials saved in $ENV_FILE (TURN_PASSWORD)."
echo "Test command: sudo systemctl status coturn"
echo "=================================================================="
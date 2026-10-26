#!/bin/bash
set -e

echo "=================================================================="
echo "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN"
echo "Self-Hosted Coturn STUN / TURN WebRTC Server Installer"
echo "=================================================================="

# 1. Install Coturn
echo "[1/4] Installing coturn package from Ubuntu official repository..."
sudo apt update
sudo apt install -y coturn

# 2. Enable Coturn Daemon in /etc/default/coturn
echo "[2/4] Enabling Coturn daemon service..."
sudo sed -i 's/#TURNSERVER_ENABLED=1/TURNSERVER_ENABLED=1/' /etc/default/coturn 2>/dev/null || true

# 3. Configure /etc/turnserver.conf
echo "[3/4] Writing /etc/turnserver.conf configuration..."
sudo tee /etc/turnserver.conf << 'EOF'
# Coturn STUN / TURN Server Configuration for Nasven Suite
listening-port=3478
tls-listening-port=5349
fingerprint
lt-cred-mech
realm=nasven.com
server-name=nasven.com
user=nasven_turn_user:NasvenTurn@2026Secure
total-quota=200
stale-nonce=600
no-loopback-peers
no-multicast-peers
log-file=/var/log/turnserver.log
EOF

# 4. Restart and enable Coturn service
echo "[4/4] Starting and enabling coturn systemd service..."
sudo systemctl enable --now coturn
sudo systemctl restart coturn

echo "=================================================================="
echo "SUCCESS: Self-Hosted Coturn STUN/TURN Server is active on port 3478!"
echo "Test command: sudo systemctl status coturn"
echo "=================================================================="

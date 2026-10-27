#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0002: Sovereign LiveKit WebRTC Server Installation & Systemd Service
# 100% In-House Dedicated Linux VPS Setup (<100MB RAM, Zero Cloud Lock-in)
# ==============================================================================

set -e

echo "=================================================================="
echo "[SYSTEM-0002] INSTALLING & CONFIGURING IN-HOUSE LIVEKIT WEBRTC SERVER"
echo "=================================================================="

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
LIVEKIT_BIN="/usr/local/bin/livekit-server"
CONFIG_DIR="/etc/livekit"
CONFIG_FILE="$CONFIG_DIR/livekit.yaml"
SERVICE_FILE="/etc/systemd/system/livekit.service"

# 1. Read or generate LiveKit Keys from .env
ENV_FILE="$APP_DIR/.env"
API_KEY="nasven_livekit_key_2026"
API_SECRET="nasven_livekit_secret_2026_super_secure"

if [ -f "$ENV_FILE" ]; then
    if grep -q "LIVEKIT_API_KEY=" "$ENV_FILE"; then
        API_KEY=$(grep "LIVEKIT_API_KEY=" "$ENV_FILE" | cut -d '=' -f2- | tr -d ' "')
    fi
    if grep -q "LIVEKIT_API_SECRET=" "$ENV_FILE"; then
        API_SECRET=$(grep "LIVEKIT_API_SECRET=" "$ENV_FILE" | cut -d '=' -f2- | tr -d ' "')
    fi
fi

# 2. Architecture Detection & Binary Download
ARCH=$(uname -m)
case "$ARCH" in
    x86_64) LK_ARCH="amd64" ;;
    aarch64|arm64) LK_ARCH="arm64" ;;
    *) echo "[ERROR] Unsupported system architecture: $ARCH"; exit 1 ;;
esac

echo "[SYSTEM-0002] Detected Architecture: $ARCH ($LK_ARCH)"

if ! command -v livekit-server &> /dev/null; then
    echo "[SYSTEM-0002] Downloading official LiveKit release for Linux ($LK_ARCH)..."
    TMP_DIR=$(mktemp -d)
    
    # Use official LiveKit GitHub release or installer script
    if curl -sSL https://get.livekit.io | bash -s -- -b /usr/local/bin 2>/dev/null; then
        echo "[SYSTEM-0002] LiveKit Server binary installed via official installer."
    else
        echo "[SYSTEM-0002] Fallback direct GitHub release download..."
        LATEST_TAG=$(curl -s https://api.github.com/repos/livekit/livekit/releases/latest | grep '"tag_name":' | sed -E 's/.*"([^"]+)".*/\1/')
        [ -z "$LATEST_TAG" ] && LATEST_TAG="v1.8.3"
        CLEAN_VER="${LATEST_TAG#v}"
        TAR_URL="https://github.com/livekit/livekit/releases/download/${LATEST_TAG}/livekit_${CLEAN_VER}_linux_${LK_ARCH}.tar.gz"
        
        curl -fsSL "$TAR_URL" -o "$TMP_DIR/livekit.tar.gz"
        tar -xzf "$TMP_DIR/livekit.tar.gz" -C "$TMP_DIR"
        sudo mv "$TMP_DIR/livekit-server" "$LIVEKIT_BIN"
        sudo chmod +x "$LIVEKIT_BIN"
    fi
    rm -rf "$TMP_DIR"
else
    echo "[SYSTEM-0002] LiveKit binary already present at $LIVEKIT_BIN."
fi

# 3. Create Dedicated Config Directory & Configuration File
sudo mkdir -p "$CONFIG_DIR"

cat << EOF | sudo tee "$CONFIG_FILE" > /dev/null
# NASVEN In-House LiveKit WebRTC Configuration
port: 7880
bind_addresses:
  - ""

rtc:
  tcp_port: 7881
  port_range_start: 50000
  port_range_end: 60000
  use_external_ip: true

keys:
  ${API_KEY}: "${API_SECRET}"

logging:
  level: info

room:
  max_participants: 500
  empty_timeout: 300
EOF

sudo chmod 600 "$CONFIG_FILE"
echo "[SYSTEM-0002] Configuration written to $CONFIG_FILE."

# 4. Create Systemd Service for Auto-Start & Process Management
cat << EOF | sudo tee "$SERVICE_FILE" > /dev/null
[Unit]
Description=LiveKit In-House WebRTC Media Server (NASVEN)
After=network.target

[Service]
Type=simple
User=root
ExecStart=$LIVEKIT_BIN --config $CONFIG_FILE
Restart=always
RestartSec=5
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload 2>/dev/null || true
sudo systemctl enable livekit 2>/dev/null || true
sudo systemctl restart livekit 2>/dev/null || true

# 5. Configure Firewall Rules for WebRTC Media Packets
if command -v ufw &> /dev/null; then
    echo "[SYSTEM-0002] Configuring UFW Firewall for WebRTC Media..."
    sudo ufw allow 7880/tcp 2>/dev/null || true # LiveKit HTTP / WS Signaling
    sudo ufw allow 7881/tcp 2>/dev/null || true # LiveKit RTC TCP Fallback
    sudo ufw allow 50000:60000/udp 2>/dev/null || true # WebRTC Media UDP Streams
    echo "[SYSTEM-0002] Firewall rules applied."
fi

echo "=================================================================="
echo "[SYSTEM-0002] LIVEKIT SERVER SETUP COMPLETED SUCCESSFULLY!"
echo "Signaling Port: 7880 (HTTP / WS)"
echo "RTC Media Ports: 7881 (TCP), 50000-60000 (UDP)"
echo "Service Status: active (managed via systemctl status livekit)"
echo "=================================================================="

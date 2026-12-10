#!/usr/bin/env bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Asterisk bootstrap for the GCP free-vps (Debian/Ubuntu).
#
# Usage (on the server, from this directory):
#   sudo PUBLIC_IP="1.2.3.4" \
#        SIP_PASS_1001="$(openssl rand -base64 15)" \
#        SIP_PASS_1002="$(openssl rand -base64 15)" \
#        bash setup-asterisk.sh
#
# Idempotent: re-running keeps existing configs (backs them up first).
# ==============================================================================
set -euo pipefail

PUBLIC_IP="${PUBLIC_IP:-}"
SIP_PASS_1001="${SIP_PASS_1001:-}"
SIP_PASS_1002="${SIP_PASS_1002:-}"
ARI_PASS="${ARI_PASS:-}"

if [[ $EUID -ne 0 ]]; then
  echo "Run with sudo." >&2
  exit 1
fi
if [[ -z "$PUBLIC_IP" || -z "$SIP_PASS_1001" || -z "$SIP_PASS_1002" ]]; then
  echo "PUBLIC_IP, SIP_PASS_1001 and SIP_PASS_1002 must be set." >&2
  exit 1
fi
if [[ -z "$ARI_PASS" ]]; then
  ARI_PASS="$(openssl rand -base64 21)"
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"

# Local private network for PJSIP NAT handling (RFC1918 range detection).
if [[ -z "${LOCAL_NET:-}" ]]; then
  LOCAL_IP="$(ip -4 -o addr show scope global | awk '{print $4}' | cut -d/ -f1 | head -1)"
  case "$LOCAL_IP" in
    10.*)              LOCAL_NET="10.0.0.0/8" ;;
    172.1[6-9].*|172.2[0-9].*|172.3[01].*) LOCAL_NET="172.16.0.0/12" ;;
    192.168.*)         LOCAL_NET="192.168.0.0/16" ;;
    *)                 LOCAL_NET="10.0.0.0/8" ;;
  esac
fi
echo "    local_net detected: $LOCAL_NET"

echo "==> 1/6 swap (2 GB) — e2-micro has 1 GB RAM"
if ! swapon --show | grep -q '/swapfile'; then
  fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> 2/6 packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y asterisk fail2ban ufw curl jq

echo "==> 3/6 configs"
AST_ETC=/etc/asterisk
backup() { [[ -f "$1" ]] && cp "$1" "$1.bak-$STAMP" || true; }
backup "$AST_ETC/pjsip.conf"
backup "$AST_ETC/extensions.conf"
backup "$AST_ETC/rtp.conf"

sed -e "s|__PUBLIC_IP__|$PUBLIC_IP|g" \
    -e "s|__LOCAL_NET__|$LOCAL_NET|g" \
    -e "s|__PASS_1001__|$SIP_PASS_1001|g" \
    -e "s|__PASS_1002__|$SIP_PASS_1002|g" \
    "$SCRIPT_DIR/pjsip.conf.example" > /tmp/nasven-pjsip.conf
install -m 640 -g asterisk /tmp/nasven-pjsip.conf "$AST_ETC/pjsip.conf"

# Debian package ships a full sample extensions.conf; replace only if ours
# is not already installed.
if ! grep -q 'NASVEN Asterisk' "$AST_ETC/extensions.conf" 2>/dev/null; then
  backup "$AST_ETC/extensions.conf"
  install -m 640 -g asterisk "$SCRIPT_DIR/extensions.conf.example" "$AST_ETC/extensions.conf"
fi

if ! grep -q '^rtpstart' "$AST_ETC/rtp.conf" 2>/dev/null; then
  cat > "$AST_ETC/rtp.conf" <<'EOF'
[general]
rtpstart=10000
rtpend=20000
strictrtp=yes
EOF
  install -m 640 -g asterisk "$AST_ETC/rtp.conf"
fi

# Remove the anonymous endpoint from the distro sample if present.
sed -i '/^\[anonymous\]/,/^$/d' "$AST_ETC/pjsip.conf" 2>/dev/null || true

# ARI (backend call control) — bound to loopback by http.conf.
sed -e "s|__ARI_PASS__|$ARI_PASS|g" "$SCRIPT_DIR/ari.conf.example" > /tmp/nasven-ari.conf
install -m 640 -g asterisk /tmp/nasven-ari.conf "$AST_ETC/ari.conf"
install -m 640 -g asterisk "$SCRIPT_DIR/http.conf.example" "$AST_ETC/http.conf"
install -m 640 -g asterisk "$SCRIPT_DIR/confbridge.conf.example" "$AST_ETC/confbridge.conf"

# Dialplan context for backend-originated calls (idempotent append).
if ! grep -q '^\[nasven-call\]' "$AST_ETC/extensions.conf" 2>/dev/null; then
  cat >> "$AST_ETC/extensions.conf" <<'EOF'

; NASVEN backend call bridge (originated via ARI)
[nasven-call]
exten => s,1,Answer()
 same => n,Wait(1)
 same => n,ConfBridge(${ROOM},nasven_bridge,nasven_user)
 same => n,Hangup()
EOF
fi

echo "==> 4/6 ufw"
if [[ "${SKIP_UFW:-0}" == "1" ]]; then
  echo "   ufw skipped (SKIP_UFW=1) — the cloud firewall is the perimeter"
else
  ufw allow 22/tcp   >/dev/null
  ufw allow 5060/udp >/dev/null
  ufw allow 5060/tcp >/dev/null
  ufw allow 10000:20000/udp >/dev/null
  # ARI (8088) is reachable ONLY over the private mesh (WireGuard wg0 or
  # Tailscale tailscale0, whichever is in use).
  for iface in wg0 tailscale0; do
    ufw allow in on "$iface" to any port 8088 proto tcp >/dev/null 2>&1 || true
  done
  ufw --force enable >/dev/null
fi

echo "==> 5/6 fail2ban (SIP brute force)"
cat > /etc/fail2ban/jail.d/asterisk.local <<'EOF'
[asterisk]
enabled = true
filter = asterisk
logpath = /var/log/asterisk/security
maxretry = 5
bantime = 3600
findtime = 600
EOF
# Security log is enabled in logger.conf on the distro package; make sure.
if ! grep -q 'security' /etc/asterisk/logger.conf 2>/dev/null; then
  echo 'security => security' >> /etc/asterisk/logger.conf
fi
systemctl enable fail2ban --now
systemctl restart fail2ban

echo "==> 6/6 asterisk"
systemctl enable asterisk --now
sleep 2
systemctl restart asterisk
sleep 2

# Dynamic DNS timer (no static IP): only runs when /etc/nasven-ddns.conf exists.
if [[ -f "$SCRIPT_DIR/dynamic-dns.sh" ]]; then
  install -m 750 "$SCRIPT_DIR/dynamic-dns.sh" /usr/local/bin/nasven-ddns
  cat > /etc/systemd/system/nasven-ddns.service <<'EOF'
[Unit]
Description=NASVEN dynamic DNS for the SIP hostname
After=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/bin/nasven-ddns
EOF
  cat > /etc/systemd/system/nasven-ddns.timer <<'EOF'
[Unit]
Description=NASVEN dynamic DNS (every 5 minutes)

[Timer]
OnBootSec=1min
OnUnitActiveSec=5min

[Install]
WantedBy=timers.target
EOF
  systemctl daemon-reload
  systemctl enable --now nasven-ddns.timer
  echo "   dynamic DNS timer enabled (configure /etc/nasven-ddns.conf)"
fi

asterisk -rx "pjsip show endpoints" || true
echo
echo "=================================================================="
echo " Asterisk ready on $PUBLIC_IP:5060 (UDP)"
echo " Extensions: 1001 / 1002   Test: dial 600 (playback), 601 (echo)"
echo " ARI: http://127.0.0.1:8088/ari  (user: nasven)"
echo " Save these passwords somewhere safe:"
echo "   1001 -> $SIP_PASS_1001"
echo "   1002 -> $SIP_PASS_1002"
echo "   ARI  -> $ARI_PASS"
echo "=================================================================="

#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0007: Sovereign Hosting Panel — Caddy Apply Helper Installer
#
# Installs the ONLY privileged piece of the hosting panel:
#   /usr/local/sbin/nasven-caddy-apply
# which copies the panel's staged Caddyfile + Origin CA certificates into
# /etc/caddy and /etc/ssl/nasven, validates, and reloads Caddy.
#
# The Node.js API never runs with sudo — it invokes this helper through a
# NOPASSWD sudoers entry scoped to exactly this one command.
# ==============================================================================

set -euo pipefail

echo "=================================================================="
echo "[SYSTEM-0007] INSTALLING HOSTING PANEL CADDY APPLY HELPER"
echo "=================================================================="

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
STAGE_DIR="/var/nasven/panel/staging"
HELPER="/usr/local/sbin/nasven-caddy-apply"
RUN_USER="$(whoami)"

# 1. Create staging vault (owned by the app user, caddy only ever reads copies)
echo "[SYSTEM-0007] Creating panel staging vault at $STAGE_DIR..."
sudo mkdir -p "$STAGE_DIR/certs" /etc/ssl/nasven /var/nasven/panel
sudo chown -R "$RUN_USER:$RUN_USER" /var/nasven/panel
chmod -R 750 /var/nasven/panel 2>/dev/null || true

# 2. Install the privileged apply helper
echo "[SYSTEM-0007] Installing $HELPER..."
sudo tee "$HELPER" > /dev/null << 'HELPER_EOF'
#!/bin/bash
# NASVEN Hosting Panel — Caddy Apply Helper (called via NOPASSWD sudo)
# Stages -> live: /etc/caddy/Caddyfile + /etc/ssl/nasven/<domain>/ certs
set -euo pipefail

STAGE="/var/nasven/panel/staging"
STATUS="/var/nasven/panel/status.json"

fail() {
    echo "{\"ok\":false,\"error\":\"$1\"}" > "$STATUS" 2>/dev/null || true
    echo "{\"ok\":false,\"error\":\"$1\"}"
    exit 1
}

if [ ! -f "$STAGE/Caddyfile" ]; then
    fail "No staged Caddyfile found at $STAGE/Caddyfile"
fi

if ! command -v caddy &> /dev/null; then
    fail "caddy binary not found on this system"
fi

# Copy certificates FIRST — the generated Caddyfile references
# /etc/ssl/nasven/<domain>/ paths, so they must exist before validation.
if [ -d "$STAGE/certs" ]; then
    for certdir in "$STAGE"/certs/*/; do
        [ -d "$certdir" ] || continue
        domain="$(basename "$certdir")"
        mkdir -p "/etc/ssl/nasven/$domain"
        cp "$certdir/cert.pem" "/etc/ssl/nasven/$domain/cert.pem"
        cp "$certdir/key.pem"  "/etc/ssl/nasven/$domain/key.pem"
        chmod 644 "/etc/ssl/nasven/$domain/cert.pem"
        # Ubuntu runs Caddy as the 'caddy' user — key must be group-readable
        chown root:caddy "/etc/ssl/nasven/$domain/key.pem" 2>/dev/null || chown root:root "/etc/ssl/nasven/$domain/key.pem"
        chmod 640 "/etc/ssl/nasven/$domain/key.pem"
    done
fi

# Validate before touching the live configuration
if ! caddy validate --config "$STAGE/Caddyfile" --adapter caddyfile 2>&1 | tail -n 3; then
    fail "caddy validate failed (see stderr above)"
fi

cp "$STAGE/Caddyfile" /etc/caddy/Caddyfile

if ! systemctl reload caddy 2>/dev/null; then
    systemctl restart caddy
fi

APPLIED_AT="$(date -Iseconds)"
echo "{\"ok\":true,\"appliedAt\":\"$APPLIED_AT\"}" > "$STATUS"
echo "{\"ok\":true,\"appliedAt\":\"$APPLIED_AT\"}"
HELPER_EOF

sudo chmod 755 "$HELPER"
sudo chown root:root "$HELPER"

# 3. Scoped NOPASSWD sudoers entry (only this one command, nothing else)
echo "[SYSTEM-0007] Granting scoped sudo for '$RUN_USER' on $HELPER..."
SUDOERS_FILE="/etc/sudoers.d/nasven-caddy-apply"
echo "$RUN_USER ALL=(root) NOPASSWD: $HELPER" | sudo tee "$SUDOERS_FILE" > /dev/null
sudo chmod 440 "$SUDOERS_FILE"

# 4. Verify sudoers syntax is valid before declaring success
if ! sudo visudo -cf "$SUDOERS_FILE" 2>/dev/null; then
    echo "[ERROR] sudoers syntax validation failed. Removing $SUDOERS_FILE."
    sudo rm -f "$SUDOERS_FILE"
    exit 1
fi

echo "=================================================================="
echo "[SYSTEM-0007] HOSTING PANEL CADDY HELPER INSTALLED SUCCESSFULLY!"
echo "• Helper:   $HELPER"
echo "• Sudoers:  $SUDOERS_FILE (scoped NOPASSWD, single command)"
echo "• Staging:  $STAGE_DIR"
echo "• Certs:    /etc/ssl/nasven/<domain>/"
echo "Now add domains & upload Origin CA certs from the Admin Panel."
echo "=================================================================="
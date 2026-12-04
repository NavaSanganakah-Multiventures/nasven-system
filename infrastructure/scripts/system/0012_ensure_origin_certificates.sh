#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0012: Ensure Origin TLS Certificates Exist for Caddy
#
# Why this exists
# ---------------
# infrastructure/caddy/Caddyfile is the seed config copied on a fresh install.
# It uses per-domain certificate paths:
#
#   tls /etc/ssl/nasven/<domain>/cert.pem /etc/ssl/nasven/<domain>/key.pem
#
# setup-vps.sh only generated /etc/ssl/nasven/cert.pem (wildcard) and the
# navasanganakah.com directory, so every other referenced path was missing and
# Caddy refused to start. The admin panel later replaces these with Cloudflare
# Origin CA certificates, but the box must be reachable before the panel is
# usable — a chicken-and-egg problem.
#
# This script scans the live Caddyfile, generates a long-lived self-signed
# certificate for every referenced domain that has no certificate yet, and
# restarts Caddy. It is idempotent: existing (including Origin CA) certificates
# are never overwritten.
# ==============================================================================

set -euo pipefail

CADDYFILE="/etc/caddy/Caddyfile"
SSL_ROOT="/etc/ssl/nasven"
VALIDATE_LOG="$(mktemp)"
trap 'rm -f "$VALIDATE_LOG"' EXIT

echo "=================================================================="
echo "[SYSTEM-0012] ENSURING CADDY ORIGIN CERTIFICATES"
echo "=================================================================="

if ! command -v caddy &> /dev/null; then
    echo "[SYSTEM-0012] Caddy is not installed. Nothing to do."
    exit 0
fi

if [ ! -f "$CADDYFILE" ]; then
    echo "[SYSTEM-0012] $CADDYFILE not found. Nothing to do."
    exit 0
fi

# Extract /etc/ssl/nasven/<domain>/... from every `tls` directive.
mapfile -t DOMAINS < <(
    grep -oE 'tls[[:space:]]+/etc/ssl/nasven/[^/[:space:]]+' "$CADDYFILE" 2>/dev/null \
        | awk '{print $2}' \
        | xargs -r -n1 basename \
        | sort -u
)

if [ "${#DOMAINS[@]}" -eq 0 ]; then
    echo "[SYSTEM-0012] No per-domain certificate paths in the Caddyfile. Nothing to do."
    exit 0
fi

echo "[SYSTEM-0012] Domains referenced by Caddy: ${DOMAINS[*]}"

CREATED=0
for domain in "${DOMAINS[@]}"; do
    [ -n "$domain" ] || continue
    cert_dir="$SSL_ROOT/$domain"

    if [ -f "$cert_dir/cert.pem" ] && [ -f "$cert_dir/key.pem" ]; then
        echo "[SYSTEM-0012] $domain — certificate present, leaving it untouched."
        continue
    fi

    # Cover the exact host and its subdomains. Cloudflare terminates client TLS;
    # this certificate only protects the Cloudflare -> origin hop.
    SAN="DNS:$domain"
    case "$domain" in
        *.*) SAN="$SAN,DNS:*.$domain" ;;
    esac

    echo "[SYSTEM-0012] $domain — generating self-signed origin certificate..."
    sudo mkdir -p "$cert_dir"
    if ! sudo openssl req -x509 -nodes -newkey rsa:2048 -days 3650 \
        -keyout "$cert_dir/key.pem" \
        -out "$cert_dir/cert.pem" \
        -subj "/CN=$domain" \
        -addext "subjectAltName=$SAN" 2>/dev/null; then
        echo "[SYSTEM-0012] ERROR: failed to generate a certificate for $domain." >&2
        exit 1
    fi

    # Ubuntu runs Caddy as the 'caddy' user; the private key must be readable
    # by that group or the service dies during TLS provisioning.
    sudo chown root:caddy "$cert_dir/key.pem" 2>/dev/null || sudo chown root:root "$cert_dir/key.pem"
    sudo chmod 640 "$cert_dir/key.pem"
    sudo chmod 644 "$cert_dir/cert.pem"
    sudo chown root:root "$cert_dir/cert.pem" 2>/dev/null || true
    CREATED=$((CREATED + 1))
done

if [ "$CREATED" -eq 0 ]; then
    echo "[SYSTEM-0012] All referenced certificates already exist."
    # Still make sure a previously crashed Caddy is running.
    if ! sudo systemctl is-active --quiet caddy; then
        echo "[SYSTEM-0012] Caddy is not active; restarting it."
        sudo systemctl restart caddy
    fi
    exit 0
fi

echo "[SYSTEM-0012] Generated $CREATED certificate(s). Validating the Caddyfile..."
if ! sudo caddy validate --config "$CADDYFILE" --adapter caddyfile >"$VALIDATE_LOG" 2>&1; then
    echo "[SYSTEM-0012] ERROR: the Caddyfile is invalid; not restarting Caddy." >&2
    tail -n 20 "$VALIDATE_LOG" >&2 || true
    exit 1
fi

if sudo systemctl restart caddy 2>/dev/null; then
    echo "[SYSTEM-0012] Caddy restarted via systemd."
elif pm2 describe nasven-caddy >/dev/null 2>&1; then
    echo "[SYSTEM-0012] systemd restart failed; restarting the PM2-managed Caddy."
    pm2 restart nasven-caddy
else
    echo "[SYSTEM-0012] ERROR: Caddy could not be restarted." >&2
    exit 1
fi

if ! sudo ss -ltn 2>/dev/null | grep -qE ':(80|443)\s'; then
    echo "[SYSTEM-0012] ERROR: Caddy is not listening on 80/443 after restart." >&2
    exit 1
fi

echo "[SYSTEM-0012] Caddy is listening on 80/443."

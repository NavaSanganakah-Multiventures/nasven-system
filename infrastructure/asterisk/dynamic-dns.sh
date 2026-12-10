#!/usr/bin/env bash
# ==============================================================================
# NASVEN Asterisk — dynamic DNS for the public SIP endpoint
#
# GCP free-vps has an EPHEMERAL public IP (no static IP cost). Softphones
# register against a hostname (e.g. sip.astro.nasven.com); this script keeps
# that A record pointed at the VM's current public IP and updates pjsip.conf
# external addresses when the IP changes.
#
# Config: /etc/nasven-ddns.conf
#   CF_API_TOKEN=...        (Zone.DNS Edit permission, scoped to the zone)
#   CF_ZONE_ID=...          (Zone overview page)
#   CF_RECORD_NAME=sip.astro.nasven.com
#   ASTERISK_PJSIP_CONF=/etc/asterisk/pjsip.conf   (optional)
#
# Install (setup-asterisk.sh करता है):
#   /etc/systemd/system/nasven-ddns.service
#   /etc/systemd/system/nasven-ddns.timer   (हर 5 मिनट)
# ==============================================================================
set -euo pipefail

CONF="${CONF:-/etc/nasven-ddns.conf}"
[[ -f "$CONF" ]] || { echo "[ddns] $CONF missing; nothing to do."; exit 0; }
# shellcheck disable=SC1090
source "$CONF"

: "${CF_API_TOKEN:?CF_API_TOKEN required}"
: "${CF_ZONE_ID:?CF_ZONE_ID required}"
: "${CF_RECORD_NAME:?CF_RECORD_NAME required}"
PJSIP="${ASTERISK_PJSIP_CONF:-/etc/asterisk/pjsip.conf}"

API="https://api.cloudflare.com/client/v4"
AUTH="Authorization: Bearer $CF_API_TOKEN"

IP="$(curl -fsS --max-time 10 https://api.ipify.org || true)"
[[ -n "$IP" ]] || { echo "[ddns] could not detect public IP"; exit 1; }

# Find the existing A record.
RECORD_ID="$(curl -fsS -H "$AUTH" \
  "$API/zones/$CF_ZONE_ID/dns_records?type=A&name=$CF_RECORD_NAME" \
  | jq -r '.result[0].id // empty')"
CURRENT="$(curl -fsS -H "$AUTH" \
  "$API/zones/$CF_ZONE_ID/dns_records?type=A&name=$CF_RECORD_NAME" \
  | jq -r '.result[0].content // empty')"

if [[ "$CURRENT" == "$IP" ]]; then
  echo "[ddns] $CF_RECORD_NAME already points at $IP"
else
  echo "[ddns] updating $CF_RECORD_NAME: ${CURRENT:-none} -> $IP"
  if [[ -n "$RECORD_ID" ]]; then
    curl -fsS -X PUT -H "$AUTH" -H 'Content-Type: application/json' \
      "$API/zones/$CF_ZONE_ID/dns_records/$RECORD_ID" \
      --data "{\"type\":\"A\",\"name\":\"$CF_RECORD_NAME\",\"content\":\"$IP\",\"proxied\":false}" >/dev/null
  else
    curl -fsS -X POST -H "$AUTH" -H 'Content-Type: application/json' \
      "$API/zones/$CF_ZONE_ID/dns_records" \
      --data "{\"type\":\"A\",\"name\":\"$CF_RECORD_NAME\",\"content\":\"$IP\",\"proxied\":false}" >/dev/null
  fi
fi

# Keep Asterisk's advertised addresses in sync (NAT correctness).
if [[ -f "$PJSIP" ]]; then
  if ! grep -q "external_media_address=$IP" "$PJSIP"; then
    echo "[ddns] updating pjsip external addresses -> $IP"
    sed -i -E "s/^external_media_address=.*/external_media_address=$IP/; s/^external_signaling_address=.*/external_signaling_address=$IP/" "$PJSIP"
    asterisk -rx "pjsip reload" >/dev/null 2>&1 || systemctl reload asterisk || true
  fi
fi

echo "[ddns] done ($CF_RECORD_NAME -> $IP)"

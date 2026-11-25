#!/usr/bin/env bash
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
#
# Frontend domain check — the test that would have caught `error code: 1003`.
#
#   ./scripts/frontend/verify-domain.sh astrology.nasven.com
#   ./scripts/frontend/verify-domain.sh astrology.nasven.com books.nasven.com
#
# Per host, four checks, and any failure makes the script exit 1:
#   1. DNS      — the host resolves to Cloudflare's edge
#   2. TLS      — the certificate is valid and issued for this host
#   3. API GET  — /api/v1/astrology/plans answers with JSON, not a plain-text edge error
#   4. API POST — /api/v1/auth/login with a dummy body answers JSON 400/401/403/422
#
# /health sits at the API root and is NOT proxied by the frontend rewrite, so the
# GET check probes a public route that really is: /api/v1/astrology/plans
# (astrology.routes.ts:51, no auth middleware).
#
# Checks 3 and 4 are the regression itself: a Worker whose rewrites still point
# at 127.0.0.1 receives Cloudflare's plain-text body `error code: 1003`, and the
# browser then shows it as "…is not valid JSON". A plain-text body is treated as
# a hard failure here, never as a pass.
#
# Read-only, no secrets, safe against production. Needs curl + openssl; dig is
# used when present, getent otherwise.

set -uo pipefail

# Cloudflare's published IPv4 ranges (www.cloudflare.com/ips-v4).
CLOUDFLARE_NETS="173.245.48. 103.21.244. 103.22.200. 103.31.4. 141.101.64. 108.162.192. 190.93.240. 188.114.96. 197.234.240. 198.41.128. 162.158. 104.16. 104.17. 104.18. 104.19. 104.20. 104.21. 104.22. 104.23. 104.24. 104.25. 104.26. 104.27. 104.28. 104.29. 104.30. 104.31. 172.64. 172.65. 172.66. 172.67. 172.68. 172.69. 172.70. 172.71. 131.0.72."

failures=0
fail() { printf '  FAIL  %s\n' "$*"; failures=$((failures + 1)); }
pass() { printf '  ok    %s\n' "$*"; }

resolve_v4() {
  if command -v dig >/dev/null 2>&1; then
    dig +short A "$1" 2>/dev/null | grep -E '^[0-9]+\.' || true
  else
    getent ahostsv4 "$1" 2>/dev/null | awk '{print $1}' | sort -u || true
  fi
}

on_cloudflare() {
  local ip="$1" net
  for net in $CLOUDFLARE_NETS; do
    case "$ip" in "$net"*) return 0 ;; esac
  done
  return 1
}

# A body that is not JSON is exactly what we are hunting, so name it precisely.
check_json_body() {
  local label="$1" body="$2" status="$3" first
  if printf '%s' "$body" | grep -qi 'error code:'; then
    fail "$label — edge error body: $(printf '%s' "$body" | head -c 80)"
    return 1
  fi
  first="$(printf '%s' "$body" | tr -d '[:space:]' | head -c 1)"
  case "$first" in
    '{'|'[') return 0 ;;
    *)
      fail "$label — body is not JSON (HTTP $status): $(printf '%s' "$body" | head -c 80)"
      return 1
      ;;
  esac
}

# One curl wrapper, so "no HTTP response" is never reported as an HTTP status.
# On a connection failure curl prints 000 (or an error text) instead of a code;
# reporting that as "HTTP 000" hides the real cause.
fetch() {
  local method="$1" url="$2" data="${3:-}" out rc
  if [ "$method" = "POST" ]; then
    out="$(curl -sS -m 20 -X POST -H 'Content-Type: application/json' -d "$data" \
      -w $'\n%{http_code}' "$url" 2>&1)"
  else
    out="$(curl -sS -m 20 -w $'\n%{http_code}' "$url" 2>&1)"
  fi
  rc=$?
  RESP_STATUS="${out##*$'\n'}"
  RESP_BODY="${out%$'\n'*}"
  if [ "$rc" -ne 0 ] || [ "$RESP_STATUS" = "000" ] || [ -z "$RESP_STATUS" ]; then
    RESP_STATUS="no-http"
  fi
}

if [ "$#" -eq 0 ]; then
  echo "usage: $0 <host> [host ...]" >&2
  exit 2
fi

for host in "$@"; do
  echo
  echo "── $host"

  # 1. DNS -------------------------------------------------------------------
  ips="$(resolve_v4 "$host")"
  if [ -z "$ips" ]; then
    fail "DNS — no A record"
  else
    edge=0
    for ip in $ips; do on_cloudflare "$ip" && edge=1; done
    if [ "$edge" -eq 1 ]; then
      pass "DNS — $(echo "$ips" | tr '\n' ' ') (Cloudflare edge)"
    else
      fail "DNS — $(echo "$ips" | tr '\n' ' ') is not a Cloudflare address"
    fi
  fi

  # 2. TLS -------------------------------------------------------------------
  cert="$(echo | timeout 15 openssl s_client -servername "$host" -connect "$host:443" 2>/dev/null \
    | openssl x509 -noout -checkend 0 -subject -ext subjectAltName 2>/dev/null)"
  if printf '%s' "$cert" | grep -q 'Certificate will not expire' \
    && printf '%s' "$cert" | grep -q "DNS:$host"; then
    pass "TLS — certificate valid and issued for $host"
  else
    fail "TLS — certificate missing, expired, or not issued for $host"
  fi

  # 3. API GET ---------------------------------------------------------------
  fetch GET "https://$host/api/v1/astrology/plans"
  if [ "$RESP_STATUS" = "no-http" ]; then
    fail "API GET /api/v1/astrology/plans — no HTTP response: $(printf '%s' "$RESP_BODY" | head -c 100)"
  elif [ "$RESP_STATUS" = "200" ]; then
    check_json_body "API GET /api/v1/astrology/plans" "$RESP_BODY" "$RESP_STATUS" \
      && pass "API GET /api/v1/astrology/plans — JSON, HTTP 200"
  else
    fail "API GET /api/v1/astrology/plans — HTTP $RESP_STATUS: $(printf '%s' "$RESP_BODY" | head -c 80)"
  fi

  # 4. API POST --------------------------------------------------------------
  fetch POST "https://$host/api/v1/auth/login" '{"email":"verify@invalid.local","password":"x"}'
  case "$RESP_STATUS" in
    no-http)
      fail "API POST /api/v1/auth/login — no HTTP response: $(printf '%s' "$RESP_BODY" | head -c 100)"
      ;;
    400|401|403|422)
      check_json_body "API POST /api/v1/auth/login" "$RESP_BODY" "$RESP_STATUS" \
        && pass "API POST /api/v1/auth/login — JSON, HTTP $RESP_STATUS (expected rejection)"
      ;;
    *)
      fail "API POST /api/v1/auth/login — unexpected HTTP $RESP_STATUS: $(printf '%s' "$RESP_BODY" | head -c 80)"
      ;;
  esac
done

echo
if [ "$failures" -gt 0 ]; then
  echo "FAILED: $failures check(s). The frontend is not reachable end to end."
  exit 1
fi

echo "All checks passed."

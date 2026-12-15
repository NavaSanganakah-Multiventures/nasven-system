#!/usr/bin/env bash
# Egress guard for the Crawl4AI container (run on the VPS as root).
#
# Why: the API-layer SSRF guard validates scrape targets at queue time, but
# the scraper Chromium re-resolves DNS and follows redirects itself
# (DNS-rebinding / redirect-to-private residual). This host firewall is the
# enforcing second line: the scraper container may reach public addresses
# only — never loopback, RFC1918, link-local (incl. cloud metadata
# 169.254.169.254) or CGNAT space on the host network.
#
# Usage:  sudo bash egress-firewall.sh [--dry-run|--remove]
# Default (no flag) applies the DROP rules. Safe to re-run.
# Persistence: rules live in memory only — re-apply after reboot/container
# recreate, or install the systemd unit documented in README.md.
set -euo pipefail

CONTAINER="${CONTAINER:-nasven-crawl4ai}"
MODE="${1:---apply}"

case "$MODE" in
  --apply|--dry-run|--remove) ;;
  *)
    echo "Usage: $0 [--apply|--dry-run|--remove]" >&2
    exit 2
    ;;
esac

# ALL attached IPv4 addresses (a container on multiple networks must be
# filtered on every one of them; first-IP-only would leave bypass paths).
mapfile -t container_ips4 < <(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' "$CONTAINER" 2>/dev/null | tr ' ' '\n' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' || true)
if [ "${#container_ips4[@]}" -eq 0 ]; then
  echo "ERROR: container '$CONTAINER' not running or has no IPv4. Start it first: docker compose up -d" >&2
  exit 1
fi
echo "Container $CONTAINER IPv4s: ${container_ips4[*]} (mode: $MODE)"

# Private / non-routable destinations the scraper must never reach.
BLOCKED4=(
  "127.0.0.0/8"        # loopback
  "10.0.0.0/8"         # RFC1918
  "172.16.0.0/12"      # RFC1918 (incl. docker bridges)
  "192.168.0.0/16"     # RFC1918
  "169.254.0.0/16"     # link-local + cloud metadata 169.254.169.254
  "100.64.0.0/10"      # carrier-grade NAT
  "0.0.0.0/8"          # "this host"
  "192.0.0.0/29"       # IETF special registry
  "198.18.0.0/15"      # benchmarking
  "224.0.0.0/4"        # multicast
  "240.0.0.0/4"        # reserved
  "192.0.2.0/24"       # TEST-NET-1
  "198.51.100.0/24"    # TEST-NET-2
  "203.0.113.0/24"     # TEST-NET-3
)
BLOCKED6=(
  "::1/128"            # loopback
  "fc00::/7"           # unique local
  "fe80::/10"          # link-local
  "ff00::/8"           # multicast
  "64:ff9b::/96"       # well-known NAT64 (embeds IPv4)
  "64:ff9b:1::/48"     # local-use NAT64
  "2001::/32"          # Teredo
  "2001:2::/48"        # benchmarking
  "2001:20::/28"       # ORCHID
  "2001:db8::/32"      # documentation
  "100::/64"           # discard-only
)

apply4() {
  local src="$1" cidr="$2"
  if [ "$MODE" = "--dry-run" ]; then
    echo "DRY-RUN: block $src -> $cidr"
  elif [ "$MODE" = "--remove" ]; then
    iptables -D DOCKER-USER -s "$src" -d "$cidr" -j DROP 2>/dev/null \
      || echo "  (not present: $src -> $cidr)"
  else
    iptables -C DOCKER-USER -s "$src" -d "$cidr" -j DROP 2>/dev/null \
      || iptables -I DOCKER-USER 1 -s "$src" -d "$cidr" -j DROP
  fi
}

for src in "${container_ips4[@]}"; do
  for cidr in "${BLOCKED4[@]}"; do
    apply4 "$src" "$cidr"
  done
done

if command -v ip6tables >/dev/null 2>&1; then
  # Every attached IPv6 too; destination-only rules without a source would
  # also hit host traffic, so skip entirely when the container has no IPv6.
  mapfile -t container_ips6 < <(docker inspect -f '{{range .NetworkSettings.Networks}}{{.GlobalIPv6Address}} {{end}}' "$CONTAINER" 2>/dev/null | tr ' ' '\n' | grep -E '^[0-9a-fA-F:]+$' || true)
  if [ "${#container_ips6[@]}" -gt 0 ]; then
    echo "Container $CONTAINER IPv6s: ${container_ips6[*]}"
    for src in "${container_ips6[@]}"; do
      for cidr in "${BLOCKED6[@]}"; do
        if [ "$MODE" = "--dry-run" ]; then
          echo "DRY-RUN: block $src -> $cidr"
        elif [ "$MODE" = "--remove" ]; then
          ip6tables -D DOCKER-USER -s "$src" -d "$cidr" -j DROP 2>/dev/null \
            || echo "  (not present: $src -> $cidr)"
        else
          ip6tables -C DOCKER-USER -s "$src" -d "$cidr" -j DROP 2>/dev/null \
            || ip6tables -I DOCKER-USER 1 -s "$src" -d "$cidr" -j DROP
        fi
      done
    done
  else
    echo "No IPv6 on container — skipping ip6tables rules."
  fi
fi

echo "Done ($MODE). Verify from inside the container:"
echo "  docker exec $CONTAINER curl -sS -m 5 http://169.254.169.254/ || echo BLOCKED-OK"
echo "  docker exec $CONTAINER curl -sS -m 10 -o /dev/null -w '%{http_code}\n' https://example.com/   # expect 200"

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

# First IPv4 address only: multi-network containers would otherwise
# concatenate addresses into a corrupt value.
container_ip="$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' "$CONTAINER" 2>/dev/null | awk '{print $1}' || true)"
if [ -z "$container_ip" ]; then
  echo "ERROR: container '$CONTAINER' not running or has no IPv4. Start it first: docker compose up -d" >&2
  exit 1
fi
echo "Container $CONTAINER IPv4: $container_ip (mode: $MODE)"

# Private / non-routable destinations the scraper must never reach.
BLOCKED4=(
  "127.0.0.0/8"        # loopback
  "10.0.0.0/8"         # RFC1918
  "172.16.0.0/12"      # RFC1918 (incl. docker bridges)
  "192.168.0.0/16"     # RFC1918
  "169.254.0.0/16"     # link-local + cloud metadata 169.254.169.254
  "100.64.0.0/10"      # carrier-grade NAT
  "0.0.0.0/8"          # "this host"
  "192.0.0.0/29"       # IETF special registry (192.0.0.0/29)
  "198.18.0.0/15"      # benchmarking
  "224.0.0.0/4"        # multicast
  "240.0.0.0/4"        # reserved (incl. TEST-NETs via docs ranges below)
  "192.0.2.0/24"       # TEST-NET-1
  "198.51.100.0/24"    # TEST-NET-2
  "203.0.113.0/24"     # TEST-NET-3
)
BLOCKED6=(
  "::1/128"            # loopback
  "fc00::/7"           # unique local
  "fe80::/10"          # link-local
  "ff00::/8"           # multicast
  "64:ff9b:1::/48"     # local-use NAT64
  "2001::/32"          # Teredo
  "2001:db8::/32"      # documentation
)

run4() {
  local cidr="$1"
  if [ "$MODE" = "--dry-run" ]; then
    echo "DRY-RUN: block $container_ip -> $cidr"
  elif [ "$MODE" = "--remove" ]; then
    iptables -D DOCKER-USER -s "$container_ip" -d "$cidr" -j DROP 2>/dev/null \
      || echo "  (not present: $cidr)"
  else
    iptables -C DOCKER-USER -s "$container_ip" -d "$cidr" -j DROP 2>/dev/null \
      || iptables -I DOCKER-USER 1 -s "$container_ip" -d "$cidr" -j DROP
  fi
}

for cidr in "${BLOCKED4[@]}"; do
  run4 "$cidr"
done

if command -v ip6tables >/dev/null 2>&1; then
  # Container IPv6 (if any) — first IPv6 address; rules are source-scoped
  # only when the container actually has one, otherwise destination-only
  # rules would also hit host traffic, so skip when no IPv6 is assigned.
  container_ip6="$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.GlobalIPv6Address}} {{end}}' "$CONTAINER" 2>/dev/null | awk '{print $1}' || true)"
  if [ -n "$container_ip6" ]; then
    echo "Container $CONTAINER IPv6: $container_ip6"
    for cidr in "${BLOCKED6[@]}"; do
      if [ "$MODE" = "--dry-run" ]; then
        echo "DRY-RUN: block $container_ip6 -> $cidr"
      elif [ "$MODE" = "--remove" ]; then
        ip6tables -D DOCKER-USER -s "$container_ip6" -d "$cidr" -j DROP 2>/dev/null \
          || echo "  (not present: $cidr)"
      else
        ip6tables -C DOCKER-USER -s "$container_ip6" -d "$cidr" -j DROP 2>/dev/null \
          || ip6tables -I DOCKER-USER 1 -s "$container_ip6" -d "$cidr" -j DROP
      fi
    done
  else
    echo "No IPv6 on container — skipping ip6tables rules."
  fi
fi

echo "Done ($MODE). Verify from inside the container:"
echo "  docker exec $CONTAINER curl -sS -m 5 http://169.254.169.254/ || echo BLOCKED-OK"
echo "  docker exec $CONTAINER curl -sS -m 10 -o /dev/null -w '%{http_code}\n' https://example.com/   # expect 200"

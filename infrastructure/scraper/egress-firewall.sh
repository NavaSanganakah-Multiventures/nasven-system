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
# Usage:  sudo bash egress-firewall.sh [--dry-run]
# Safe to re-run (rules are checked before insertion). Remove with:
#   sudo bash egress-firewall.sh --remove
set -euo pipefail

CONTAINER="${CONTAINER:-nasven-crawl4ai}"
MODE="${1:---apply}"

container_ip="$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$CONTAINER" 2>/dev/null || true)"
if [ -z "$container_ip" ]; then
  echo "ERROR: container '$CONTAINER' not running or has no IP. Start it first: docker compose up -d" >&2
  exit 1
fi
echo "Container $CONTAINER IP: $container_ip (mode: $MODE)"

# Private / non-routable destinations the scraper must never reach.
BLOCKED=(
  "127.0.0.0/8"        # loopback
  "10.0.0.0/8"         # RFC1918
  "172.16.0.0/12"      # RFC1918 (incl. docker bridges)
  "192.168.0.0/16"     # RFC1918
  "169.254.0.0/16"     # link-local + cloud metadata 169.254.169.254
  "100.64.0.0/10"      # carrier-grade NAT
  "0.0.0.0/8"          # "this host"
  "192.0.0.0/24"       # IETF special registry
  "198.18.0.0/15"      # benchmarking
  "224.0.0.0/4"        # multicast
  "240.0.0.0/4"        # reserved
)

apply_rule() {
  local action="$1" cidr="$2"
  if [ "$MODE" = "--dry-run" ]; then
    echo "DRY-RUN: iptables -D DOCKER-USER -s $container_ip -d $cidr -j DROP"
    return
  fi
  if [ "$MODE" = "--remove" ]; then
    iptables -D DOCKER-USER -s "$container_ip" -d "$cidr" -j DROP 2>/dev/null || true
  else
    iptables -C DOCKER-USER -s "$container_ip" -d "$cidr" -j DROP 2>/dev/null \
      || iptables -I DOCKER-USER 1 -s "$container_ip" -d "$cidr" -j DROP
  fi
}

for cidr in "${BLOCKED[@]}"; do
  if [ "$MODE" = "--dry-run" ]; then
    echo "DRY-RUN would $MODE: block $container_ip -> $cidr"
  else
    apply_rule "$MODE" "$cidr"
  fi
done

echo "Done ($MODE). Verify from inside the container:"
echo "  docker exec $CONTAINER curl -sS -m 5 http://169.254.169.254/ || echo BLOCKED-OK"
echo "  docker exec $CONTAINER curl -sS -m 10 -o /dev/null -w '%{http_code}\n' https://example.com/   # expect 200"

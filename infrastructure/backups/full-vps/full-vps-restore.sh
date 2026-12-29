#!/usr/bin/env bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Full VPS Restore / Clone - pairs with full-vps-backup.sh
#
# Differences from infrastructure/scripts/vps-disaster-restore.sh:
#   * verifies every sha256 in manifest.json BEFORE touching the machine
#     (the old restore never checked them)
#   * restores PostgreSQL ROLES first (pg_dumpall globals). Without this the
#     old restore's `CREATE DATABASE ... OWNER nasven_user` fails on a fresh VPS
#   * restores the media vault into the Docker volume when the Compose stack
#     is in use, not into /var/nasven/storage
#   * installs prerequisites (node 20, pm2, caddy, postgres client) instead of
#     assuming the box was already provisioned by setup-vps.sh
#   * optionally restores /etc, apt packages, docker volumes, service configs
#   * --db-only for a data-only recovery, --skip-system to keep the new box
#
# Usage:
#   sudo ./full-vps-restore.sh /var/nasven/backups/nasven_snapshot_20261112_023000.tar
#   sudo ./full-vps-restore.sh <bundle> --db-only
#   sudo ./full-vps-restore.sh <bundle> --skip-system --yes
# ==============================================================================
set -Eeuo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/../../scripts/node22-runtime.sh"

BUNDLE="${1:-}"
[[ -z "$BUNDLE" || "$BUNDLE" == -h* ]] && { sed -n '2,22p' "$0"; exit 1; }
shift || true

APP_DIR="${APP_DIR:-/home/ubuntu/nasven-backend}"
BACKUP_DIR="${NASVEN_BACKUP_DIR:-/var/nasven/backups}"
PG_DB="${PG_DB:-nasven_db}"
PG_USER="${PG_USER:-nasven_user}"
DOCKER_PG_CONTAINER="${DOCKER_PG_CONTAINER:-nasven-postgres-db}"
DOCKER_MEDIA_VOLUME="${DOCKER_MEDIA_VOLUME:-nasven_media_vault}"
DB_ONLY="no"; SKIP_SYS="no"; YES="no"
for a in "$@"; do case "$a" in
  --db-only) DB_ONLY="yes" ;; --skip-system) SKIP_SYS="yes" ;; --yes|-y) YES="yes" ;;
esac; done

C_OK='\033[1;32m'; C_W='\033[1;33m'; C_E='\033[1;31m'; C_I='\033[1;34m'; C_R='\033[0m'
say()  { printf '%s[%s]%s %s\n' "$C_I" "$(date +%H:%M:%S)" "$C_R" "$*"; }
good() { printf '%s[ OK ]%s %s\n' "$C_OK" "$C_R" "$*"; }
warn() { printf '%s[WARN]%s %s\n' "$C_W" "$C_R" "$*" >&2; WARN+=("$*"); }
die()  { printf '%s[FAIL]%s %s\n' "$C_E" "$C_R" "$*" >&2; exit 1; }
WARN=()
trap 'die "error on line $LINENO"' ERR

[[ $EUID -eq 0 ]] || die "run as root"
[[ -f "$BUNDLE" ]] || die "bundle not found: $BUNDLE"
TMP=$(mktemp -d /var/tmp/nasven_restore_XXXXXX)
trap 'rm -rf "$TMP"' EXIT

# ------------------------------------------------------------ passphrase
PASS="${BACKUP_PASSPHRASE:-}"
if [[ -z "$PASS" && -f "$APP_DIR/.env" ]]; then
  PASS=$(grep -E '^BACKUP_PASSPHRASE=' "$APP_DIR/.env" | cut -d= -f2- | tr -d '"'"'" || true)
fi
[[ -z "$PASS" ]] && { [[ -t 0 ]] || die "BACKUP_PASSPHRASE not set"; read -rsp "NASVEN backup passphrase: " PASS; echo; }

say "unpacking bundle"
tar -xf "$BUNDLE" -C "$TMP"
[[ -f "$TMP/manifest.json" ]] || die "manifest.json missing - not a NASVEN snapshot"
echo; sed -n '1,40p' "$TMP/manifest.json"; echo

if [[ "$YES" != "yes" ]]; then
  echo "This OVERWRITES the database, storage and (unless --skip-system) system configs on THIS machine."
  read -r -p "Type RESTORE to continue: " a; [[ "$a" == "RESTORE" ]] || die "aborted"
fi

# ------------------------------------------------------------ 0. verify
say "[0/8] verifying checksums"
jq -r '.members | to_entries[] | "\(.value.sha256)  \(.value.file)"' "$TMP/manifest.json" > "$TMP/SHA256SUMS"
( cd "$TMP" && sha256sum -c SHA256SUMS --quiet ) || die "checksum mismatch - archive corrupt or tampered"
good "all members verified"

say "decrypting"
# Iteration count: this engine writes 200000, nasven-backup-engine.sh wrote
# 100000. Try both so old snapshots still restore.
decrypt() {
  local in="$1" out="$2" iter
  for iter in 200000 100000; do
    openssl enc -d -aes-256-cbc -salt -pbkdf2 -iter "$iter" -pass pass:"$PASS" \
      -in "$in" -out "$out" 2>/dev/null && return 0
  done
  return 1
}
for f in "$TMP"/*.enc; do
  decrypt "$f" "${f%.enc}" || die "cannot decrypt $(basename "$f") - wrong passphrase or corrupt member"
done
good "decrypted $(ls -1 "$TMP"/*.enc | wc -l) members"

MODE=$(jq -r '.deploymentMode // "pm2-host-pg"' "$TMP/manifest.json")
say "target mode: $MODE"

# ------------------------------------------------------------ 1. prereqs
if [[ "$DB_ONLY" == "no" ]]; then
  say "[1/8] prerequisites"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq || warn "apt update failed"
  apt-get install -y -qq curl jq gnupg rsync tar >/dev/null 2>&1 || warn "base tools incomplete"
  if [[ "$SKIP_SYS" == "no" && -f "$TMP/inv/02-apt-manual.txt" ]]; then
    mapfile -t PKGS < <(grep -vE '^(linux-|ubuntu-advantage|snapd)' "$TMP/inv/02-apt-manual.txt" | sed '/^$/d')
    say "      reinstalling ${#PKGS[@]} apt packages recorded on the old VPS"
    apt-get install -y -qq "${PKGS[@]}" >/tmp/nasven-apt.log 2>&1 || warn "some packages failed - /tmp/nasven-apt.log"
  fi
  if ! node22_runtime_ready; then
    node22_install_allowed || die "unsupported existing Node runtime; operator must select Node 22.24.0+ (22.x)"
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null 2>&1 || die "NodeSource setup failed"
    apt-get install -y -qq nodejs >/dev/null 2>&1 || die "Node installation failed"
  fi
  node22_runtime_ready || die "Node 22.24.0+ (22.x) and functioning npm required"
  command -v pm2 >/dev/null || npm install -g pm2 >/dev/null 2>&1 || warn "pm2 install failed"
  command -v caddy >/dev/null || warn "caddy not installed - install it before going live"
  good "prerequisites ready"
fi

# ------------------------------------------------------------ 2. system
if [[ "$SKIP_SYS" == "no" && "$DB_ONLY" == "no" && -f "$TMP/system.tar.gz" ]]; then
  say "[2/8] system layer (/etc, /opt, /usr/local)"
  tar -C / -czf "/var/tmp/etc-before-restore-$(date +%s).tar.gz" etc 2>/dev/null || true
  tar -C / -xpzf "$TMP/system.tar.gz" 2>/dev/null || warn "system layer restore reported errors"
  good "system layer restored (previous /etc saved in /var/tmp)"
fi

# A restored /usr/local or /etc can reintroduce an older runtime; ensure it
# is still valid before touching the database/storage or starting services.
if [[ "$DB_ONLY" == "no" ]]; then
  hash -r
  node22_runtime_ready || die "restored system has incompatible Node runtime; fix before continuing"
fi

# ------------------------------------------------------------ 3. postgres
say "[3/8] PostgreSQL"
if [[ "$MODE" == "docker-compose" ]] && command -v docker >/dev/null; then
  docker ps --format '{{.Names}}' | grep -qx "$DOCKER_PG_CONTAINER" || die "container $DOCKER_PG_CONTAINER not running - docker compose up -d first"
  for _ in $(seq 1 30); do docker exec "$DOCKER_PG_CONTAINER" pg_isready -U "$PG_USER" -q && break || sleep 1; done
  gunzip -c "$TMP/globals.sql.gz" | docker exec -i "$DOCKER_PG_CONTAINER" psql -U "$PG_USER" -d postgres -q >/tmp/nasven-globals.log 2>&1 || warn "globals had errors - /tmp/nasven-globals.log"
  docker exec "$DOCKER_PG_CONTAINER" psql -U "$PG_USER" -d postgres -tAc "select 1 from pg_database where datname='$PG_DB'" | grep -q 1 \
    || docker exec "$DOCKER_PG_CONTAINER" createdb -U "$PG_USER" "$PG_DB" || warn "createdb failed"
  gunzip -c "$TMP/database.sql.gz" | docker exec -i "$DOCKER_PG_CONTAINER" psql -U "$PG_USER" -d "$PG_DB" -q >/tmp/nasven-db.log 2>&1 || warn "db restore had errors - /tmp/nasven-db.log"
  TABLES=$(docker exec "$DOCKER_PG_CONTAINER" psql -U "$PG_USER" -d "$PG_DB" -tAc "select count(*) from information_schema.tables where table_schema='public'" | tr -d ' ')
else
  command -v psql >/dev/null || apt-get install -y -qq postgresql postgresql-contrib >/dev/null 2>&1 || warn "postgres install failed"
  systemctl enable --now postgresql >/dev/null 2>&1 || true
  for _ in $(seq 1 30); do su -s /bin/bash postgres -c "pg_isready -q" && break || sleep 1; done
  [[ -f "$TMP/globals.sql.gz" ]] && gunzip -c "$TMP/globals.sql.gz" | su -s /bin/bash postgres -c "psql -q" >/tmp/nasven-globals.log 2>&1 || true
  su -s /bin/bash postgres -c "psql -tAc \"select 1 from pg_database where datname='$PG_DB'\"" | grep -q 1 \
    || su -s /bin/bash postgres -c "createdb -O '$PG_USER' '$PG_DB'" || warn "createdb failed"
  gunzip -c "$TMP/database.sql.gz" | su -s /bin/bash postgres -c "psql -d '$PG_DB' -q" >/tmp/nasven-db.log 2>&1 || warn "db restore had errors - /tmp/nasven-db.log"
  TABLES=$(su -s /bin/bash postgres -c "psql -d '$PG_DB' -tAc \"select count(*) from information_schema.tables where table_schema='public'\"" | tr -d ' ')
fi
EXPECTED=$(jq -r '.publicTables // 0' "$TMP/manifest.json")
good "database restored - public tables: ${TABLES:-?} (backup had ${EXPECTED})"
[[ -n "${TABLES:-}" && "$EXPECTED" != "0" && "$TABLES" != "$EXPECTED" ]] && warn "table count differs from the backup - inspect /tmp/nasven-db.log"

# ------------------------------------------------------------ 4. storage
say "[4/8] storage vault"
if [[ "$MODE" == "docker-compose" ]] && command -v docker >/dev/null; then
  docker volume create "$DOCKER_MEDIA_VOLUME" >/dev/null 2>&1 || true
  docker run --rm -v "$DOCKER_MEDIA_VOLUME":/dst -v "$TMP":/in alpine:3 \
    sh -c "cd /dst && tar -xzf /in/storage.tar.gz" || warn "media vault restore failed"
  good "media vault restored into docker volume $DOCKER_MEDIA_VOLUME"
else
  mkdir -p /var/nasven/storage
  tar -xzf "$TMP/storage.tar.gz" -C /var/nasven 2>/dev/null || warn "storage restore reported errors"
  chown -R ubuntu:ubuntu /var/nasven/storage 2>/dev/null || true
  good "storage restored to /var/nasven/storage"
fi

# ------------------------------------------------------------ 5. docker vols
if [[ -f "$TMP/volumes.tar.gz" ]] && command -v docker >/dev/null && [[ "$DB_ONLY" == "no" ]]; then
  say "[5/8] docker volumes"
  mkdir -p "$TMP/vols" && tar -xzf "$TMP/volumes.tar.gz" -C "$TMP/vols"
  for f in "$TMP"/vols/volume-*.tar.gz; do
    [[ -e "$f" ]] || continue
    v=$(basename "$f" .tar.gz); v="${v#volume-}"
    [[ "$v" == "$DOCKER_MEDIA_VOLUME" ]] && continue
    docker volume create "$v" >/dev/null 2>&1 || true
    docker run --rm -v "$v":/dst -v "$TMP/vols":/in alpine:3 sh -c "cd /dst && tar -xzf /in/$(basename "$f")" >/dev/null 2>&1 \
      || warn "volume $v failed"
    good "volume $v restored"
  done
fi

# ------------------------------------------------------------ 6. secrets
say "[6/8] secrets and service configs"
[[ -d "$TMP/meta" ]] || { mkdir -p "$TMP/meta"; tar -xzf "$TMP/meta.tar.gz" -C "$TMP/meta" 2>/dev/null || true; }
[[ -f "$TMP/meta/vps_.env" ]] && { cp "$TMP/meta/vps_.env" "$APP_DIR/.env"; chmod 600 "$APP_DIR/.env"; good ".env restored"; }
[[ -f "$TMP/meta/vps_nasven-full-backup.conf" ]] && { cp "$TMP/meta/vps_nasven-full-backup.conf" /etc/nasven-full-backup.conf; chmod 600 /etc/nasven-full-backup.conf; }
[[ -d "$TMP/meta/ssl" ]] && { mkdir -p /etc/ssl/nasven; cp -a "$TMP/meta/ssl/." /etc/ssl/nasven/; good "Cloudflare origin certificates restored"; }
[[ -f "$TMP/meta/Caddyfile" ]] && { mkdir -p /etc/caddy; cp "$TMP/meta/Caddyfile" /etc/caddy/Caddyfile; good "Caddyfile restored"; }
for c in livekit.yaml turnserver.conf wg0.conf prometheus.yml; do
  case "$c" in
    livekit.yaml) d=/etc/livekit.yaml ;; turnserver.conf) d=/etc/coturn/turnserver.conf ;;
    wg0.conf) d=/etc/wireguard/wg0.conf ;; prometheus.yml) d=/etc/prometheus/prometheus.yml ;;
  esac
  [[ -f "$TMP/meta/$c" ]] && { mkdir -p "$(dirname "$d")"; cp "$TMP/meta/$c" "$d"; chmod 600 "$d"; good "$c restored"; }
done

# ------------------------------------------------------------ 7. app + pm2
if [[ "$DB_ONLY" == "no" && -d "$APP_DIR" ]]; then
  say "[7/8] application and PM2"
  if [[ -f "$APP_DIR/package.json" ]]; then
    ( cd "$APP_DIR" && npm install --legacy-peer-deps ) >/tmp/nasven-npm.log 2>&1 || warn "npm install failed - /tmp/nasven-npm.log"
  fi
  for p in "$TMP"/meta/pm2-dump-*.json; do
    [[ -e "$p" ]] || continue
    u=$(basename "$p" .json); u="${u#pm2-dump-}"
    h=$(getent passwd "$u" | cut -d: -f6); [[ -d "$h/.pm2" ]] || mkdir -p "$h/.pm2"
    cp "$p" "$h/.pm2/dump.pm2"; chown -R "$u":"$u" "$h/.pm2" 2>/dev/null || true
    su -s /bin/bash "$u" -c "pm2 resurrect" >/dev/null 2>&1 && good "PM2 apps resurrected for $u" || warn "pm2 resurrect failed for $u"
  done
fi

# ------------------------------------------------------------ 8. health
say "[8/8] services and health"
for s in caddy docker postgresql; do systemctl is-enabled "$s" >/dev/null 2>&1 && systemctl enable --now "$s" >/dev/null 2>&1 && good "$s enabled" || true; done
systemctl reload caddy 2>/dev/null || true
[[ "$MODE" == "docker-compose" ]] && { ( cd "$APP_DIR" && docker compose up -d ) >/dev/null 2>&1 || warn "docker compose up failed"; }
sleep 3
CODE=$(curl -s -o /dev/null -m 5 -w '%{http_code}' http://127.0.0.1:3000/health || echo 000)
[[ "$CODE" =~ ^2 ]] && good "health /health -> $CODE" || warn "health probe returned $CODE - check pm2 logs nasven-core-api"

echo
good "restore finished | warnings: ${#WARN[@]}"
[[ ${#WARN[@]} -gt 0 ]] && printf '   - %s\n' "${WARN[@]}"
cat <<'NEXT'

MANUAL STEPS:
  1. Update the Cloudflare DNS A-record to this VPS IP.
  2. Confirm TLS:  curl -I https://api.nasven.com
  3. The Caddyfile is regenerated from the hosting_domains table by the panel -
     do not hand-edit it after restore.
  4. Do NOT rotate BACKUP_PASSPHRASE or the old snapshots become unreadable.
NEXT

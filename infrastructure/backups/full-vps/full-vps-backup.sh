#!/usr/bin/env bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Full VPS Snapshot Engine - superset of nasven-backup-engine.sh
#
# Adds to the existing engine:
#   * system layer: apt package list, /etc, systemd units, cron, ufw,
#     Caddy, LiveKit, coturn, WireGuard, Prometheus, /etc/ssl/nasven
#   * PostgreSQL roles/globals (pg_dumpall) - without these nasven_user
#     does not exist on a fresh VPS and the restore cannot create the DB
#   * auto-detection of the two deployment models in this repo:
#       A) Docker Compose stack  (postgres:17-alpine, volumes nasven_pgdata,
#          nasven_media_vault)      -> dumps via docker exec / volume tar
#       B) PM2 + host PostgreSQL (setup-vps.sh)  -> dumps via sudo -u postgres
#   * Docker named-volume capture (the media vault lives in a volume, NOT
#     in /var/nasven/storage, when the Compose stack is used)
#   * NO insecure passphrase fallback (the old engine silently encrypted
#     with a public constant when BACKUP_PASSPHRASE was unset)
#   * sha256 of every member + verification at restore time
#
# Bundle layout (same member names as the old engine, so
# vps-disaster-restore.sh still reads it):
#   manifest.json  database.sql.gz.enc  storage.tar.gz.enc  meta.tar.gz.enc
#   system.tar.gz.enc  volumes.tar.gz.enc  globals.sql.gz.enc
#
# Usage:  sudo ./full-vps-backup.sh [--dry-run] [--no-upload] [--no-volumes]
# ==============================================================================
set -Eeuo pipefail

CONF="${NASVEN_FULL_BACKUP_CONF:-/etc/nasven-full-backup.conf}"
# shellcheck disable=SC1090
[[ -f "$CONF" ]] && . "$CONF"

APP_DIR="${APP_DIR:-/home/ubuntu/nasven-backend}"
BACKUP_DIR="${NASVEN_BACKUP_DIR:-/var/nasven/backups}"
STORAGE_DIR="${NASVEN_STORAGE_DIR:-/var/nasven/storage}"
RCLONE_REMOTE="${RCLONE_REMOTE:-r2:nasven-backups/snapshots/}"
RETENTION="${RETENTION:-14}"
R2_KEEP_DAYS="${R2_KEEP_DAYS:-45}"
PG_DB="${PG_DB:-nasven_db}"
PG_USER="${PG_USER:-nasven_user}"
DOCKER_PG_CONTAINER="${DOCKER_PG_CONTAINER:-nasven-postgres-db}"
DOCKER_MEDIA_VOLUME="${DOCKER_MEDIA_VOLUME:-nasven_media_vault}"
INCLUDE_NODE_MODULES="${INCLUDE_NODE_MODULES:-no}"
INCLUDE_VOLUMES="${INCLUDE_VOLUMES:-yes}"

DRY="no"; UPLOAD="yes"
for a in "$@"; do case "$a" in
  --dry-run) DRY="yes" ;; --no-upload) UPLOAD="no" ;;
  --no-volumes) INCLUDE_VOLUMES="no" ;; -h|--help) sed -n '2,30p' "$0"; exit 0 ;;
esac; done

TS=$(date +"%Y%m%d_%H%M%S")
NAME="nasven_snapshot_${TS}"
TMP="/var/tmp/nasven_full_${TS}"
BUNDLE="${BACKUP_DIR}/${NAME}.tar"
STATUS="${BACKUP_DIR}/last_backup.json"
START=$(date +%s)
WARN=()
C_OK='\033[1;32m'; C_W='\033[1;33m'; C_E='\033[1;31m'; C_I='\033[1;34m'; C_R='\033[0m'
say()  { printf '%s[%s]%s %s\n' "$C_I" "$(date +%H:%M:%S)" "$C_R" "$*"; }
good() { printf '%s[ OK ]%s %s\n' "$C_OK" "$C_R" "$*"; }
warn() { printf '%s[WARN]%s %s\n' "$C_W" "$C_R" "$*" >&2; WARN+=("$*"); }
die()  { printf '%s[FAIL]%s %s\n' "$C_E" "$C_R" "$*" >&2; exit 1; }
run()  { if [[ "$DRY" == "yes" ]]; then printf '   DRY: %s\n' "$*"; else "$@"; fi; }

[[ $EUID -eq 0 ]] || die "run as root (sudo $0)"
trap 'rm -rf "$TMP"; die "error on line $LINENO"' ERR
[[ "$DRY" == "yes" ]] || { mkdir -p "$BACKUP_DIR" "$TMP"; exec 9>"$BACKUP_DIR/.full.lock"; flock -n 9 || die "backup already running"; }
trap 'rm -rf "$TMP"' EXIT

# ---------------------------------------------------------------- passphrase
# Never fall back to a hardcoded key: an unreadable-by-attacker archive is the
# whole point. Resolve in order: env -> config -> $APP_DIR/.env -> interactive.
PASS="${BACKUP_PASSPHRASE:-}"
[[ -z "$PASS" && -f "$APP_DIR/.env" ]] && PASS=$(grep -E '^BACKUP_PASSPHRASE=' "$APP_DIR/.env" | cut -d= -f2- | tr -d '"'"'" || true)
if [[ -z "$PASS" ]]; then
  [[ -t 0 ]] || die "BACKUP_PASSPHRASE is not set (env, $CONF or $APP_DIR/.env). Refusing to write a weakly-encrypted backup."
  read -rsp "NASVEN backup passphrase: " PASS; echo
fi
[[ ${#PASS} -lt 16 ]] && warn "passphrase shorter than 16 chars - weak for an archive holding .env + database"

# ---------------------------------------------------------------- mode detect
MODE="pm2-host-pg"
if command -v docker >/dev/null && docker ps --format '{{.Names}}' 2>/dev/null | grep -qx "$DOCKER_PG_CONTAINER"; then
  MODE="docker-compose"
fi
say "mode: $MODE | app: $APP_DIR | db: $PG_DB | out: $BUNDLE"
[[ "$DRY" == "yes" ]] && warn "DRY-RUN: nothing is written"

FREE_GB=$(df -Pk "$BACKUP_DIR" | awk 'NR==2{printf "%d",$4/1048576}')
[[ "$FREE_GB" -lt 5 ]] && die "only ${FREE_GB}GB free in $BACKUP_DIR"

# ---------------------------------------------------------------- 1. inventory
say "[1/6] system inventory"
mkdir -p "$TMP/inv"
{ cat /etc/os-release; echo; uname -a; echo; hostnamectl 2>/dev/null; echo; df -hT; echo; free -h; echo; lsblk; } > "$TMP/inv/01-system.txt" 2>&1 || true
apt-mark showmanual > "$TMP/inv/02-apt-manual.txt" 2>/dev/null || true
dpkg --get-selections > "$TMP/inv/03-dpkg.txt" 2>/dev/null || true
systemctl list-unit-files > "$TMP/inv/04-units.txt" 2>/dev/null || true
systemctl list-units --type=service --state=running --no-pager > "$TMP/inv/05-running.txt" 2>/dev/null || true
ufw status verbose > "$TMP/inv/06-ufw.txt" 2>/dev/null || true
iptables-save > "$TMP/inv/07-iptables.txt" 2>/dev/null || true
ss -tulpn > "$TMP/inv/08-listeners.txt" 2>/dev/null || true
{ for u in $(cut -d: -f1 /etc/passwd); do echo "--- $u ---"; crontab -l -u "$u" 2>/dev/null; done; cat /etc/crontab 2>/dev/null; } > "$TMP/inv/09-cron.txt" 2>&1 || true
{ node -v; npm -v; psql --version; caddy version; pm2 -v; docker --version; } > "$TMP/inv/10-versions.txt" 2>&1 || true
( cd "$APP_DIR" 2>/dev/null && { echo "commit: $(git rev-parse HEAD)"; echo "branch: $(git rev-parse --abbrev-ref HEAD)"; echo "remote: $(git config --get remote.origin.url)"; git status --porcelain; } ) > "$TMP/inv/11-app-git.txt" 2>&1 || warn "git metadata unavailable"
[[ "$MODE" == "docker-compose" ]] && docker ps -a --no-trunc > "$TMP/inv/12-docker-ps.txt" 2>/dev/null || true
good "inventory: $(ls -1 "$TMP/inv" | wc -l) files"

# ---------------------------------------------------------------- 2. database
say "[2/6] PostgreSQL ($MODE)"
mkdir -p "$TMP/db"
if [[ "$MODE" == "docker-compose" ]]; then
  run bash -c "docker exec '$DOCKER_PG_CONTAINER' pg_dumpall -U '$PG_USER' --globals-only | gzip -9" > "$TMP/db/globals.sql.gz" 2>/dev/null || warn "globals dump failed"
  run bash -c "docker exec '$DOCKER_PG_CONTAINER' pg_dump -U '$PG_USER' -d '$PG_DB' --clean --if-exists --no-owner --no-acl | gzip -9" > "$TMP/db/database.sql.gz" 2>/dev/null || warn "database dump failed"
  docker exec "$DOCKER_PG_CONTAINER" psql -U "$PG_USER" -d "$PG_DB" -tAc "select count(*) from information_schema.tables where table_schema='public'" > "$TMP/db/table-count.txt" 2>/dev/null || true
else
  run bash -c "sudo -u postgres pg_dumpall --globals-only | gzip -9" > "$TMP/db/globals.sql.gz" 2>/dev/null || warn "globals dump failed"
  run bash -c "sudo -u postgres pg_dump -d '$PG_DB' --clean --if-exists --no-owner --no-acl | gzip -9" > "$TMP/db/database.sql.gz" 2>/dev/null || warn "database dump failed"
  su -s /bin/bash postgres -c "psql -d '$PG_DB' -tAc \"select count(*) from information_schema.tables where table_schema='public'\"" > "$TMP/db/table-count.txt" 2>/dev/null || true
fi
DB_TABLES=$(cat "$TMP/db/table-count.txt" 2>/dev/null || echo '?')
[[ -s "$TMP/db/database.sql.gz" ]] || die "database dump is empty - aborting (nothing useful to store)"
good "database dumped ($(du -h "$TMP/db/database.sql.gz" | cut -f1), public tables: ${DB_TABLES:-?})"

# ---------------------------------------------------------------- 3. storage
say "[3/6] storage vault"
mkdir -p "$TMP/storage"
if [[ "$MODE" == "docker-compose" ]] && docker volume ls -q | grep -qx "$DOCKER_MEDIA_VOLUME"; then
  run docker run --rm -v "$DOCKER_MEDIA_VOLUME":/src:ro -v "$TMP/storage":/out alpine:3 \
    tar -czf /out/storage.tar.gz -C /src . || warn "docker volume archive failed"
  good "media vault captured from docker volume $DOCKER_MEDIA_VOLUME"
elif [[ -d "$STORAGE_DIR" ]]; then
  run tar -czf "$TMP/storage/storage.tar.gz" -C "$(dirname "$STORAGE_DIR")" "$(basename "$STORAGE_DIR")" 2>/dev/null || warn "storage tar reported errors"
  good "storage vault captured from $STORAGE_DIR ($(du -sh "$STORAGE_DIR" | cut -f1))"
else
  run tar -czf "$TMP/storage/storage.tar.gz" --files-from /dev/null
  warn "no storage vault found - empty archive stored"
fi

# ---------------------------------------------------------------- 4. secrets
say "[4/6] secrets, SSL, service configs"
mkdir -p "$TMP/meta"
for f in "$APP_DIR/.env" "$APP_DIR/.env.production" /etc/nasven-full-backup.conf; do
  [[ -f "$f" ]] && run cp "$f" "$TMP/meta/$(basename "$f" | sed 's/^/vps_/')" || true
done
[[ -d /etc/ssl/nasven ]] && run cp -a /etc/ssl/nasven "$TMP/meta/ssl" 2>/dev/null || true
[[ -f /etc/caddy/Caddyfile ]] && run cp /etc/caddy/Caddyfile "$TMP/meta/Caddyfile" || true
for c in /etc/livekit.yaml /opt/livekit/livekit.yaml /etc/coturn/turnserver.conf /etc/wireguard/wg0.conf /etc/prometheus/prometheus.yml; do
  [[ -f "$c" ]] && run cp "$c" "$TMP/meta/$(basename "$c")" || true
done
if command -v pm2 >/dev/null; then run pm2 save --force >/dev/null 2>&1 || true; \
  for u in root ubuntu; do h=$(getent passwd "$u" | cut -d: -f6); [[ -f "$h/.pm2/dump.pm2" ]] && run cp "$h/.pm2/dump.pm2" "$TMP/meta/pm2-dump-${u}.json" || true; done; fi
run tar -czf "$TMP/meta.tar.gz" -C "$TMP/meta" .
good "secrets + service configs archived"

# ---------------------------------------------------------------- 5. system
say "[5/6] system layer (/etc, /opt, /usr/local, systemd)"
EX=(--exclude=etc/mtab --exclude='*.sock' --exclude=etc/alternatives)
run tar -C / -czf "$TMP/system.tar.gz" "${EX[@]}" etc opt srv usr/local/bin usr/local/sbin var/spool/cron 2>/dev/null || warn "system tar reported errors"

if [[ "$INCLUDE_VOLUMES" == "yes" ]] && command -v docker >/dev/null; then
  mkdir -p "$TMP/vol"
  for v in $(docker volume ls -q 2>/dev/null | grep -vx "$DOCKER_MEDIA_VOLUME"); do
    say "      volume: $v"
    run docker run --rm -v "$v":/src:ro -v "$TMP/vol":/out alpine:3 tar -czf "/out/volume-${v}.tar.gz" -C /src . 2>/dev/null || warn "volume $v failed"
  done
  run tar -czf "$TMP/volumes.tar.gz" -C "$TMP/vol" . 2>/dev/null || true
fi
good "system layer archived"

# ------------------------------------------------------- 6. encrypt and ship
say "[6/6] encrypting, sealing, uploading"
enc() { openssl enc -aes-256-cbc -salt -pbkdf2 -iter 200000 -pass pass:"$PASS" -in "$1" -out "$2"; }
[[ "$DRY" == "no" ]] || { say "dry-run complete"; exit 0; }

enc "$TMP/db/database.sql.gz"  "$TMP/database.sql.gz.enc"
enc "$TMP/db/globals.sql.gz"   "$TMP/globals.sql.gz.enc"
enc "$TMP/storage/storage.tar.gz" "$TMP/storage.tar.gz.enc"
enc "$TMP/meta.tar.gz"        "$TMP/meta.tar.gz.enc"
enc "$TMP/system.tar.gz"      "$TMP/system.tar.gz.enc"
[[ -f "$TMP/volumes.tar.gz" ]] && enc "$TMP/volumes.tar.gz" "$TMP/volumes.tar.gz.enc"

M=""
for f in database.sql.gz globals.sql.gz storage.tar.gz meta.tar.gz system.tar.gz volumes.tar.gz; do
  [[ -f "$TMP/$f.enc" ]] || continue
  M+="\"${f%.gz}\": {\"file\":\"${f}.enc\",\"sha256\":\"$(sha256sum "$TMP/$f.enc" | cut -d' ' -f1)\",\"bytes\":$(stat -c%s "$TMP/$f.enc")},"
done
cat > "$TMP/manifest.json" <<JSON
{
  "brand": "NASVEN",
  "company": "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED",
  "engine": "full-vps-backup/1.0.0",
  "snapshotName": "${NAME}",
  "timestamp": "${TS}",
  "createdAtUtc": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "hostname": "$(hostname -s)",
  "deploymentMode": "${MODE}",
  "database": "${PG_DB}",
  "publicTables": ${DB_TABLES:-0},
  "encryption": "AES-256-CBC-PBKDF2-200K",
  "appDir": "${APP_DIR}",
  "members": { ${M%,} }
}
JSON

MEMBERS=(manifest.json)
for f in "$TMP"/*.enc; do [[ -e "$f" ]] && MEMBERS+=("$(basename "$f")"); done
tar -cf "$BUNDLE" -C "$TMP" "${MEMBERS[@]}"
chmod 600 "$BUNDLE"
SIZE=$(du -h "$BUNDLE" | cut -f1)
good "bundle: $BUNDLE ($SIZE)"

R2="false"
if [[ "$UPLOAD" == "yes" ]] && command -v rclone >/dev/null && rclone listremotes 2>/dev/null | grep -q "^${RCLONE_REMOTE%%:*}:"; then
  rclone copy "$BUNDLE" "$RCLONE_REMOTE" --checksum && R2="true" && good "uploaded to $RCLONE_REMOTE" || warn "rclone upload failed"
elif [[ "$UPLOAD" == "yes" ]]; then
  warn "rclone remote not configured - backup is LOCAL ONLY (3-2-1 rule not met)"
fi

find "$BACKUP_DIR" -maxdepth 1 -name 'nasven_snapshot_*.tar' -type f | sort -r | tail -n +$((RETENTION+1)) | xargs -r rm -f
[[ "$R2" == "true" ]] && rclone delete "$RCLONE_REMOTE" --min-age "${R2_KEEP_DAYS}d" 2>/dev/null || true

cat > "$STATUS" <<JSON
{
  "success": true,
  "snapshotName": "${NAME}",
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "bundleFile": "${BUNDLE}",
  "size": "${SIZE}",
  "encryption": "AES-256-CBC",
  "r2Synced": ${R2},
  "deploymentMode": "${MODE}",
  "publicTables": ${DB_TABLES:-0},
  "durationSeconds": $(( $(date +%s) - START )),
  "warnings": $(printf '%s\n' "${WARN[@]:-}" | jq -R . | jq -s . 2>/dev/null || echo '[]')
}
JSON
chmod 644 "$STATUS"
good "done in $(( $(date +%s) - START ))s | warnings: ${#WARN[@]}"
[[ ${#WARN[@]} -gt 0 ]] && printf '   - %s\n' "${WARN[@]}"
exit 0

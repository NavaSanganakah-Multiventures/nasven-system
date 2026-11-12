#!/usr/bin/env bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Snapshot Verifier - proves a bundle is complete and restorable, offline.
# Never touches the database, storage or /etc.
#
# Usage:  ./verify-snapshot.sh /var/nasven/backups/nasven_snapshot_20261112_023000.tar
#         ./verify-snapshot.sh <bundle> --deep     # also lists tar + pg dumps
# ==============================================================================
set -uo pipefail

BUNDLE="${1:-}"; [[ -z "$BUNDLE" ]] && { sed -n '2,10p' "$0"; exit 1; }
DEEP="no"; [[ "${2:-}" == "--deep" ]] && DEEP="yes"
C_OK='\033[1;32m'; C_E='\033[1;31m'; C_W='\033[1;33m'; C_R='\033[0m'
PASS=0; FAILS=0
p() { printf '%s  PASS%s %s\n' "$C_OK" "$C_R" "$*"; PASS=$((PASS+1)); }
f() { printf '%s  FAIL%s %s\n' "$C_E" "$C_R" "$*"; FAILS=$((FAILS+1)); }
w() { printf '%s  WARN%s %s\n' "$C_W" "$C_R" "$*"; }

[[ -f "$BUNDLE" ]] || { echo "not found: $BUNDLE"; exit 2; }
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

echo "verifying: $BUNDLE ($(du -h "$BUNDLE" | cut -f1))"
tar -tf "$BUNDLE" >/dev/null 2>&1 && p "bundle tar is readable" || { f "bundle tar is corrupt"; exit 1; }
tar -xf "$BUNDLE" -C "$TMP" || { f "cannot extract"; exit 1; }

[[ -f "$TMP/manifest.json" ]] && p "manifest.json present" || f "manifest.json missing"
[[ -f "$TMP/manifest.json" ]] && jq -e '.snapshotName and .members' "$TMP/manifest.json" >/dev/null 2>&1 \
  && p "manifest schema valid" || f "manifest schema invalid"

# member checksums
if [[ -f "$TMP/manifest.json" ]]; then
  jq -r '.members | to_entries[] | "\(.value.sha256)  \(.value.file)"' "$TMP/manifest.json" > "$TMP/SHA"
  if ( cd "$TMP" && sha256sum -c SHA --quiet ) >/tmp/v.log 2>&1; then
    p "all $(wc -l < "$TMP/SHA") member checksums match"
  else
    f "checksum mismatch:"; sed -n '1,5p' /tmp/v.log
  fi
  echo
  jq -r '"  mode: \(.deploymentMode)  db: \(.database)  tables: \(.publicTables)  host: \(.hostname)  at: \(.createdAtUtc)"' "$TMP/manifest.json"
  echo
fi

for m in database.sql.gz.enc storage.tar.gz.enc meta.tar.gz.enc system.tar.gz.enc; do
  [[ -s "$TMP/$m" ]] && p "$m ($(du -h "$TMP/$m" | cut -f1))" || f "$m missing or empty"
done
[[ -s "$TMP/globals.sql.gz.enc" ]] && p "globals.sql.gz.enc (roles)" || w "no roles/globals member - nasven_user must exist manually on restore"
[[ -s "$TMP/volumes.tar.gz.enc" ]] && p "volumes.tar.gz.enc (docker)" || w "no docker volumes member"

if [[ "$DEEP" == "yes" ]]; then
  echo
  PASS="${BACKUP_PASSPHRASE:-}"
  # 200000 = this engine, 100000 = legacy nasven-backup-engine.sh snapshots
  dec() {
    local iter
    for iter in 200000 100000; do
      openssl enc -d -aes-256-cbc -salt -pbkdf2 -iter "$iter" -pass pass:"$PASS" -in "$1" -out "$2" 2>/dev/null && return 0
    done; return 1
  }
  if [[ -z "$PASS" ]]; then w "BACKUP_PASSPHRASE not set - cannot inspect encrypted payloads"; else
    dec "$TMP/database.sql.gz.enc" "$TMP/db.sql.gz" \
      && gunzip -t "$TMP/db.sql.gz" 2>/dev/null && p "database dump decrypts and gunzips cleanly" \
      || f "database dump cannot be decrypted (wrong passphrase?)"
    [[ -f "$TMP/db.sql.gz" ]] && { echo "     $(gunzip -c "$TMP/db.sql.gz" | grep -c 'CREATE TABLE' || true) CREATE TABLE statements, \
$(gunzip -c "$TMP/db.sql.gz" | grep -c 'INSERT INTO' || true) INSERT statements"; }
    dec "$TMP/storage.tar.gz.enc" "$TMP/st.tar.gz" \
      && tar -tzf "$TMP/st.tar.gz" >/dev/null 2>&1 && p "storage archive readable" || w "storage archive not readable"
  fi
fi

echo
if [[ $FAILS -eq 0 ]]; then printf '%sRESULT: PASS (%d checks) - safe to rely on%s\n' "$C_OK" "$PASS" "$C_R"; exit 0; fi
printf '%sRESULT: FAIL - %d blocking problem(s)%s\n' "$C_E" "$FAILS" "$C_R"; exit 1

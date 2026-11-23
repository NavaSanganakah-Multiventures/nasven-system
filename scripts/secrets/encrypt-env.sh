#!/usr/bin/env bash
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
#
# Encrypt or decrypt the VPS environment file with SOPS + age.
#
#   ./scripts/secrets/encrypt-env.sh encrypt /path/to/.env
#   ./scripts/secrets/encrypt-env.sh decrypt
#
# The plaintext never leaves the machine it runs on. Only ciphertext is written
# into secrets/, which is safe to commit.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TARGET="$REPO_ROOT/secrets/vps.enc.env"
CONFIG="$REPO_ROOT/.sops.yaml"

die() { echo "error: $*" >&2; exit 1; }

command -v sops >/dev/null 2>&1 || die "sops is not installed. See docs/secrets-backup.md."
command -v age  >/dev/null 2>&1 || die "age is not installed. See docs/secrets-backup.md."

case "${1:-}" in
  encrypt)
    SRC="${2:-}"
    [ -n "$SRC" ] || die "usage: encrypt-env.sh encrypt /path/to/.env"
    [ -f "$SRC" ] || die "no such file: $SRC"

    # Refuse to encrypt a file that is not actually a dotenv, because a wrong
    # file silently becoming the credential archive is worse than no archive.
    grep -qE '^[A-Z_][A-Z0-9_]*=' "$SRC" || die "$SRC does not look like a dotenv file"

    # age key: SOPS_AGE_KEY_FILE, or the default location.
    export SOPS_AGE_KEY_FILE="${SOPS_AGE_KEY_FILE:-$HOME/.config/sops/age/keys.txt}"
    [ -f "$SOPS_AGE_KEY_FILE" ] || die "age key not found at $SOPS_AGE_KEY_FILE"

    sops --encrypt --input-type dotenv --output-type dotenv "$SRC" > "$TARGET"
    echo "encrypted -> secrets/vps.enc.env ($(wc -l < "$TARGET") lines)"
    echo
    echo "Check that it is ciphertext before committing:"
    echo "  head -3 secrets/vps.enc.env"
    ;;

  decrypt)
    export SOPS_AGE_KEY_FILE="${SOPS_AGE_KEY_FILE:-$HOME/.config/sops/age/keys.txt}"
    [ -f "$TARGET" ] || die "nothing to decrypt: secrets/vps.enc.env is missing"

    # Write to a private temp file, never to stdout, so a decrypt cannot end up
    # in a shell history or a CI log.
    OUT="$(mktemp)"
    chmod 600 "$OUT"
    sops --decrypt --input-type dotenv --output-type dotenv "$TARGET" > "$OUT"
    echo "decrypted -> $OUT (mode 600)"
    echo "Move it into place yourself, then delete it:"
    echo "  sudo install -m 600 -o root -g root $OUT /opt/nasven/.env"
    echo "  rm -f $OUT"
    ;;

  *)
    die "usage: encrypt-env.sh {encrypt /path/to/.env | decrypt}"
    ;;
esac

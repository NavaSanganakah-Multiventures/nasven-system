#!/usr/bin/env bash
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
#
# Encrypt or decrypt a credential archive with SOPS + age.
#
#   ./scripts/secrets/encrypt-env.sh encrypt vps  /opt/nasven/.env
#   ./scripts/secrets/encrypt-env.sh encrypt oidc ./oidc.env
#   ./scripts/secrets/encrypt-env.sh decrypt vps
#
# The name picks the archive: secrets/<name>.enc.env. It defaults to "vps" when
# only a path is given, so the old one-argument form still works.
#
# The plaintext never leaves the machine it runs on. Only ciphertext is written
# into secrets/, which is safe to commit.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
CONFIG="$REPO_ROOT/.sops.yaml"

die() { echo "error: $*" >&2; exit 1; }

command -v sops >/dev/null 2>&1 || die "sops is not installed. See docs/secrets-backup.md."
command -v age  >/dev/null 2>&1 || die "age is not installed. See docs/secrets-backup.md."

# age key: SOPS_AGE_KEY_FILE, or the default location. It is never read from the
# repository and never from CI — a CI-held key turns every workflow edit into a
# full credential leak.
export SOPS_AGE_KEY_FILE="${SOPS_AGE_KEY_FILE:-$HOME/.config/sops/age/keys.txt}"

[ -f "$CONFIG" ] || die "no .sops.yaml at the repository root. See docs/secrets-backup.md."
[ -f "$SOPS_AGE_KEY_FILE" ] || die "age key not found at $SOPS_AGE_KEY_FILE"

encrypt() {
  local name="$1" src="$2"
  local target="$REPO_ROOT/secrets/$name.enc.env"

  [ -f "$src" ] || die "no such file: $src"

  # Refuse to encrypt a file that is not actually a dotenv, because a wrong file
  # silently becoming the credential archive is worse than no archive.
  grep -qE '^[A-Z_][A-Z0-9_]*=' "$src" || die "$src does not look like a dotenv file"

  # SOPS chooses its creation rule from the path it is given, and that path is the
  # input — /opt/nasven/.env — which matches no rule in .sops.yaml. --filename-override
  # makes it judge the file by the archive name instead, which is the path the rule
  # is written against.
  sops --encrypt --input-type dotenv --output-type dotenv \
    --filename-override "secrets/$name.enc.env" "$src" > "$target"

  echo "encrypted -> secrets/$name.enc.env ($(wc -l < "$target") lines)"
  echo
  echo "Check that it is ciphertext before committing:"
  echo "  head -3 secrets/$name.enc.env"
  echo "Then: git add secrets/$name.enc.env && git commit"
}

decrypt() {
  local name="$1"
  local target="$REPO_ROOT/secrets/$name.enc.env"

  [ -f "$target" ] || die "nothing to decrypt: secrets/$name.enc.env is missing"

  # Write to a private temp file, never to stdout, so a decrypt cannot end up in
  # a shell history or a CI log.
  local out
  out="$(mktemp)"
  chmod 600 "$out"
  sops --decrypt --input-type dotenv --output-type dotenv "$target" > "$out"

  echo "decrypted -> $out (mode 600)"
  if [ "$name" = "vps" ]; then
    echo "Move it into place yourself, then delete it:"
    echo "  sudo install -m 600 -o root -g root $out /opt/nasven/.env"
  else
    echo "This archive is not the VPS environment; read it, use what you need, then:"
  fi
  echo "  rm -f $out"
}

case "${1:-}" in
  encrypt)
    if [ $# -ge 3 ]; then
      encrypt "$2" "$3"
    elif [ $# -eq 2 ]; then
      encrypt vps "$2"
    else
      die "usage: encrypt-env.sh encrypt [name] /path/to/.env"
    fi
    ;;
  decrypt)
    decrypt "${2:-vps}"
    ;;
  *)
    die "usage: encrypt-env.sh {encrypt [name] /path/to/.env | decrypt [name]}"
    ;;
esac

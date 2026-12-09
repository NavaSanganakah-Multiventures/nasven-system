#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Merge CI-provided application secrets into the VPS Docker stack's .env.
#
# Input (environment):
#   APP_DIR                application root containing .env (default: cwd)
#   NASVEN_APP_SECRETS_B64 base64 JSON { KEY: "value" } — see
#                          infrastructure/scripts/pack-app-secrets.py
#
# Semantics:
#   - Keys present in the payload REPLACE existing .env lines; keys absent
#     from the payload are left untouched (rotate one secret, keep the rest).
#   - .env is kept at mode 600.
#   - Only key NAMES are logged; values are never echoed.
#
# Invoked two ways (both supported by this file):
#   bash infrastructure/scripts/sync-vps-env.sh                       (from docker-deploy.sh)
#   ssh host "APP_DIR=... NASVEN_APP_SECRETS_B64=... bash -s" < sync-vps-env.sh
# ==============================================================================

set -euo pipefail

APP_DIR="${APP_DIR:-$(pwd)}"
cd "$APP_DIR"

if [ ! -f .env ]; then
    echo "[sync-vps-env] ERROR: $APP_DIR/.env is missing. Run infrastructure/scripts/setup-vps.sh once." >&2
    exit 1
fi

if [ -z "${NASVEN_APP_SECRETS_B64:-}" ]; then
    echo "[sync-vps-env] NASVEN_APP_SECRETS_B64 not set; .env left untouched."
    exit 0
fi

chmod 600 .env

python3 - <<'PY'
import base64
import json
import os
import pathlib

secrets = json.loads(base64.b64decode(os.environ["NASVEN_APP_SECRETS_B64"]))
path = pathlib.Path(".env")

lines = path.read_text().splitlines()
out, seen = [], set()
for line in lines:
    stripped = line.strip()
    if stripped and not stripped.startswith("#") and "=" in stripped:
        key = line.split("=", 1)[0].strip()
        if key in secrets:
            if key not in seen:
                out.append(f"{key}={secrets[key]}")
                seen.add(key)
            continue
    out.append(line)

for key, value in secrets.items():
    if key not in seen:
        out.append(f"{key}={value}")

path.write_text("\n".join(out) + "\n")
os.chmod(".env", 0o600)
print(f"[sync-vps-env] Merged {len(secrets)} secret(s) into .env: {', '.join(sorted(secrets))}")
PY

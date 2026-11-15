#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Selective VPS Deployment — builds and restarts ONLY the apps that changed.
#
# Usage:  bash infrastructure/scripts/deploy-selective.sh [TARGETS] [SKIP_BACKUP]
#   TARGETS      auto (default) | all | comma list of app keys
#                keys: core-api, nasven-site, navasanganakah-site, admin, lms,
#                      crm, books, astrology, yagya-ashram, marketplace, portal
#   SKIP_BACKUP  false (default) | true
#
# "auto" diffs the current HEAD against the SHA recorded by the previous
# successful deploy (kept in .nasven-last-deployed-sha). On a first run, or if
# that file is missing, every app is treated as changed — better to rebuild
# everything once than to leave a half-deployed VPS.
#
# Exit codes: 0 success, non-zero stops the caller (the workflow fails loudly).
# ==============================================================================

set -euo pipefail

APP_DIR="${APP_DIR:-/home/ubuntu/nasven-backend}"
TARGETS="${1:-auto}"
SKIP_BACKUP="${2:-false}"
MARKER="$APP_DIR/.nasven-last-deployed-sha"

cd "$APP_DIR"

# --- app registry -------------------------------------------------------------
# key | pm2 name | directory | internal port
REGISTRY=(
  "core-api|nasven-core-api|backend/services/core-api|3000"
  "nasven-site|nasven-site|frontend/apps/nasven-site|3001"
  "navasanganakah-site|navasanganakah-site|frontend/apps/navasanganakah-site|3002"
  "admin|nasven-admin-portal|frontend/apps/admin|3100"
  "lms|nasven-app-lms|frontend/apps/lms|3101"
  "crm|nasven-app-crm|frontend/apps/crm|3102"
  "books|nasven-app-books|frontend/apps/books|3103"
  "astrology|nasven-app-astrology|frontend/apps/astrology|3104"
  "yagya-ashram|nasven-app-yagya-ashram|frontend/apps/yagya-ashram|3105"
  "marketplace|nasven-app-marketplace|frontend/apps/marketplace|3106"
  "portal|nasven-app-portal|frontend/apps/portal|3107"
)

field() { # field <registry line> <1-based index>
  echo "$1" | cut -d'|' -f"$2"
}

echo "=================================================================="
echo " NASVEN SELECTIVE DEPLOY"
echo " Directory : $APP_DIR"
echo " Targets   : $TARGETS"
echo " Backup    : $([ "$SKIP_BACKUP" = "true" ] && echo SKIPPED || echo yes)"
echo " Time      : $(date)"
echo "=================================================================="

# --- 1. pull ------------------------------------------------------------------
echo "[1/7] Pulling main (fast-forward only, never resets local state)..."
git fetch --quiet origin main
BEFORE_SHA="$(git rev-parse HEAD)"
git pull --ff-only origin main
AFTER_SHA="$(git rev-parse HEAD)"
echo "      ${BEFORE_SHA:0:7} -> ${AFTER_SHA:0:7}"

# --- 2. work out what to build -------------------------------------------------
echo "[2/7] Resolving targets..."

CHANGED=""
if [ "$TARGETS" = "all" ]; then
  CHANGED="all"
elif [ "$TARGETS" != "auto" ]; then
  CHANGED="$(echo "$TARGETS" | tr ',' ' ')"
else
  if [ -f "$MARKER" ]; then
    BASE_SHA="$(cat "$MARKER" | tr -d '[:space:]')"
  else
    echo "      no previous deploy marker — treating every app as changed"
    BASE_SHA=""
  fi

  if [ -z "$BASE_SHA" ] || ! git cat-file -e "$BASE_SHA^{commit}" 2>/dev/null; then
    CHANGED="all"
  else
    DIFF="$(git diff --name-only "$BASE_SHA" "$AFTER_SHA")"
    if [ -z "$DIFF" ]; then
      echo "      no file changes since $BASE_SHA — nothing to build"
      CHANGED=""
    fi
    # Root dependency changes can affect every app.
    if echo "$DIFF" | grep -qE '^(package\.json|package-lock\.json)$'; then
      CHANGED="all"
    fi
    if [ "$CHANGED" != "all" ]; then
      while IFS= read -r line; do
        key="$(field "$line" 1)"
        dir="$(field "$line" 3)"
        if [ "$key" = "core-api" ]; then
          echo "$DIFF" | grep -qE '^(backend/|package\.json)' && CHANGED="$CHANGED core-api"
        elif echo "$DIFF" | grep -qE "^${dir}/"; then
          CHANGED="$CHANGED $key"
        fi
      done < <(printf '%s\n' "${REGISTRY[@]}")
    fi
  fi
fi

if [ "$CHANGED" = "all" ]; then
  CHANGED=""
  for line in "${REGISTRY[@]}"; do CHANGED="$CHANGED $(field "$line" 1)"; done
fi

# de-duplicate, keep order
ORDERED=""
for line in "${REGISTRY[@]}"; do
  key="$(field "$line" 1)"
  for want in $CHANGED; do
    if [ "$want" = "$key" ]; then ORDERED="$ORDERED $key"; break; fi
  done
done
CHANGED="$ORDERED"

if [ -z "$(echo "$CHANGED" | tr -d ' ')" ]; then
  echo "      nothing to build or restart."
  echo "$AFTER_SHA" > "$MARKER"
  exit 0
fi

echo "      will build/restart:$CHANGED"

# --- 3. backup BEFORE anything touches the database ---------------------------
echo "[3/7] Pre-deploy backup..."
if [ "$SKIP_BACKUP" = "true" ]; then
  echo "      SKIPPED by request. This is recorded in the log on purpose."
else
  if [ ! -f "$APP_DIR/infrastructure/backups/nasven-backup-engine.sh" ]; then
    echo "[ERROR] backup engine missing — refusing to continue without a backup."
    exit 1
  fi
  if ! bash "$APP_DIR/infrastructure/backups/nasven-backup-engine.sh"; then
    echo "[ERROR] backup failed — stopping before migrations touch production."
    exit 1
  fi
  echo "      backup completed"
fi

# --- 4. dependencies ----------------------------------------------------------
echo "[4/7] Installing root dependencies..."
npm install --legacy-peer-deps --quiet

# --- 5. migrations ------------------------------------------------------------
echo "[5/7] Applying migrations and system scripts..."
if [ -f "$APP_DIR/infrastructure/scripts/migrate-db.sh" ]; then
  chmod +x "$APP_DIR/infrastructure/scripts/migrate-db.sh"
  bash "$APP_DIR/infrastructure/scripts/migrate-db.sh"
fi
if [ -f "$APP_DIR/infrastructure/scripts/run-scripts.sh" ]; then
  chmod +x "$APP_DIR/infrastructure/scripts/run-scripts.sh"
  bash "$APP_DIR/infrastructure/scripts/run-scripts.sh"
fi

# --- 6. build + restart only what changed -------------------------------------
echo "[6/7] Building and restarting selected apps..."
for line in "${REGISTRY[@]}"; do
  key="$(field "$line" 1)"
  name="$(field "$line" 2)"
  dir="$(field "$line" 3)"
  port="$(field "$line" 4)"

  selected=false
  for want in $CHANGED; do [ "$want" = "$key" ] && selected=true && break; done
  if [ "$selected" != "true" ]; then
    echo "      -- $key : unchanged, leaving it alone"
    continue
  fi

  echo "      -- $key ($name, port $port)"
  if [ "$key" != "core-api" ]; then
    if [ ! -d "$APP_DIR/$dir" ]; then
      echo "         [skip] $dir does not exist on this VPS"
      continue
    fi
    ( cd "$APP_DIR/$dir" \
      && npm install --legacy-peer-deps --quiet \
      && npm run build --if-present )
  fi

  pm2 restart "$name" --update-env \
    || pm2 start "$APP_DIR/infrastructure/pm2/ecosystem.config.js" --only "$name"
  echo "         restarted"
done

pm2 save

# --- 7. verify ----------------------------------------------------------------
echo "[7/7] Health checks..."
FAILED=0
for line in "${REGISTRY[@]}"; do
  key="$(field "$line" 1)"
  port="$(field "$line" 4)"
  selected=false
  for want in $CHANGED; do [ "$want" = "$key" ] && selected=true && break; done
  [ "$selected" = "true" ] || continue

  ok=false
  for i in $(seq 1 20); do
    if curl -sf "http://127.0.0.1:${port}/health" >/dev/null 2>&1 \
       || curl -sf "http://127.0.0.1:${port}/api/health" >/dev/null 2>&1 \
       || curl -sf "http://127.0.0.1:${port}/" >/dev/null 2>&1; then
      ok=true; break
    fi
    sleep 2
  done
  if [ "$ok" = "true" ]; then
    echo "      OK   $key on :$port"
  else
    echo "      FAIL $key on :$port did not answer"
    FAILED=1
  fi
done

if [ "$FAILED" -ne 0 ]; then
  echo "[ERROR] one or more apps did not come back up. The deploy marker was NOT updated,"
  echo "        so the next run will try these apps again."
  exit 1
fi

echo "$AFTER_SHA" > "$MARKER"
echo "Deployment complete. Marker updated to ${AFTER_SHA:0:7}."

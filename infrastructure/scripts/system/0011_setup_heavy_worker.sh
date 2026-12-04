#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0011: Python Heavy Worker (FastAPI + WeasyPrint) on Port 8000
#
# Runs exactly once through run-scripts.sh. Creates the worker virtualenv,
# installs the WeasyPrint/Pango runtime libraries, and registers the
# `nasven-heavy-worker` PM2 process with a single Uvicorn worker (safe on a
# 2 GB Lightsail instance). Idempotent when replayed manually.
# ==============================================================================

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
WORKER_DIR="$APP_DIR/backend/services/heavy-worker"
VENV_DIR="$WORKER_DIR/venv"
ENV_FILE="$APP_DIR/.env"

echo "=================================================================="
echo "[SYSTEM-0011] INSTALLING PYTHON HEAVY WORKER (PORT 8000)"
echo "=================================================================="

if [ ! -f "$ENV_FILE" ]; then
    echo "[ERROR] $ENV_FILE not found. Run infrastructure/scripts/setup-vps.sh first."
    exit 1
fi

if [ ! -f "$WORKER_DIR/requirements.txt" ]; then
    echo "[ERROR] $WORKER_DIR/requirements.txt not found."
    exit 1
fi

if ! command -v python3 >/dev/null 2>&1; then
    echo "[ERROR] python3 is not installed."
    exit 1
fi

echo "[SYSTEM-0011] Installing Python and WeasyPrint runtime packages..."
sudo apt-get update -y
sudo apt-get install -y \
    python3-venv \
    python3-dev \
    libcairo2 \
    libgdk-pixbuf-2.0-0 \
    libffi-dev \
    shared-mime-info

if [ ! -x "$VENV_DIR/bin/python" ]; then
    echo "[SYSTEM-0011] Creating virtualenv at $VENV_DIR..."
    python3 -m venv "$VENV_DIR"
fi

echo "[SYSTEM-0011] Installing Python requirements (one time, may take a few minutes)..."
"$VENV_DIR/bin/pip" install --upgrade pip --quiet
"$VENV_DIR/bin/pip" install --quiet -r "$WORKER_DIR/requirements.txt"

# Load the repo-root .env so INTERNAL_WORKER_SECRET matches the core-api.
set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

echo "[SYSTEM-0011] Registering PM2 process nasven-heavy-worker..."
cd "$WORKER_DIR"
pm2 delete nasven-heavy-worker >/dev/null 2>&1 || true
pm2 start "$VENV_DIR/bin/uvicorn" \
    --name nasven-heavy-worker \
    --interpreter none \
    -- app.main:app --host 127.0.0.1 --port 8000 --workers 1
pm2 save

echo "[SYSTEM-0011] Waiting for heavy worker health on 127.0.0.1:8000..."
for _ in $(seq 1 30); do
    if curl -sf http://127.0.0.1:8000/health >/dev/null 2>&1; then
        echo "[SYSTEM-0011] Heavy worker is UP."
        echo "=================================================================="
        exit 0
    fi
    sleep 1
done

echo "[ERROR] Heavy worker health check failed. Recent logs:"
pm2 logs nasven-heavy-worker --lines 30 --nostream 2>/dev/null || true
exit 1

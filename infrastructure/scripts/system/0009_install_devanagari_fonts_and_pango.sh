#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0009: Devanagari (Hindi) Fonts, Pango & HarfBuzz Engine Installer
#
# Installs system Devanagari typography packages and libraries for high-precision
# authentic Hindi horoscope rendering:
#   - fonts-deva, fonts-lohit-deva, fonts-gargi (Devanagari Unicode TTF fonts)
#   - libpango-1.0-0, libpangocairo-1.0-0, libpangoft2-1.0-0 (Pango text shaper)
#   - libharfbuzz0b (HarfBuzz OpenType layout engine)
#   - poppler-utils (PDF inspection & rasterization tools)
#   - weasyprint (in heavy-worker venv)
# ==============================================================================

set -euo pipefail

echo "=================================================================="
echo "[SYSTEM-0009] INSTALLING DEVANAGARI FONTS & PANGO SHAPING ENGINE"
echo "=================================================================="

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"

export DEBIAN_FRONTEND=noninteractive

echo "[SYSTEM-0009] Updating package indices..."
sudo apt-get update -y

echo "[SYSTEM-0009] Installing Devanagari fonts and Pango libraries..."
sudo apt-get install -y \
  fonts-noto-core \
  fonts-lohit-deva \
  fonts-deva \
  libpango-1.0-0 \
  libpangocairo-1.0-0 \
  libpangoft2-1.0-0 \
  libharfbuzz0b \
  poppler-utils

if command -v fc-cache >/dev/null 2>&1; then
  echo "[SYSTEM-0009] Refreshing font cache..."
  sudo fc-cache -f
fi

WORKER_VENV="$APP_DIR/backend/services/heavy-worker/venv"
if [ -d "$WORKER_VENV" ]; then
  echo "[SYSTEM-0009] Syncing heavy-worker Python dependencies (pinned WeasyPrint/pydyf)..."
  "$WORKER_VENV/bin/pip" install --quiet -r "$APP_DIR/backend/services/heavy-worker/requirements.txt" || true
fi

echo "[SYSTEM-0009] DEVANAGARI FONTS & PANGO SHAPING ENGINE INSTALLED SUCCESSFULLY!"

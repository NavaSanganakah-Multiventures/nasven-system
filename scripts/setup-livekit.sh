#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Standalone LiveKit WebRTC Server Installer & Service Manager for Dedicated VPS
# ==============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MIGRATION_SCRIPT="$SCRIPT_DIR/system/0002_setup_livekit_server.sh"

if [ -f "$MIGRATION_SCRIPT" ]; then
    chmod +x "$MIGRATION_SCRIPT"
    bash "$MIGRATION_SCRIPT"
else
    echo "[ERROR] Missing $MIGRATION_SCRIPT"
    exit 1
fi

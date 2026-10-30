#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# 1-Click Remote SSH Deployment & Migration Trigger
# Runs Deployment, Migrations, and Staging Mirror remotely over SSH
# Monorepo layout: repo root contains infrastructure/scripts/
# ==============================================================================

set -euo pipefail

if [ -z "${1:-}" ]; then
    echo "=================================================================="
    echo "NASVEN REMOTE SSH DEPLOYMENT TOOL"
    echo "Usage: bash infrastructure/scripts/remote-deploy.sh <TARGET_VPS_IP> [SSH_USER] [SSH_PORT]"
    echo "Example: bash infrastructure/scripts/remote-deploy.sh 185.192.x.x ubuntu 22"
    echo "=================================================================="
    exit 1
fi

TARGET_IP="$1"
TARGET_USER="${2:-ubuntu}"
TARGET_PORT="${3:-22}"

echo "=================================================================="
echo "🚀 INITIATING REMOTE SSH DEPLOYMENT"
echo "Target VPS: $TARGET_USER@$TARGET_IP:$TARGET_PORT"
echo "=================================================================="

# Test SSH Connection
if ! ssh -q -p "$TARGET_PORT" -o ConnectTimeout=5 "$TARGET_USER@$TARGET_IP" exit; then
    echo "🚨 [ERROR] Cannot connect via SSH to $TARGET_USER@$TARGET_IP:$TARGET_PORT"
    exit 1
fi

echo "✓ Connected via SSH. Executing automated auto-deploy.sh on remote server..."

# Trigger remote deployment
ssh -p "$TARGET_PORT" "$TARGET_USER@$TARGET_IP" bash -s << 'EOF'
    set -e
    if [ -d ~/nasven-backend ]; then
        cd ~/nasven-backend
    elif [ -d /var/nasven ]; then
        cd /var/nasven
    else
        echo '🚨 Nasven backend directory not found on remote server!'
        exit 1
    fi

    chmod +x infrastructure/scripts/*.sh 2>/dev/null || true
    bash infrastructure/scripts/auto-deploy.sh
EOF

echo "=================================================================="
echo "🎉 REMOTE DEPLOYMENT & MIGRATION TRIGGER COMPLETED!"
echo "=================================================================="
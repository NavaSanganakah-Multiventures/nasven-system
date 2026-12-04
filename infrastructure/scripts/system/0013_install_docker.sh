#!/bin/bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# System Script 0013: Docker Engine + Compose Plugin
#
# Idempotent. Installs Docker CE from the official convenience script, enables
# the daemon and adds the deploy user to the docker group. All production
# services then run through `docker compose` instead of PM2/systemd units.
# ==============================================================================

set -e

DEPLOY_USER="${SUDO_USER:-${USER:-ubuntu}}"

echo "[SYSTEM-0013] Ensuring Docker Engine and Compose plugin are installed..."

if ! command -v docker >/dev/null 2>&1; then
    echo "[SYSTEM-0013] Installing Docker from the official get.docker.com script..."
    curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
    sudo sh /tmp/get-docker.sh
    rm -f /tmp/get-docker.sh
else
    echo "[SYSTEM-0013] Docker already installed: $(docker --version)"
fi

sudo systemctl enable docker >/dev/null 2>&1 || true
sudo systemctl start docker

if ! docker compose version >/dev/null 2>&1; then
    echo "[SYSTEM-0013] Installing the Compose plugin..."
    sudo apt-get update -y
    sudo apt-get install -y docker-compose-plugin
fi

if ! id -nG "$DEPLOY_USER" | grep -qw docker; then
    echo "[SYSTEM-0013] Adding $DEPLOY_USER to the docker group (re-login not required for sudo docker)."
    sudo usermod -aG docker "$DEPLOY_USER"
fi

# Keep the image store from filling a 60 GB disk.
sudo tee /etc/docker/daemon.json >/dev/null <<'JSON'
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "3" }
}
JSON
sudo systemctl restart docker

echo "[SYSTEM-0013] Docker: $(sudo docker --version)"
echo "[SYSTEM-0013] Compose: $(sudo docker compose version)"

#!/usr/bin/env bash
#
# Prepares a Linux machine to act as a GitHub Actions self-hosted runner for the
# NASVEN Jyotish Android release build.
#
# Tested layout: Ubuntu 22.04 / 24.04, x86_64 or arm64.
#
# Hardware this needs (a Flutter release build is heavy):
#   RAM      : 4 GB absolute minimum, 8 GB comfortable
#   CPU      : 2 vCPU minimum, 4 recommended
#   Disk     : 30 GB free (Flutter SDK ~2.5 GB, Android SDK ~6 GB, Gradle + pub caches ~8 GB)
#
# A 512 MB / 1 GB free-tier VM will not finish this build; Gradle alone is given
# a 3 GB heap by android/gradle.properties.
#
# Usage:
#   1. GitHub → repo → Settings → Actions → Runners → New self-hosted runner
#      copy the --url and --token it shows, then:
#        sudo ./setup-android-runner.sh <runner-url> <runner-token>
#   2. Set the repository variable RUNNER_LABELS=self-hosted so the release
#      workflow picks this machine (Settings → Secrets and variables → Actions
#      → Variables → New repository variable).

set -euo pipefail

RUNNER_URL="${1:?usage: setup-android-runner.sh <runner-url> <runner-token> [runner-name]}"
RUNNER_TOKEN="${2:?usage: setup-android-runner.sh <runner-url> <runner-token> [runner-name]}"
RUNNER_NAME="${3:-nasven-android}"
RUNNER_DIR="${RUNNER_DIR:-/opt/actions-runner}"
FLUTTER_VERSION="3.50.1"
ANDROID_PLATFORM="android-36"
BUILD_TOOLS="36.0.0"
NDK_VERSION="28.2.13676358"

log() { printf '\n=== %s\n' "$*"; }

if [ "$(id -u)" -ne 0 ]; then
  echo "Run with sudo: this installs packages and a system service." >&2
  exit 1
fi

ARCH="$(uname -m)"
case "$ARCH" in
  x86_64) RUNNER_ARCH="x64" ;;
  aarch64|arm64) RUNNER_ARCH="arm64" ;;
  *) echo "Unsupported architecture: $ARCH" >&2; exit 1 ;;
esac

log "Host check"
RAM_MB=$(awk '/MemTotal/ {printf "%d", $2/1024}' /proc/meminfo)
DISK_GB=$(df -BG --output=avail / | tail -1 | tr -dc '0-9')
echo "RAM: ${RAM_MB} MB | free disk: ${DISK_GB} GB | arch: ${ARCH}"
if [ "$RAM_MB" -lt 3500 ]; then
  echo "WARNING: under 4 GB RAM — the Gradle step will likely be killed." >&2
fi
if [ "$DISK_GB" -lt 25 ]; then
  echo "WARNING: under 25 GB free disk — the SDKs and caches will not fit." >&2
fi

log "Base packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq curl git unzip xz-utils zip libglu1-mesa openjdk-21-jdk-headless \
  >/dev/null

log "Android SDK command line tools"
export ANDROID_HOME=/opt/android-sdk
export ANDROID_SDK_ROOT="$ANDROID_HOME"
mkdir -p "$ANDROID_HOME/cmdline-tools"
if [ ! -d "$ANDROID_HOME/cmdline-tools/latest" ]; then
  curl -sSL -o /tmp/cmdline-tools.zip \
    https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
  unzip -q /tmp/cmdline-tools.zip -d /tmp/cmdline-tools
  mv /tmp/cmdline-tools/cmdline-tools "$ANDROID_HOME/cmdline-tools/latest"
  rm -rf /tmp/cmdline-tools /tmp/cmdline-tools.zip
fi
yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses >/dev/null 2>&1 || true
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" \
  "platform-tools" "platforms;${ANDROID_PLATFORM}" "build-tools;${BUILD_TOOLS}" \
  "ndk;${NDK_VERSION}" "cmake;3.22.1" >/dev/null

log "Flutter ${FLUTTER_VERSION}"
if [ ! -d /opt/flutter ]; then
  git clone --depth 1 --branch "${FLUTTER_VERSION}" \
    https://github.com/flutter/flutter.git /opt/flutter
fi
export PATH="/opt/flutter/bin:$PATH"
git config --global --add safe.directory /opt/flutter
flutter --version
flutter precache --android

log "GitHub Actions runner ${RUNNER_NAME}"
mkdir -p "$RUNNER_DIR"
if [ ! -f "$RUNNER_DIR/config.sh" ]; then
  RUNNER_TGZ="actions-runner-linux-${RUNNER_ARCH}-2.329.0.tar.gz"
  curl -sSL -o "/tmp/${RUNNER_TGZ}" \
    "https://github.com/actions/runner/releases/download/v2.329.0/${RUNNER_TGZ}"
  tar xzf "/tmp/${RUNNER_TGZ}" -C "$RUNNER_DIR"
  rm -f "/tmp/${RUNNER_TGZ}"
fi
chown -R runner:runner "$RUNNER_DIR" 2>/dev/null || true

if [ ! -f "$RUNNER_DIR/.runner" ]; then
  sudo -u runner "$RUNNER_DIR/config.sh" \
    --url "$RUNNER_URL" --token "$RUNNER_TOKEN" \
    --name "$RUNNER_NAME" --labels "self-hosted,linux,android" \
    --work "$RUNNER_DIR/_work" --unattended
fi

log "Service"
cd "$RUNNER_DIR"
./svc.sh install runner >/dev/null
./svc.sh start
./svc.sh status || true

cat <<EOF

Done.

Environment the job needs (the workflow sets these too, but keep them here for
manual runs):
  export ANDROID_HOME=${ANDROID_HOME}
  export ANDROID_SDK_ROOT=${ANDROID_HOME}
  export PATH=/opt/flutter/bin:\$PATH

Last step in GitHub:
  Settings → Secrets and variables → Actions → Variables → New repository variable
    RUNNER_LABELS = self-hosted

Without that variable the release workflow keeps using GitHub-hosted runners, so
nothing breaks while you test this machine.
EOF

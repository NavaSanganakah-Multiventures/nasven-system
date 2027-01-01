#!/bin/bash
# Pure version contract + mock runtime checks (never installs or restores).
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
source "$REPO/infrastructure/scripts/node22-runtime.sh"
for version in v22.24.0 v22.24.1 v22.25.0; do
    node22_version_allowed "$version"
done
for version in v20.20.2 v22.12.0 v22.23.99 v23.1.0 v24.0.0 v22.24.0-rc.1 invalid; do
    ! node22_version_allowed "$version" || exit 1
done
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
cat > "$TMP/node" <<'MOCK'
#!/bin/bash
printf '%s\n' "$FIXTURE_NODE"
MOCK
cat > "$TMP/npm" <<'MOCK'
#!/bin/bash
[[ "$FIXTURE_NPM" == yes ]]
MOCK
chmod +x "$TMP/"*
export PATH="$TMP:$PATH"
dpkg-query() { printf '%s' "${FIXTURE_NPM_PACKAGE:-absent}"; }
export FIXTURE_NODE=v22.24.0 FIXTURE_NPM=yes
node22_runtime_ready
node22_install_allowed
FIXTURE_NPM=no
! node22_runtime_ready || exit 1
FIXTURE_NPM=yes
FIXTURE_NODE=v20.20.2
! node22_runtime_ready || exit 1
node22_install_allowed
FIXTURE_NODE=v24.0.0
! node22_runtime_ready || exit 1
! node22_install_allowed || exit 1
FIXTURE_NODE=unknown
! node22_runtime_ready || exit 1
! node22_install_allowed || exit 1
FIXTURE_NODE=v18.20.0
FIXTURE_NPM_PACKAGE=installed
! node22_install_allowed || exit 1
FIXTURE_NPM_PACKAGE=absent
node22_install_allowed
echo "Node22 host runtime version guard: PASS"

# An altered signing key must fail before touching the host.
(
    curl() { printf 'invalid signing key' > "${!#}"; }
    sudo() { touch "$TMP/privileged"; return 1; }
    install() { touch "$TMP/privileged"; return 1; }
    apt-get() { touch "$TMP/privileged"; return 1; }
    ! node22_configure_repo || exit 1
    [[ ! -e "$TMP/privileged" ]]
)

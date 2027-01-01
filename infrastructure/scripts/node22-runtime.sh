#!/bin/bash
# Host bootstrap/restore contract for the core API Node 22.24.0+ LTS line.
# Sourcing this file has no side effects.
node22_version_allowed() {
    [[ "$1" =~ ^v22\.([0-9]+)\.([0-9]+)$ ]] || return 1
    (( 10#${BASH_REMATCH[1]} >= 24 ))
}

node22_runtime_ready() {
    local installed
    installed=$(node --version 2>/dev/null) || return 1
    node22_version_allowed "$installed" && npm --version >/dev/null 2>&1
}

# Fresh install / upgrade only; an existing newer or unknown runtime must
# be handled by an operator, not automatically downgraded during restoration.
node22_install_allowed() {
    local installed
    # NodeSource bundles npm. Refuse to purge distro packages during restore.
    if [[ $(dpkg-query -W -f='${db:Status-Status}' npm 2>/dev/null) == installed ]]; then
        echo 'Standalone distro npm conflicts with NodeSource. Review package ownership before upgrading.' >&2
        return 1
    fi
    command -v node >/dev/null 2>&1 || return 0
    installed=$(node --version 2>/dev/null) || return 1
    [[ "$installed" =~ ^v([0-9]+)\.([0-9]+)\.([0-9]+)$ ]] || return 1
    (( 10#${BASH_REMATCH[1]} <= 22 ))
}

# Never execute downloaded setup scripts. Review signing-key changes before
# updating this digest. The key is trusted only for the NodeSource repository.
node22_configure_repo() (
    local tmp arch
    local -a root=()
    if (( EUID != 0 )); then root=(sudo); fi
    arch=$(dpkg --print-architecture) || return 1
    [[ "$arch" == arm64 || "$arch" == amd64 ]] || return 1
    tmp=$(mktemp -d) || return 1
    trap 'rm -rf -- "$tmp"' EXIT
    curl --proto '=https' --max-time 30 -fsS https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
        -o "$tmp/key.asc" || return 1
    echo "b42e0321dabdc24e892115da705cf061167eac12a317f23d329862d0aa0a271d  $tmp/key.asc" |
        sha256sum --check --status || return 1
    if [[ -e /etc/apt/sources.list.d/nodesource.list ]]; then
        echo 'Inspect the legacy NodeSource list before converting to deb822.' >&2
        return 1
    fi
    printf '%s\n' 'Types: deb' 'URIs: https://deb.nodesource.com/node_22.x' \
        'Suites: nodistro' 'Components: main' "Architectures: $arch" \
        'Signed-By: /usr/share/keyrings/nasven-nodesource.asc' > "$tmp/repo" || return 1
    "${root[@]}" install -m 0644 "$tmp/key.asc" /usr/share/keyrings/nasven-nodesource.asc || return 1
    "${root[@]}" install -m 0644 "$tmp/repo" /etc/apt/sources.list.d/nodesource.sources || return 1
    "${root[@]}" apt-get update -o APT::Update::Error-Mode=any
)

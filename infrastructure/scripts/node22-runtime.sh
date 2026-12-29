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
    command -v node >/dev/null 2>&1 || return 0
    installed=$(node --version 2>/dev/null) || return 1
    [[ "$installed" =~ ^v([0-9]+)\.([0-9]+)\.([0-9]+)$ ]] || return 1
    (( 10#${BASH_REMATCH[1]} <= 22 ))
}

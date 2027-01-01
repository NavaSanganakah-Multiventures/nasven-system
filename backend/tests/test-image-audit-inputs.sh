#!/usr/bin/env bash
set -euo pipefail
source infrastructure/scripts/validate-image-audit-inputs.sh
HOST=example.invalid LOGIN=ubuntu PORT=00022 APP_DIR=/srv/compose PIN=fixture KEY=fixture
validate_audit_inputs
[[ $PORT == 22 && $APP_DIR == /srv/compose ]]
HOST+=$'\r\n'
APP_DIR=$'~/compose\n'
validate_audit_inputs
[[ $HOST == example.invalid && $APP_DIR == compose ]]
reject() (
    printf -v "$1" '%s' "$2"
    if output=$(validate_audit_inputs); then exit 1; fi
    [[ "$output" == "::error::"* && "$output" != *private* ]]
)
reject HOST 'private.invalid:22'
reject PORT 65536
reject PORT 0
reject LOGIN '-private'
reject APP_DIR '../private'
reject APP_DIR "private'path"
reject APP_DIR $'private\npath'
reject PIN ''
reject KEY ''
echo 'PASS SSH input normalization, invalid values and redacted diagnostics'

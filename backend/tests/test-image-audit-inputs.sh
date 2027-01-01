#!/usr/bin/env bash
set -euo pipefail
source infrastructure/scripts/validate-image-audit-inputs.sh
HOST=example.invalid LOGIN=ubuntu PORT=00022 APP_DIR=/srv/compose PIN=fixture KEY=fixture
validate_audit_inputs
[[ $PORT == 22 && $APP_DIR == /srv/compose ]]
HOST+=$'\r\n'
KEY=$'first\r\nsecond\r\n'
APP_DIR=$'~/compose\n'
validate_audit_inputs
[[ $HOST == example.invalid && $APP_DIR == compose && $KEY == $'first\nsecond' ]]
APP_DIR='~/a//b'
validate_audit_inputs
[[ $APP_DIR == a//b ]]
APP_DIR='/srv//compose'
validate_audit_inputs
[[ $APP_DIR == /srv//compose ]]
APP_DIR=/srv/compose
reject() (
    printf -v "$1" '%s' "$2"
    if output=$(validate_audit_inputs 2>&1); then exit 1; fi
    [[ "$output" == "::error::$3" ]]
)
reject HOST 'private.invalid:22' 'Invalid VPS_HOST format'
reject PORT 65536 'Invalid VPS_PORT'
reject PORT 0 'Invalid VPS_PORT'
reject LOGIN '-private' 'Invalid VPS_USERNAME'
reject APP_DIR 'private' 'Invalid VPS_APP_DIR'
reject APP_DIR '~//fixture' 'Invalid VPS_APP_DIR'
reject APP_DIR '~///fixture' 'Invalid VPS_APP_DIR'
reject APP_DIR '~//' 'Invalid VPS_APP_DIR'
reject APP_DIR '~/../private' 'Invalid VPS_APP_DIR'
reject APP_DIR '/srv/../private' 'Invalid VPS_APP_DIR'
reject APP_DIR "private'path" 'Invalid VPS_APP_DIR'
reject APP_DIR $'private\npath' 'Invalid VPS_APP_DIR'
reject PIN '' 'Missing VPS_HOST_KEY_FINGERPRINT'
reject KEY '' 'Missing VPS_SSH_KEY'
echo 'PASS SSH input normalization, invalid values and redacted diagnostics'

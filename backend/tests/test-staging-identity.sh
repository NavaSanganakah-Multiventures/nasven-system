#!/usr/bin/env bash
set -euo pipefail
workflow=.github/workflows/staging-identity-check.yml
check=$(sed -n '/^[[:space:]]*: "${ACCESS_TOKEN/,$p' "$workflow")
[[ "$check" == *testIamPermissions* ]]
export ACCESS_TOKEN=fixture
curl() {
  case "${!#}" in
    *-allow:testIamPermissions) echo "$ALLOW" ;;
    *-deny:testIamPermissions) echo "$DENY" ;;
    *) exit 1 ;;
  esac
}
export -f curl
export ALLOW='{"permissions":["secretmanager.versions.access"]}' DENY='{}'
bash -euo pipefail -c "$check"
for invalid in "DENY=$ALLOW" 'ALLOW={}' 'DENY={"error":403}' 'ALLOW={"permissions":["secretmanager.versions.access","secretmanager.versions.add"]}'; do
  if env "$invalid" bash -euo pipefail -c "$check" >/dev/null; then
    echo 'Invalid permissions accepted' >&2
    exit 1
  fi
done

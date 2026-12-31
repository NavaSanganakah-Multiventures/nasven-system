#!/usr/bin/env bash
set -euo pipefail
workflow=.github/workflows/staging-identity-check.yml

# Extract the actual shell bodies by named steps, not fixed indentation.
extract_run() {
  awk -v name="$1" '
    /^[[:space:]]*-[[:space:]]+name:/ {
      if (capture) exit
      active = (index($0, name) > 0)
    }
    active && /^[[:space:]]*run:[[:space:]]*\|[[:space:]]*$/ { capture=1; next }
    capture && /^[[:space:]]*-[[:space:]]+(id|uses|name):/ { exit }
    capture { print }
  ' "$workflow"
}

preflight=$(extract_run 'Validate staging identity before requesting a token')
probe=$(extract_run 'Probe IAM without fetching secret contents')
[[ "$preflight" == *DIRECTOR_ID* && "$probe" == *testIamPermissions* ]]

export PROJECT=nasven ACCOUNT=nasven-system-staging-secrets@nasven.iam.gserviceaccount.com
export PROVIDER=projects/123/locations/global/workloadIdentityPools/staging/providers/github
export DIRECTOR_ID=123 ACTOR_ID=123
bash -euo pipefail -c "$preflight"
for invalid in 'ACTOR_ID=456' 'DIRECTOR_ID=abc' 'PROJECT=other-project' \
  'ACCOUNT=other@nasven.iam.gserviceaccount.com' 'PROVIDER=invalid'; do
  if env "$invalid" bash -euo pipefail -c "$preflight" >/dev/null; then
    echo "Invalid staging identity accepted: ${invalid%%=*}" >&2
    exit 1
  fi
done

export ACCESS_TOKEN=fixture
curl() {
  local data='' url='' auth=''
  while (( $# )); do
    case "$1" in
      -d) data="$2"; shift 2 ;;
      -H)
        if [[ "$2" == Authorization:* ]]; then auth="$2"; fi
        shift 2 ;;
      https://*) url="$1"; shift ;;
      *) shift ;;
    esac
  done
  [[ "$auth" == 'Authorization: Bearer fixture' ]] || return 1
  jq -e '(.permissions | sort) == ([
    "secretmanager.versions.access",
    "secretmanager.versions.add",
    "secretmanager.versions.destroy",
    "secretmanager.secrets.setIamPolicy",
    "secretmanager.secrets.delete"
  ] | sort)' <<<"$data" >/dev/null || return 1
  case "$url" in
    https://secretmanager.googleapis.com/v1/projects/nasven/secrets/nasven-system-staging-probe-allow:testIamPermissions) echo "$ALLOW" ;;
    https://secretmanager.googleapis.com/v1/projects/nasven/secrets/nasven-system-staging-probe-deny:testIamPermissions) echo "$DENY" ;;
    *) return 1 ;;
  esac
}
export -f curl
export ALLOW='{"permissions":["secretmanager.versions.access"]}' DENY='{}'
bash -euo pipefail -c "$probe"
for invalid in "DENY=$ALLOW" 'ALLOW={}' 'DENY={"error":403}' 'ALLOW={"permissions":["secretmanager.versions.access","secretmanager.versions.add"]}'; do
  if env "$invalid" bash -euo pipefail -c "$probe" >/dev/null; then
    echo 'Invalid permissions accepted' >&2
    exit 1
  fi
done

# A probe that silently drops a denied permission must itself fail the fixture.
weakened=${probe/,\"secretmanager.versions.destroy\"/}
[[ "$weakened" != "$probe" ]]
if bash -euo pipefail -c "$weakened" >/dev/null; then
  echo 'Incomplete permission request accepted' >&2
  exit 1
fi

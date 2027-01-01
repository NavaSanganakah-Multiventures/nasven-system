#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
script=infrastructure/scripts/summarize-vps-image-audit.sh
id=$(printf 'sha256:%064d' 1)
for service in api heavy-worker caddy cloudflared; do
    printf '%s OK %s\n' "$service" "$id"
done > "$tmp/ok"
run() {
    local file=$1 want=$2 rc=0
    bash "$script" "$file" > "$tmp/out" || rc=$?
    [[ "$rc" == "$want" ]]
    ! grep -Eq 'sha256:|PRIVATE_REMOTE_DATA' "$tmp/out"
}
run "$tmp/ok" 0
[[ $(grep -c ' OK$' "$tmp/out") == 4 ]]
sed 's/^api OK .*/api BLOCKED PRIVATE_REMOTE_DATA/' "$tmp/ok" > "$tmp/blocked"
run "$tmp/blocked" 1
grep -qx 'api BLOCKED' "$tmp/out"
head -n 3 "$tmp/ok" > "$tmp/missing"
run "$tmp/missing" 2
cat "$tmp/ok" "$tmp/ok" > "$tmp/duplicate"
run "$tmp/duplicate" 2
{ cat "$tmp/ok"; echo 'PRIVATE_REMOTE_DATA'; } > "$tmp/injected"
run "$tmp/injected" 2
sed 's/^api OK .*/api OK PRIVATE_REMOTE_DATA/' "$tmp/ok" > "$tmp/invalid"
run "$tmp/invalid" 2
: > "$tmp/empty"
run "$tmp/empty" 2
echo 'PASS public audit summary: valid, blocked, missing, duplicate, injected, invalid and empty'

#!/usr/bin/env bash
# Public log summary. Never print remote content, image IDs or error details.
set -euo pipefail
declare -A statuses=()
bad=0
blocked=0
while IFS=' ' read -r service status detail || [[ -n "$service$status$detail" ]]; do
    case "$service" in api|heavy-worker|caddy|cloudflared) ;; *) bad=1; continue ;; esac
    if [[ -v statuses[$service] ]]; then bad=1; continue; fi
    case "$status" in
        OK) [[ "$detail" =~ ^sha256:[0-9a-f]{64}$ ]] || { bad=1; continue; } ;;
        BLOCKED) [[ -n "$detail" ]] || { bad=1; continue; }; blocked=1 ;;
        *) bad=1; continue ;;
    esac
    statuses[$service]=$status
done < "${1:?Pass captured remote output}"
if (( bad || ${#statuses[@]} != 4 )); then
    echo 'Audit output incomplete or invalid; no remote data disclosed.'
    exit 2
fi
for service in api heavy-worker caddy cloudflared; do
    printf '%s %s\n' "$service" "${statuses[$service]}"
done
exit "$blocked"

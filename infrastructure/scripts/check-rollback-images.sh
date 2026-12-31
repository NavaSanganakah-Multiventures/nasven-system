#!/usr/bin/env bash
# Run from a reviewed checkout against the deployed Compose directory.
set -euo pipefail
root=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$root/docker-image-rollback.sh"
app=$(cd "${1:?Pass the deployed app directory}" && pwd)
cd "$app"
[[ -f docker-compose.yml ]] || { echo 'Missing docker-compose.yml' >&2; exit 2; }
COMPOSE=(sudo docker compose -f "$app/docker-compose.yml")
result=0
for service in "${ROLLBACK_SERVICES[@]}"; do
    if ! image=$(running_image_id "$service" 2>/dev/null); then
        echo "$service BLOCKED running identity unavailable"
    elif ! stored=$(sudo docker image inspect --format '{{.Id}}' "$image" 2>/dev/null); then
        echo "$service BLOCKED cannot inspect $image"
    elif [[ "$stored" != "$image" ]]; then
        echo "$service BLOCKED image mismatch for $image"
    elif ! current=$(running_image_id "$service" 2>/dev/null); then
        echo "$service BLOCKED running identity unavailable on recheck"
    elif [[ "$current" != "$image" ]]; then
        echo "$service BLOCKED running identity changed"
    else
        echo "$service OK $image"
        continue
    fi
    result=1
done
exit "$result"

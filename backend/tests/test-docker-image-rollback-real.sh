#!/bin/bash
# Isolated real Compose image restore rehearsal, hosted GitHub Linux CI only.
# No published ports, application code, secrets, volumes, DB or VPS access.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted &&
   "${RUNNER_OS:-}" == Linux && -z "${DOCKER_HOST:-}" ]] || {
    echo "Refusing real Docker fixture outside a GitHub-hosted Linux runner."; exit 1;
}
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
source "$REPO/infrastructure/scripts/docker-image-rollback.sh"
TMP="$(mktemp -d)"
PROJECT="nasven-rollback-fixture-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"
COMPOSE=(sudo docker compose -p "$PROJECT" -f "$TMP/compose.yml")
log() { echo "[rollback-fixture] $*"; }
sudo docker compose version
cleanup() {
    "${COMPOSE[@]}" down --remove-orphans >/dev/null 2>&1 || true
    if [[ -f "$TMP/missing.yml" ]]; then
        sudo docker compose -p "$PROJECT-missing" -f "$TMP/missing.yml" down --remove-orphans >/dev/null 2>&1 || true
        sudo docker image rm "$PROJECT/missing:latest" >/dev/null 2>&1 || true
    fi
    for service in "${ROLLBACK_SERVICES[@]}"; do
        sudo docker image rm "$PROJECT/$service:latest" "$PROJECT/$service:old" >/dev/null 2>&1 || true
        if [[ -n "${PREVIOUS_TAGS[$service]:-}" ]]; then
            sudo docker image rm "${PREVIOUS_TAGS[$service]}" >/dev/null 2>&1 || true
        fi
    done
    sudo docker image rm "$PROJECT/candidate:latest" >/dev/null 2>&1 || true
    rm -rf "$TMP"
}
trap cleanup EXIT
printf 'services:\n' > "$TMP/compose.yml"
cat > "$TMP/Dockerfile" <<'DOCKER'
FROM alpine:3.22
ARG FIXTURE
LABEL nasven.rollback.fixture=$FIXTURE
RUN if [ "$FIXTURE" != candidate ]; then touch /fixture-ready; fi
CMD ["sleep", "600"]
DOCKER
for service in "${ROLLBACK_SERVICES[@]}"; do
    sudo docker build --network none -t "$PROJECT/$service:latest" -t "$PROJECT/$service:old" --build-arg FIXTURE="$PROJECT-$service" "$TMP"
    printf '  %s:\n    image: %s/%s:latest\n    network_mode: none\n    healthcheck:\n      test: ["CMD", "test", "-f", "/fixture-ready"]\n      interval: 1s\n      timeout: 1s\n      retries: 1\n' "$service" "$PROJECT" "$service" >> "$TMP/compose.yml"
done
sudo docker build --network none -t "$PROJECT/candidate:latest" --build-arg FIXTURE=candidate "$TMP"
wait_healthy() {
    local service="$1" container state
    for _ in $(seq 1 20); do
        container=$("${COMPOSE[@]}" ps -q "$service") || return 1
        state=$(sudo docker inspect --format '{{.State.Health.Status}}' "$container") || return 1
        [[ "$state" == healthy ]] && return 0
        sleep 1
    done
    return 1
}
wait_api() { wait_healthy api; }
wait_worker() { wait_healthy heavy-worker; }
wait_public() { wait_healthy caddy && wait_healthy cloudflared; }
"${COMPOSE[@]}" up -d --no-build --pull never
wait_api && wait_worker && wait_public || { echo "Initial fixture not healthy"; exit 1; }
# Real Compose semantics: do not select arbitrary replicas or exited containers.
"${COMPOSE[@]}" up -d --no-deps --scale api=2 --no-build --pull never api
mapfile -t replicas < <("${COMPOSE[@]}" ps -q --filter status=running api)
[[ "${#replicas[@]}" == 2 ]]
! running_image_id api || { echo "Ambiguous running replicas accepted"; exit 1; }
sudo docker stop --time 1 "${replicas[1]}"
"${COMPOSE[@]}" ps --all -q --filter status=exited api | grep -Fxq "${replicas[1]}"
capture_running_images
sudo docker rm "${replicas[1]}"
echo "Real Compose stopped replica ignored; multiple running replicas rejected: PASS"
for service in "${ROLLBACK_SERVICES[@]}"; do
    sudo docker image tag "$PROJECT/candidate:latest" "$PROJECT/$service:latest"
done
"${COMPOSE[@]}" up -d --force-recreate --no-build --pull never
! wait_api || { echo "Expected unhealthy synthetic candidate"; exit 1; }
restore_running_images
echo "Real isolated Docker Compose image identity + synthetic health restoration: PASS"

# Try the observed missing-image condition only with a uniquely labeled
# disposable image/container. Engine/store versions differ: some refuse to
# delete an image referenced by a running container. Never alter the daemon.
sudo docker version --format 'Fixture Docker Engine: {{.Server.Version}}'
sudo docker build --network none -t "$PROJECT/missing:latest" --build-arg FIXTURE="$PROJECT-missing" "$TMP"
printf 'services:\n  api:\n    image: %s/missing:latest\n    network_mode: none\n' "$PROJECT" > "$TMP/missing.yml"
MISSING_COMPOSE=(sudo docker compose -p "$PROJECT-missing" -f "$TMP/missing.yml")
"${MISSING_COMPOSE[@]}" up -d --no-build --pull never
(
    COMPOSE=("${MISSING_COMPOSE[@]}")
    ROLLBACK_SERVICES=(api)
    missing_id=$(running_image_id api)
    [[ "$(sudo docker image inspect --format '{{index .Config.Labels "nasven.rollback.fixture"}}' "$missing_id")" == "$PROJECT-missing" ]]
    if sudo docker image rm -f "$missing_id"; then
        if ! sudo docker image inspect "$missing_id" >/dev/null 2>&1; then
            [[ "$(running_image_id api)" == "$missing_id" ]]
            ! capture_running_images || { echo "Unavailable image accepted"; exit 1; }
            echo "Actual running-container missing-image refusal: PASS"
        else
            echo "Engine retained inspectable running image after untagging; missing-image condition not reproduced."
        fi
    else
        echo "Engine refused removal of in-use fixture image; missing-image condition not reproduced."
    fi
)

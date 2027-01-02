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
    if [[ -f "$TMP/retag.yml" ]]; then
        sudo docker compose -p "$PROJECT-retag" -f "$TMP/retag.yml" down --remove-orphans >/dev/null 2>&1 || true
        sudo docker image rm "$PROJECT/retag:latest" >/dev/null 2>&1 || true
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

# Reproduce the observed same-content BuildKit retag, not forced deletion.
# Older engine stores may omit provenance/index metadata; report that explicitly.
sudo docker version --format 'Fixture Docker Engine: {{.Server.Version}}'
build_retag() {
    sudo docker build --network none --progress=plain --provenance=mode=max -t "$PROJECT/retag:latest" --build-arg FIXTURE="$PROJECT-retag" "$TMP" > "$1" 2>&1
}
digest_from_log() {
    sed -nE "s/.*exporting $1 sha256:([a-f0-9]{64}).*/\\1/p" "$2" | tail -1
}
if ! build_retag "$TMP/first.log"; then
    echo "Same-content provenance fixture build unavailable; actual disappearance not tested."
    exit 0
fi
printf 'services:\n  api:\n    image: %s/retag:latest\n    network_mode: none\n' "$PROJECT" > "$TMP/retag.yml"
RETAG_COMPOSE=(sudo docker compose -p "$PROJECT-retag" -f "$TMP/retag.yml")
"${RETAG_COMPOSE[@]}" up -d --no-build --pull never
(
    COMPOSE=("${RETAG_COMPOSE[@]}")
    ROLLBACK_SERVICES=(api)
    old_container=$("${COMPOSE[@]}" ps -q --filter status=running api)
    old_id=$(running_image_id api)
    [[ "$(sudo docker image inspect --format '{{.Id}}' "$old_id")" == "$old_id" ]]
    sleep 1
    build_retag "$TMP/second.log"
    same_payload=true
    for kind in manifest config 'manifest list'; do
        first=$(digest_from_log "$kind" "$TMP/first.log")
        second=$(digest_from_log "$kind" "$TMP/second.log")
        # Attestation metadata can change the index without changing the payload.
        if [[ "$kind" != 'manifest list' && ( -z "$first" || "$first" != "$second" ) ]]; then
            same_payload=false
        fi
        if [[ -z "$first" || -z "$second" ]]; then
            echo "Retag $kind digest comparison unavailable"
        elif [[ "$first" == "$second" ]]; then
            echo "Retag $kind digest unchanged"
        else
            echo "Retag $kind digest changed"
        fi
    done
    "${COMPOSE[@]}" up -d --no-build --pull never
    current_container=$("${COMPOSE[@]}" ps -q --filter status=running api)
    if [[ "$current_container" == "$old_container" && "$(running_image_id api)" == "$old_id" ]]; then
        if ! sudo docker image inspect --format '{{.Id}}' "$old_id" >/dev/null 2>&1; then
            ! capture_running_images || { echo "Unavailable image accepted"; exit 1; }
            if [[ "$same_payload" == true ]]; then
                echo "Actual same-content retag missing prior image refusal: PASS"
            else
                echo "Missing prior image refused. Identical content could not be established."
            fi
        else
            echo "Retag retained old running container and its inspectable image; disappearance not reproduced."
        fi
    else
        echo "Retag recreated or changed container identity; disappearance not reproduced."
    fi
)

#!/bin/bash
# Sourced by docker-deploy.sh. Images are retained by unique local tags, but
# the immutable running image IDs (not :latest) are the source of truth.
ROLLBACK_SERVICES=(api heavy-worker caddy cloudflared)
declare -A PREVIOUS_IMAGES PREVIOUS_TAGS

running_image_id() {
    local service="$1" container inspected image
    container=$("${COMPOSE[@]}" ps -q --filter status=running "$service") || return 1
    [[ "$container" =~ ^[0-9a-f]{12,64}$ ]] || return 1
    # Recheck status with image identity: it may stop after the list call.
    inspected=$(sudo docker inspect --format '{{.State.Status}} {{.Image}}' "$container") || return 1
    [[ "$inspected" == running\ * ]] || return 1
    image="${inspected#running }"
    [[ "$image" =~ ^sha256:[0-9a-f]{64}$ ]] || return 1
    printf '%s\n' "$image"
}

capture_running_images() {
    local service image tag checked
    for service in "${ROLLBACK_SERVICES[@]}"; do
        image=$(running_image_id "$service") || return 1
        tag="nasven/rollback-${service}:${image#sha256:}"
        sudo docker image tag "$image" "$tag" || return 1
        checked=$(sudo docker image inspect --format '{{.Id}}' "$tag") || return 1
        [[ "$checked" == "$image" ]] || return 1
        PREVIOUS_IMAGES["$service"]="$image"
        PREVIOUS_TAGS["$service"]="$tag"
        log "Retained previous $service image: $image"
    done
}

restore_running_images() {
    local service checked override
    # Ensure the retained references still resolve to the captured IDs.
    for service in "${ROLLBACK_SERVICES[@]}"; do
        checked=$(sudo docker image inspect --format '{{.Id}}' "${PREVIOUS_TAGS[$service]}") || return 1
        [[ "$checked" == "${PREVIOUS_IMAGES[$service]}" ]] || return 1
    done

    override=$(mktemp) || return 1
    {
        printf 'services:\n'
        for service in "${ROLLBACK_SERVICES[@]}"; do
            printf '  %s:\n    image: %s\n' "$service" "${PREVIOUS_TAGS[$service]}"
        done
    } > "$override" || { rm -f "$override"; return 1; }

    log "Restoring previous images without rebuilding or pulling..."
    if ! "${COMPOSE[@]}" -f "$override" up -d --no-deps --no-build --pull never --force-recreate "${ROLLBACK_SERVICES[@]}"; then
        rm -f "$override"
        return 1
    fi
    rm -f "$override"
    for service in "${ROLLBACK_SERVICES[@]}"; do
        checked=$(running_image_id "$service") || return 1
        [[ "$checked" == "${PREVIOUS_IMAGES[$service]}" ]] || return 1
    done
    wait_api && wait_worker && wait_public
}

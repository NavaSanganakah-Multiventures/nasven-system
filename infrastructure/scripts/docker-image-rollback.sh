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
    # Verify the entire recovery set before applying retention tags.
    for service in "${ROLLBACK_SERVICES[@]}"; do
        if ! image=$(running_image_id "$service"); then
            log "ERROR: No unique running $service container/image identity."
            return 1
        fi
        if ! checked=$(sudo docker image inspect --format '{{.Id}}' "$image") || [[ "$checked" != "$image" ]]; then
            log "ERROR: Previous $service image unavailable or identity mismatch: $image. Operator recovery required."
            return 1
        fi
        PREVIOUS_IMAGES["$service"]="$image"
    done
    for service in "${ROLLBACK_SERVICES[@]}"; do
        image="${PREVIOUS_IMAGES[$service]}"
        tag="nasven/rollback-${service}:${image#sha256:}"
        if ! sudo docker image tag "$image" "$tag"; then
            log "ERROR: Could not retain previous $service image: $image."
            return 1
        fi
        if ! checked=$(sudo docker image inspect --format '{{.Id}}' "$tag") || [[ "$checked" != "$image" ]]; then
            log "ERROR: Retained $service image failed identity verification: $image."
            return 1
        fi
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

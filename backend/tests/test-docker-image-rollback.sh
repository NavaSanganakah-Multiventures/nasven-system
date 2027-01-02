#!/bin/bash
# Execute the real deployment entrypoint in an isolated fixture: every Docker,
# systemd, PM2, health and sleep operation is mocked. Never contact a real host.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TEMP="$(mktemp -d)"
trap 'rm -rf "$TEMP"' EXIT
mkdir -p "$TEMP/bin" "$TEMP/repo/infrastructure/scripts"
cp "$REPO"/infrastructure/scripts/docker-{deploy,image-rollback}.sh "$REPO"/infrastructure/scripts/sync-vps-env.sh "$TEMP/repo/infrastructure/scripts/"
touch "$TEMP/repo/docker-compose.yml"
APP_FIXTURE_KEY="$(printf '%s_%s_%s' JWT ACCESS SECRET)"
OLD_APP="$(printf 'synthetic-%s' old-app)"
NEW_APP="$(printf 'synthetic-%s' new-app)"
printf 'DATABASE_URL=fixture-old-db\nTUNNEL_TOKEN=old-tun\n%s=%s\n' "$APP_FIXTURE_KEY" "$OLD_APP" > "$TEMP/original.env"

cat > "$TEMP/bin/sudo" <<'MOCK'
#!/bin/bash
set -eu
echo "sudo $*" >> "$TRACE"
if [[ "$1" == touch ]]; then touch "$2"; exit; fi
[[ "$1" == docker ]] || exit 0
shift
service_char() {
    case "$1" in api) echo a;; heavy-worker) echo b;; caddy) echo c;; cloudflared) echo d;; esac
}
image_id() { printf 'sha256:%064s\n' '' | tr ' ' "$1"; }
if [[ "$1" == compose ]]; then
    shift
    if [[ "$1" == version ]]; then [[ "$SCENARIO" != docker-unavailable ]]; exit; fi
    shift 2 # base -f file
    rollback=0
    if [[ "$1" == -f ]]; then
        rollback=1
        for service in api heavy-worker caddy cloudflared; do
            expected=$(image_id "$(service_char "$service")")
            grep -q "image: nasven/rollback-${service}:${expected#sha256:}" "$2"
        done
        shift 2
    fi
    case "$1" in
        version) exit 0;;
        ps)
            if [[ "${2:-}" == -q ]]; then
                # Simulate a stale stopped replica appearing without a status filter.
                [[ "$SCENARIO" == stale-stopped && "${3:-}" != --filter ]] && printf '%012s\n' '' | tr ' ' e
                [[ "$3 $4" == "--filter status=running" ]]
                [[ "$SCENARIO" == missing && "$5" == api ]] && exit 0
                [[ "$SCENARIO" == ambiguous && "$5" == api ]] && printf '%012s\n' '' | tr ' ' e
                printf '%012s\n' '' | tr ' ' "$(service_char "$5")"
            fi;;
        build) [[ "$SCENARIO" != build-fail ]];;
        run) [[ "$SCENARIO" != migration-fail ]];;
        up)
            if [[ "$rollback" == 1 ]]; then
                [[ "$*" == *"--no-build --pull never --force-recreate"* ]]
                echo rollback > "$PHASE"
                [[ "$SCENARIO" != rollback-fail ]]
            else
                echo new > "$PHASE"
                [[ "$SCENARIO" != startup-fail && "$SCENARIO" != first-fail ]]
            fi;;
        down) echo legacy > "$PHASE";;
        *) exit 1;;
    esac
elif [[ "$1" == inspect ]]; then
    character="${4:0:1}"
    if [[ "$(cat "$PHASE")" == new || ( "$(cat "$PHASE")" == rollback && "$SCENARIO" == wrong-image ) ]]; then
        character=e
    fi
    [[ "$3" == '{{.State.Status}} {{.Image}}' ]]
    if [[ "$SCENARIO" == stopped-race ]]; then printf 'exited '; else printf 'running '; fi
    image_id "$character"
elif [[ "$1" == image ]]; then
    case "$2" in
        tag) [[ "$SCENARIO" != retain-fail ]] || exit 1; printf '%s\n' "$3" > "$STATE/${4//\//_}";;
        inspect)
            if [[ "$5" == sha256:* ]]; then
                if [[ "$SCENARIO" == missing-image && "$5" == sha256:a* ]]; then
                    echo "Error response from daemon: No such image: $5" >&2; exit 1
                fi
                if [[ "$SCENARIO" == wrong-source-image && "$5" == sha256:b* ]]; then image_id e; else echo "$5"; fi
            elif [[ "$SCENARIO" == wrong-tag && "$(cat "$PHASE")" == new ]]; then image_id e
            else cat "$STATE/${5//\//_}"; fi;;
        *) exit 1;;
    esac
else
    exit 1
fi
MOCK

cat > "$TEMP/bin/curl" <<'MOCK'
#!/bin/bash
set -eu
phase=$(cat "$PHASE")
echo "health $phase ${*: -1}" >> "$TRACE"
url="${*: -1}"
if [[ "$phase" == old && "$SCENARIO" == unhealthy ]]; then exit 1; fi
if [[ "$phase" == new ]]; then
    case "$SCENARIO" in
        worker-fail) [[ "$url" != *8000* ]] || exit 1;;
        public-fail) [[ "$url" != https:* ]] || { echo '{"status":"DOWN","platform":"vps"}'; exit 0; };;
        api-fail|rollback-fail|wrong-image|wrong-tag|rollback-health) [[ "$url" != *3000* ]] || exit 1;;
    esac
fi
if [[ "$phase" == rollback && "$SCENARIO" == rollback-health ]]; then exit 1; fi
echo '{"status":"UP","platform":"vps"}'
MOCK
cat > "$TEMP/bin/pm2" <<'MOCK'
#!/bin/bash
echo "pm2 $*" >> "$TRACE"
[[ "$1" != describe ]]
MOCK
printf '#!/bin/bash\nexit 0\n' > "$TEMP/bin/sleep"
chmod +x "$TEMP/bin/"*
export PATH="$TEMP/bin:$PATH"
# All injected values are synthetic. Reproduce the actual early-failure case
# with all three CI env sources present, while never accessing a real target.
export NASVEN_DATABASE_URL=fixture-new-db NASVEN_TUNNEL_TOKEN=new-tun
export NASVEN_APP_SECRETS_B64="$(printf '{"%s":"%s"}' "$APP_FIXTURE_KEY" "$NEW_APP" | base64 -w0)"

run_case() {
    local scenario="$1" expected="$2" status=0
    export SCENARIO="$scenario" STATE="$TEMP/$scenario"
    mkdir -p "$STATE"
    export TRACE="$STATE/trace" PHASE="$STATE/phase" NASVEN_DOCKER_LOCK_FILE="$STATE/lock"
    echo old > "$PHASE"
    cp "$TEMP/original.env" "$TEMP/repo/.env"
    chmod 640 "$TEMP/repo/.env"
    [[ "$scenario" == first-* ]] || touch "$NASVEN_DOCKER_LOCK_FILE"
    bash "$TEMP/repo/infrastructure/scripts/docker-deploy.sh" > "$STATE/output" 2>&1 || status=$?
    if [[ "$status" != "$expected" ]]; then cat "$STATE/output"; cat "$TRACE"; return 1; fi
    case "$scenario" in
        success|stale-stopped)
            grep -q 'Deployment finished successfully' "$STATE/output"
            grep -q '^DATABASE_URL=fixture-new-db$' "$TEMP/repo/.env"
            grep -q '^TUNNEL_TOKEN=new-tun$' "$TEMP/repo/.env"
            grep -Fxq "$APP_FIXTURE_KEY=$NEW_APP" "$TEMP/repo/.env"
            [[ "$(stat -c '%a' "$TEMP/repo/.env")" == 600 ]]
            [[ "$(grep -n 'Retained previous cloudflared image' "$STATE/output" | cut -d: -f1)" -lt "$(grep -n 'DATABASE_URL updated' "$STATE/output" | cut -d: -f1)" ]]
            ! grep -q 'Restoring previous' "$STATE/output"
            [[ "$(grep -c 'docker image tag' "$TRACE")" == 4 ]]
            [[ "$(grep -n 'docker image tag' "$TRACE" | tail -1 | cut -d: -f1)" -lt "$(grep -n ' build api' "$TRACE" | cut -d: -f1)" ]];;
        first-success)
            grep -q 'Cutover complete' "$STATE/output"
            [[ -f "$NASVEN_DOCKER_LOCK_FILE" ]]
            ! grep -q 'docker image tag' "$TRACE"
            grep -Fxq "$APP_FIXTURE_KEY=$NEW_APP" "$TEMP/repo/.env";;
        missing|ambiguous|stopped-race|unhealthy|retain-fail|missing-image|wrong-source-image|docker-unavailable)
            grep -q 'refusing rollout' "$STATE/output"
            cmp -s "$TEMP/original.env" "$TEMP/repo/.env"
            [[ "$(stat -c '%a' "$TEMP/repo/.env")" == 640 ]]
            ! grep -qE 'DATABASE_URL updated|TUNNEL_TOKEN updated|Application secrets merged|Installing Docker' "$STATE/output"
            ! grep -qE ' build api| run --rm migrate| up -d' "$TRACE"
            if [[ "$scenario" == missing-image || "$scenario" == wrong-source-image ]]; then
                grep -q 'image unavailable or identity mismatch' "$STATE/output"
                ! grep -q 'docker image tag' "$TRACE"
            fi;;
        build-fail|migration-fail)
            ! grep -q ' up -d' "$TRACE"
            ! grep -q 'Restoring previous' "$STATE/output";;
        first-fail)
            grep -q 'Rolling back to the legacy' "$STATE/output"
            grep -q 'pm2 resurrect' "$TRACE"
            ! grep -q 'docker image tag' "$TRACE";;
        rollback-fail|wrong-image|wrong-tag|rollback-health)
            grep -q 'Rollback failed; operator recovery required' "$STATE/output"
            ! grep -q 'Previous images restored and health verified' "$STATE/output";;
        *)
            grep -q 'Previous images restored and health verified; deployment remains FAILED' "$STATE/output"
            [[ "$(cat "$PHASE")" == rollback ]]
            grep -q 'health rollback https:' "$TRACE"
            [[ "$(grep -c ' run --rm migrate' "$TRACE")" == 1 ]];;
    esac
    echo "PASS $scenario"
}
run_case success 0
run_case stale-stopped 0
run_case first-success 0
for case_name in api-fail worker-fail public-fail startup-fail missing ambiguous stopped-race unhealthy retain-fail missing-image wrong-source-image docker-unavailable build-fail migration-fail rollback-fail wrong-image wrong-tag rollback-health first-fail; do
    run_case "$case_name" 1
done
echo "Docker deployment rollback: 22 scenarios passed"

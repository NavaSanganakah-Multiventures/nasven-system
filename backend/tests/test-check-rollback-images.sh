#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
touch "$tmp/docker-compose.yml"
export PATH="$tmp:$PATH" TRACE="$tmp/trace"
cat >"$tmp/sudo" <<'MOCK'
#!/usr/bin/env bash
echo "$*" >>"$TRACE"
case "$*" in
    "docker compose -f "*" ps -q --filter status=running "*)
        if [[ "$MODE" == ambiguous ]]; then echo aaaaaaaaaaaa; fi
        if [[ "$MODE" == mixed && "$*" == *" api" ]]; then echo aaaaaaaaaaaa; exit 0; fi
        echo bbbbbbbbbbbb ;;
    "docker inspect --format "*)
        if [[ "$MODE" == lost || "$MODE" == changed ]]; then
            if [[ -e "$TRACE.second" ]]; then
                rm "$TRACE.second"
                [[ "$MODE" == lost ]] && exit 1
                printf "running sha256:%064d\n" 2
                exit 0
            fi
            touch "$TRACE.second"
        fi
        if [[ "$MODE" == stopped || ( "$MODE" == mixed && "$*" == *" aaaaaaaaaaaa" ) ]]; then echo exited; exit; fi
        printf 'running sha256:%064d\n' 1 ;;
    "docker image inspect --format "*)
        case "$MODE" in
            missing) echo private-error >&2; exit 1 ;;
            mismatch) printf 'sha256:%064d\n' 2 ;;
            *) printf 'sha256:%064d\n' 1 ;;
        esac ;;
    *) echo UNEXPECTED >>"$TRACE"; exit 2 ;;
esac
MOCK
chmod +x "$tmp/sudo"
for mode in ok missing mismatch ambiguous stopped lost changed mixed; do
    rc=0
    MODE=$mode bash "${1:-infrastructure/scripts/check-rollback-images.sh}" "$tmp" >"$tmp/out" 2>&1 || rc=$?
    if [[ "$mode" == ok ]]; then
        [[ $rc == 0 && $(grep -c ' OK ' "$tmp/out") == 4 ]]
    elif [[ "$mode" == mixed ]]; then
        [[ $rc == 1 && $(grep -c ' BLOCKED ' "$tmp/out") == 1 && $(grep -c ' OK ' "$tmp/out") == 3 ]]
        grep -q "^api BLOCKED " "$tmp/out"
    else
        [[ $rc == 1 && $(grep -c ' BLOCKED ' "$tmp/out") == 4 ]]
    fi
    if grep -qE 'private-error|UNEXPECTED' "$tmp/out" "$TRACE"; then exit 1; fi
    case "$mode" in
        lost) [[ $(grep -c "unavailable on recheck" "$tmp/out") == 4 ]] ;;
        changed) [[ $(grep -c "running identity changed" "$tmp/out") == 4 ]] ;;
    esac
    echo "PASS $mode"
done

mkdir "$tmp/missing"
rc=0
MODE=ok TRACE="$tmp/no-compose-trace" bash "${1:-infrastructure/scripts/check-rollback-images.sh}" "$tmp/missing" >"$tmp/out" 2>&1 || rc=$?
[[ $rc == 2 && ! -e "$tmp/no-compose-trace" ]]
grep -q "Missing docker-compose.yml" "$tmp/out"
echo "PASS missing compose (no Docker calls)"

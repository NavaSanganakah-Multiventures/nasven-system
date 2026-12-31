#!/usr/bin/env bash
# Run the exact verification step offline with a synthetic GitHub API.
set -euo pipefail
gate=$(sed -n '/^        run: |$/,$p' .github/workflows/release-check.yml | tail -n +2)
[[ "$gate" == *'check-runs'* ]]
export GITHUB_EVENT_NAME=workflow_dispatch GITHUB_REF=refs/heads/main
export GITHUB_SHA=abc APPROVED_SHA=abc DIRECTOR_ID=42 GITHUB_ACTOR_ID=42
export GITHUB_TRIGGERING_ACTOR=owner GITHUB_ACTOR=owner GITHUB_RUN_ATTEMPT=1
export GITHUB_REPOSITORY=test/repo
export PR='[{"merged_at":1,"base":{"ref":"main"},"merge_commit_sha":"abc","head":{"sha":"def"}}]'
gh() {
  case "$2" in
    */branches/main) printf '{"commit":{"sha":"%s"}}' "${TIP:-abc}" ;;
    'repos/test/repo/actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=abc') printf '{"workflow_runs":[{"conclusion":"%s"}]}' "${CI_RESULT:-success}" ;;
    */abc/pulls) printf '%s' "$PR" ;;
    'repos/test/repo/commits/def/check-runs?check_name=Kilo%20Code%20Review&filter=latest') printf '{"check_runs":[{"app":{"id":%s},"conclusion":"%s"}]}' "${APP_ID:-2193792}" "${REVIEW:-success}" ;;
    *) exit 1 ;;
  esac
}
export -f gh
bash -c "$gate"
for invalid in DIRECTOR_ID= GITHUB_ACTOR_ID=99 GITHUB_RUN_ATTEMPT=2 GITHUB_EVENT_NAME=push \
  GITHUB_REF=refs/heads/dev APPROVED_SHA=bad TIP=changed CI_RESULT=failure PR=[] APP_ID=1 REVIEW=skipped; do
  if env "$invalid" bash -c "$gate" >/dev/null 2>&1; then
    echo "Unexpected release with $invalid" >&2
    exit 1
  fi
done
echo "Release checks passed"

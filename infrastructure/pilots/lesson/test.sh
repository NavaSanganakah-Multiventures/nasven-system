#!/usr/bin/env bash
set -euo pipefail
export CI_PG_PASSWORD="$(openssl rand -hex 24)"
if [[ "${GITHUB_ACTIONS:-}" == true ]]; then echo "::add-mask::$CI_PG_PASSWORD"; fi
db=$(POSTGRES_PASSWORD="$CI_PG_PASSWORD" docker run -d --rm -p 127.0.0.1::5432 \
  -e POSTGRES_PASSWORD -e POSTGRES_USER=nasven_user -e POSTGRES_DB=nasven_db postgres:17-alpine)
trap 'docker stop "$db" >/dev/null' EXIT
export LESSON_TEST_PORT=$(docker port "$db" 5432/tcp | cut -d: -f2)
[[ "$LESSON_TEST_PORT" =~ ^[0-9]+$ ]]
for i in {1..45}; do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U nasven_user -d nasven_db >/dev/null; then
    node --test infrastructure/pilots/lesson/workflow.test.mjs infrastructure/pilots/lesson/workflow-key.test.mjs
    exit 0
  fi
  sleep 1
done
exit 1

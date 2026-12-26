#!/usr/bin/env bash
# Disposable runner only. No GitHub, production or long-lived credentials.
set -euo pipefail
: "${GITHUB_ENV:?Expected a GitHub Actions job environment}"
pg_password=$(openssl rand -hex 24)
admin_password=$(openssl rand -hex 24)
echo "::add-mask::$pg_password"
echo "::add-mask::$admin_password"

# Each job has its own GitHub-hosted VM. Bind only to the loopback device.
POSTGRES_PASSWORD="$pg_password" docker run --detach --rm --name nasven-ci-db \
  --publish 127.0.0.1:5432:5432 --env POSTGRES_PASSWORD \
  --env POSTGRES_USER=nasven_user --env POSTGRES_DB=nasven_db postgres:17-alpine
for attempt in {1..60}; do
  if PGPASSWORD="$pg_password" docker exec -e PGPASSWORD nasven-ci-db \
      psql -X -h 127.0.0.1 -U nasven_user -d nasven_db -c 'SELECT 1' >/dev/null 2>&1; then
    {
      echo "CI_PG_PASSWORD=$pg_password"
      echo "CI_ADMIN_PASSWORD=$admin_password"
    } >> "$GITHUB_ENV"
    exit 0
  fi
  sleep 1
done
echo "::error::PostgreSQL was not ready after 60 seconds"
exit 1

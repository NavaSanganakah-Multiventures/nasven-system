#!/usr/bin/env bash
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
#
# Build and deploy one frontend app — or every one of them — to Cloudflare
# Workers, without leaving the monorepo (Rule 03 §1) and using npm only
# (Rule 05 §2).
#
#   ./scripts/frontend/deploy-worker.sh books
#   ./scripts/frontend/deploy-worker.sh all
#   ./scripts/frontend/deploy-worker.sh all --dry-run
#
# Per app it does exactly the sequence the rules describe:
#   npm install --legacy-peer-deps        (Rule 05 §2)
#   opennextjs-cloudflare build
#   wrangler deploy --dry-run             (Rule 18 portability gate)
#   wrangler deploy                       (Rule 05 §2.1)

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TEMPLATE="$REPO_ROOT/infrastructure/cloudflare/frontend-worker.template.jsonc"
APPS_DIR="$REPO_ROOT/frontend/apps"

# The API origin is baked into the build (next.config rewrites are evaluated at
# build time), so it has to be in the environment when `next build` runs. One
# value, both runtimes (Rule 18 §5.2): a Worker must never be built with
# 127.0.0.1, because it has no loopback server.
export NASVEN_API_ORIGIN="${NASVEN_API_ORIGIN:-https://api.nasven.com}"

# Apps that exist today. A directory without package.json is skipped, so this
# list may name something that has not been created yet without breaking.
ALL_APPS=(account admin astrology books crm lms marketplace portal yagya-ashram)

# The hostname each app answers on. A custom domain, never a route: a route is a
# pattern the zone has to keep, and on 24-11-2026 the nasven.com and www routes
# vanished from the zone by themselves — no error, no warning, the site simply
# stopped answering. A custom domain is a property of the Worker, so there is no
# pattern to lose.
#
# The mapping itself lives in scripts/frontend/hostname-for.sh, sourced here and
# by .github/workflows/deploy-frontend.yml, so the two deploy paths cannot drift.
# shellcheck source=hostname-for.sh
. "$REPO_ROOT/scripts/frontend/hostname-for.sh"

DRY_RUN=0
TARGET=""

for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    -*) echo "unknown flag: $arg" >&2; exit 2 ;;
    *) TARGET="$arg" ;;
  esac
done

[ -n "$TARGET" ] || { echo "usage: deploy-worker.sh <app|all> [--dry-run]" >&2; exit 2; }

if [ "$TARGET" = "all" ]; then
  APPS=("${ALL_APPS[@]}")
else
  # A named app must exist. Silently skipping a typo would look like success.
  [ -d "$APPS_DIR/$TARGET" ] || { echo "no such app: $TARGET" >&2; exit 2; }
  APPS=("$TARGET")
fi

failures=()

deploy_one() {
  local app="$1"
  local dir="$APPS_DIR/$app"

  echo
  echo "══════════════════════════════════════════════════════════════"
  echo "  $app"
  echo "══════════════════════════════════════════════════════════════"

  if [ ! -f "$dir/package.json" ]; then
    echo "  skip: no package.json (app not created yet)"
    return 0
  fi

  cd "$dir"

  # Rule 05 §2 — npm, always.
  echo "  [1/5] npm install --legacy-peer-deps"
  npm install --legacy-peer-deps --no-audit --no-fund

  # The adapter is build tooling, not a runtime dependency of the app, so it is
  # installed without touching package.json. If it is already a devDependency,
  # the step is a no-op.
  if [ ! -x node_modules/.bin/opennextjs-cloudflare ] || [ ! -x node_modules/.bin/wrangler ]; then
    echo "  [1b ] installing @opennextjs/cloudflare + wrangler (not saved)"
    npm install --no-save --no-audit --no-fund @opennextjs/cloudflare@latest wrangler@latest
  fi

  # Render the shared template into the app, so the settings live in one file.
  local host
  host="$(hostname_for "$app")"
  sed -e "s/__APP__/$app/g" -e "s/__HOST__/$host/g" "$TEMPLATE" > wrangler.jsonc
  echo "  [2/5] wrangler.jsonc rendered from the template (custom domain: $host)"

  if [ ! -f open-next.config.ts ]; then
    cat > open-next.config.ts <<'TS'
// NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
// OpenNext adapter config — packages the Next build as a Worker.
import { defineCloudflareConfig } from '@opennextjs/cloudflare';

export default defineCloudflareConfig();
TS
    echo "  [2b ] open-next.config.ts created"
  fi

  # Split into two steps on purpose. `opennextjs-cloudflare build` runs the
  # Next build itself, and on a slow machine the two together exceed a short
  # command timeout and get killed halfway — which looks like an OpenNext error
  # but is only the clock. Building Next first and packaging second makes each
  # step fit, and the result is identical.
  echo "  [3/5] next build --no-lint"
  npx next build --no-lint

  echo "  [3b ] opennextjs-cloudflare build --skipNextBuild"
  npx opennextjs-cloudflare build --skipNextBuild

  echo "  [4/5] wrangler deploy --dry-run  (Rule 18 gate)"
  npx wrangler deploy --dry-run --outdir=.open-next/bundled

  if [ "$DRY_RUN" -eq 1 ]; then
    echo "  [5/5] skipped deploy (--dry-run)"
    return 0
  fi

  echo "  [5/5] wrangler deploy"
  npx wrangler deploy

  echo "  done: https://nasven-web-$app.<your-subdomain>.workers.dev"
}

for app in "${APPS[@]}"; do
  if ! ( deploy_one "$app" ); then
    echo "  FAILED: $app" >&2
    failures+=("$app")
  fi
done

echo
if [ ${#failures[@]} -gt 0 ]; then
  echo "FAILED APPS: ${failures[*]}" >&2
  echo "Nothing is hidden: a failed app is named here and the exit code is non-zero." >&2
  exit 1
fi

if [ "$DRY_RUN" -eq 1 ]; then
  echo "All requested apps built and validated. Deploy skipped (--dry-run)."
else
  echo "All requested apps built and deployed."
fi

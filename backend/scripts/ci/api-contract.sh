#!/usr/bin/env bash
set -euo pipefail
: "${BASE_SHA:?Set BASE_SHA to the target commit}"
tmp=$(mktemp -d .api-check.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
git archive "$BASE_SHA" backend/services/core-api/src | tar -x -C "$tmp"
git diff --no-renames --name-only -z "$BASE_SHA" HEAD > "$tmp/files"
for tree in "$tmp" .; do
  output=before
  if [[ "$tree" == . ]]; then output=after; fi
  TREE="$tree" OUT="$tmp/$output" node_modules/.bin/tsx -e '
    const {app} = require("./" + process.env.TREE + "/backend/services/core-api/src/index.ts");
    const routes = app.routes.map(({method,path}) => method + " " + path);
    require("node:fs").writeFileSync(process.env.OUT, JSON.stringify([...new Set(routes)]));
    process.exit(0);
  '
done
node backend/scripts/ci/api-contract.mjs "$tmp"

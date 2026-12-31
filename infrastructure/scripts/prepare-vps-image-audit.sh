#!/usr/bin/env bash
# Assemble and test the exact reviewed read-only script, without contacting VPS.
set -euo pipefail
out=${1:?Pass the output script path}
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
cd "$root"
source infrastructure/scripts/docker-image-rollback.sh
{
    echo 'set -euo pipefail'
    declare -p ROLLBACK_SERVICES
    declare -f running_image_id
    sed -n '/^app=/,$p' infrastructure/scripts/check-rollback-images.sh
} > "$out"
grep -q '^exit "\$result"' "$out"
bash -n "$out"
bash backend/tests/test-check-rollback-images.sh "$out"

#!/usr/bin/env bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Cloud Run — Track A domain cutover helper (Singapore / domain mapping)
#
# Creates the Cloud Run domain mapping for api.nasven.com and prints the DNS
# records you must add at Cloudflare. It deliberately does NOT change DNS or
# the Cloudflare Worker; those stay manual so the cutover is reversible.
#
# Required environment:
#   PROJECT       GCP project id
#
# Optional environment:
#   REGION        default asia-southeast1 (domain mappings supported)
#   SERVICE       default nasven-core-api
#   DOMAIN        default api.nasven.com
#   BASE_DOMAIN   default nasven.com (used for ownership verification)
#
# Mumbai (asia-south1) does not support domain mappings. Use the global
# external Application Load Balancer path in README.md §5.2 instead.
# ==============================================================================

set -euo pipefail

PROJECT="${PROJECT:?Set PROJECT to your GCP project id}"
REGION="${REGION:-asia-southeast1}"
SERVICE="${SERVICE:-nasven-core-api}"
DOMAIN="${DOMAIN:-api.nasven.com}"
BASE_DOMAIN="${BASE_DOMAIN:-nasven.com}"

if [[ "$REGION" == "asia-south1" ]]; then
  echo "[cutover] ${REGION} does not support Cloud Run domain mappings." >&2
  echo "[cutover] Use the global external Application Load Balancer (README §5.2)." >&2
  exit 1
fi

gcloud config set project "$PROJECT" >/dev/null

echo "[cutover] checking domain ownership for ${BASE_DOMAIN}"
if ! gcloud domains list-user-verified --format='value(domain)' 2>/dev/null \
  | grep -qx "${BASE_DOMAIN}"; then
  echo "[cutover] ${BASE_DOMAIN} is not verified for this account." >&2
  echo "[cutover] Run: gcloud domains verify ${BASE_DOMAIN}" >&2
  echo "[cutover] Complete the Search Console flow, then re-run this script." >&2
  exit 1
fi

if gcloud beta run domain-mappings describe \
  --domain "$DOMAIN" --region "$REGION" >/dev/null 2>&1; then
  echo "[cutover] domain mapping already exists; leaving it in place"
else
  echo "[cutover] creating ${DOMAIN} -> ${SERVICE} (${REGION})"
  gcloud beta run domain-mappings create \
    --service "$SERVICE" \
    --domain "$DOMAIN" \
    --region "$REGION"
fi

echo
echo "[cutover] add these records at Cloudflare as DNS-only (grey cloud):"
gcloud beta run domain-mappings describe \
  --domain "$DOMAIN" --region "$REGION" \
  --format='yaml(status.resourceRecords)'

cat <<EOF

[cutover] next steps (manual):
  1. Add the records above with the Cloudflare proxy OFF.
  2. Wait until the mapping is ready:
       gcloud beta run domain-mappings describe \\
         --domain ${DOMAIN} --region ${REGION}
  3. Remove the api.nasven.com route from
     infrastructure/cloudflare/wrangler.jsonc and deploy the Worker.
  4. Turn the Cloudflare proxy ON and set SSL mode to Full (strict).
  5. Verify:
       curl -fsS https://${DOMAIN}/health
  6. Disable the API Worker deploy in
     .github/workflows/deploy-worker.yml (workflow_dispatch only).

[cutover] rollback: re-add the Worker route, deploy it, and remove the
[cutover] domain mapping with:
  gcloud beta run domain-mappings delete \\
    --domain ${DOMAIN} --region ${REGION}
EOF

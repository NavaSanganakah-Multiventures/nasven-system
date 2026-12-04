#!/usr/bin/env bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Cloud Run — Track A deployment (zero application-code change)
#
# This script builds both images, makes sure the GCS media bucket exists, grants
# the runtime service account access, and deploys:
#   - nasven-core-api       (public, Hono on Node 20)
#   - nasven-heavy-worker   (public URL + X-Internal-Secret, FastAPI/Python 3.11)
#
# It does NOT touch DNS or the Cloudflare Worker. Domain cutover stays a manual
# step so you can test the *.run.app URLs first. See README.md in this folder.
#
# Required environment:
#   PROJECT         GCP project id
#   MEDIA_BUCKET    GCS bucket name, e.g. nasven-media-prod-<project>
#   PGHOST          PostgreSQL host (Neon or other managed Postgres)
#   PGDATABASE      database name
#   PGUSER          database user
#
# Optional environment:
#   REGION          default asia-southeast1 (Singapore; domain mapping supported)
#   TAG             default current git short SHA
#   REPO            Artifact Registry repo, default nasven
#   RUNTIME_SA      runtime service account; default Compute Engine default SA
#   CORE_API_URL    callback base URL; default is the deployed core-api URL
#   ALLOWED_ORIGINS default the production origins from env.ts
#   BOOTSTRAP      1 (default) creates the bucket and grants IAM; set 0 when a
#                  CI deployer identity already has those permissions.
#
# Secrets expected in Secret Manager (create them once, see README.md):
#   nasven-db-password, jwt-access, jwt-refresh, internal-worker,
#   migration-admin, portal-encryption
# Optional (used when present):
#   livekit-api-key, livekit-api-secret, smtp-user, smtp-pass,
#   razorpay-key-id, razorpay-key-secret, razorpay-webhook-secret, metrics-token
# ==============================================================================

set -euo pipefail

PROJECT="${PROJECT:?Set PROJECT to your GCP project id}"
MEDIA_BUCKET="${MEDIA_BUCKET:?Set MEDIA_BUCKET to the GCS media bucket name}"
PGHOST="${PGHOST:?Set PGHOST to the PostgreSQL host}"
PGDATABASE="${PGDATABASE:?Set PGDATABASE to the PostgreSQL database name}"
PGUSER="${PGUSER:?Set PGUSER to the PostgreSQL user}"

REGION="${REGION:-asia-southeast1}"
TAG="${TAG:-$(git rev-parse --short HEAD 2>/dev/null || date +%Y%m%d%H%M%S)}"
REPO="${REPO:-nasven}"
CORE_SERVICE="${CORE_SERVICE:-nasven-core-api}"
WORKER_SERVICE="${WORKER_SERVICE:-nasven-heavy-worker}"
CORE_API_URL="${CORE_API_URL:-}"
ALLOWED_ORIGINS="${ALLOWED_ORIGINS:-https://dheetantra.nasven.com,https://navasanganakah.com,https://api.nasven.com}"

IMAGE_BASE="${REGION}-docker.pkg.dev/${PROJECT}/${REPO}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

command -v gcloud >/dev/null 2>&1 || {
  echo "[cloud-run] gcloud is not installed." >&2
  exit 1
}

echo "[cloud-run] project=${PROJECT} region=${REGION} tag=${TAG}"

gcloud config set project "${PROJECT}" >/dev/null

# ---------------------------------------------------------------------------
# 1. Runtime identity and one-time bootstrap (idempotent)
# ---------------------------------------------------------------------------
PROJECT_NUMBER="${PROJECT_NUMBER:-$(gcloud projects describe "${PROJECT}" --format='value(projectNumber)')}"
if [ -z "${RUNTIME_SA:-}" ]; then
  RUNTIME_SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"
fi

BOOTSTRAP="${BOOTSTRAP:-1}"
if [ "${BOOTSTRAP}" = "1" ]; then
  if ! gcloud storage buckets describe "gs://${MEDIA_BUCKET}" >/dev/null 2>&1; then
    echo "[cloud-run] creating gs://${MEDIA_BUCKET} in ${REGION}"
    gcloud storage buckets create "gs://${MEDIA_BUCKET}" \
      --location="${REGION}" \
      --uniform-bucket-level-access
  else
    echo "[cloud-run] bucket gs://${MEDIA_BUCKET} already exists"
  fi

  echo "[cloud-run] granting roles/storage.objectUser to ${RUNTIME_SA}"
  gcloud storage buckets add-iam-policy-binding "gs://${MEDIA_BUCKET}" \
    --member="serviceAccount:${RUNTIME_SA}" \
    --role="roles/storage.objectUser" \
    >/dev/null

  # Cloud Build pushes the images; older projects may not have this binding yet.
  gcloud projects add-iam-policy-binding "${PROJECT}" \
    --member="serviceAccount:${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com" \
    --role="roles/artifactregistry.writer" \
    >/dev/null 2>&1 || \
    echo "[cloud-run] warning: could not grant Artifact Registry Writer to the Cloud Build service account; build may fail until it is granted."
else
  echo "[cloud-run] BOOTSTRAP=0: bucket, IAM and Cloud Build permissions are pre-created"
fi

# ---------------------------------------------------------------------------
# 2. Build and push images
# ---------------------------------------------------------------------------
echo "[cloud-run] building core-api image"
gcloud builds submit --tag "${IMAGE_BASE}/core-api:${TAG}" "${ROOT_DIR}"

echo "[cloud-run] building heavy-worker image"
gcloud builds submit --tag "${IMAGE_BASE}/heavy-worker:${TAG}" \
  "${ROOT_DIR}/backend/services/heavy-worker"

# ---------------------------------------------------------------------------
# 3. Secret Manager helpers
# ---------------------------------------------------------------------------
SECRET_ARGS=()

add_secret() {
  local env_name="$1" secret_name="$2" required="${3:-required}"
  if gcloud secrets describe "${secret_name}" >/dev/null 2>&1; then
    SECRET_ARGS+=("${env_name}=${secret_name}:latest")
    if [ "${BOOTSTRAP}" = "1" ]; then
      gcloud secrets add-iam-policy-binding "${secret_name}" \
        --member="serviceAccount:${RUNTIME_SA}" \
        --role="roles/secretmanager.secretAccessor" \
        >/dev/null
    fi
  elif [ "${required}" = "required" ]; then
    echo "[cloud-run] missing required Secret Manager secret: ${secret_name}" >&2
    exit 1
  fi
}

add_secret NASVEN_DB_PASSWORD nasven-db-password
add_secret JWT_ACCESS_SECRET jwt-access
add_secret JWT_REFRESH_SECRET jwt-refresh
add_secret INTERNAL_WORKER_SECRET internal-worker
add_secret MIGRATION_ADMIN_SECRET migration-admin
add_secret PORTAL_ENCRYPTION_KEY portal-encryption
add_secret LIVEKIT_API_KEY livekit-api-key optional
add_secret LIVEKIT_API_SECRET livekit-api-secret optional
add_secret SMTP_USER smtp-user optional
add_secret SMTP_PASS smtp-pass optional
add_secret RAZORPAY_KEY_ID razorpay-key-id optional
add_secret RAZORPAY_KEY_SECRET razorpay-key-secret optional
add_secret RAZORPAY_WEBHOOK_SECRET razorpay-webhook-secret optional
add_secret METRICS_TOKEN metrics-token optional

SECRETS="$(IFS=,; echo "${SECRET_ARGS[*]}")"

# ---------------------------------------------------------------------------
# 4. Deploy core-api first (its worker URL is filled in after the worker exists)
# ---------------------------------------------------------------------------
# Use an env file instead of --set-env-vars: ALLOWED_ORIGINS contains commas,
# which would otherwise be parsed as extra key-value pairs.
CORE_ENV_FILE="$(mktemp)"
WORKER_ENV_FILE="$(mktemp)"
trap 'rm -f "${CORE_ENV_FILE:-}" "${WORKER_ENV_FILE:-}"' EXIT

cat > "${CORE_ENV_FILE}" <<EOF
NODE_ENV="production"
RUNTIME="node-vps"
PLATFORM="cloud-run"
PGSSLMODE="require"
PGHOST="${PGHOST}"
PGDATABASE="${PGDATABASE}"
PGUSER="${PGUSER}"
STORAGE_VAULT_PATH="/var/nasven/storage"
DATABASE_POOL_MAX="5"
ALLOWED_ORIGINS="${ALLOWED_ORIGINS}"
SMTP_HOST="${SMTP_HOST:-smtp.zeptomail.in}"
SMTP_PORT="${SMTP_PORT:-465}"
SMTP_SECURE="${SMTP_SECURE:-true}"
SMTP_IS_PUBLIC_SUBMISSION="${SMTP_IS_PUBLIC_SUBMISSION:-true}"
EOF

echo "[cloud-run] deploying ${CORE_SERVICE}"
gcloud run deploy "${CORE_SERVICE}" \
  --image "${IMAGE_BASE}/core-api:${TAG}" \
  --region "${REGION}" \
  --service-account "${RUNTIME_SA}" \
  --allow-unauthenticated \
  --execution-environment gen2 \
  --min-instances 0 \
  --max-instances 10 \
  --concurrency 40 \
  --timeout 60 \
  --port 8080 \
  --add-volume name=media,type=cloud-storage,bucket="${MEDIA_BUCKET}",readonly=false \
  --add-volume-mount volume=media,mount-path=/var/nasven/storage \
  --env-vars-file "${CORE_ENV_FILE}" \
  --set-secrets "${SECRETS}"

CORE_URL="$(gcloud run services describe "${CORE_SERVICE}" \
  --region "${REGION}" --format='value(status.url)')"
CORE_API_URL="${CORE_API_URL:-${CORE_URL}}"
echo "[cloud-run] core-api staging URL: ${CORE_URL}"
echo "[cloud-run] worker callbacks will go to: ${CORE_API_URL}"

# ---------------------------------------------------------------------------
# 5. Deploy heavy worker (Track A: public URL + existing X-Internal-Secret)
# ---------------------------------------------------------------------------
cat > "${WORKER_ENV_FILE}" <<EOF
NODE_ENV="production"
STORAGE_VAULT_PATH="/var/nasven/storage"
CORE_API_URL="${CORE_API_URL}"
EOF

echo "[cloud-run] deploying ${WORKER_SERVICE}"
gcloud run deploy "${WORKER_SERVICE}" \
  --image "${IMAGE_BASE}/heavy-worker:${TAG}" \
  --region "${REGION}" \
  --service-account "${RUNTIME_SA}" \
  --ingress all \
  --allow-unauthenticated \
  --no-cpu-throttling \
  --execution-environment gen2 \
  --min-instances 0 \
  --max-instances 5 \
  --memory 1Gi \
  --timeout 300 \
  --port 8080 \
  --add-volume name=media,type=cloud-storage,bucket="${MEDIA_BUCKET}",readonly=false \
  --add-volume-mount volume=media,mount-path=/var/nasven/storage \
  --env-vars-file "${WORKER_ENV_FILE}" \
  --set-secrets "INTERNAL_WORKER_SECRET=internal-worker:latest"

WORKER_URL="$(gcloud run services describe "${WORKER_SERVICE}" \
  --region "${REGION}" --format='value(status.url)')"
echo "[cloud-run] heavy-worker staging URL: ${WORKER_URL}"

# ---------------------------------------------------------------------------
# 6. Wire the worker URL into core-api (the service was deployed first, so this
#    is the second half of the circular dependency; update, do not replace, the
#    environment variables set above).
# ---------------------------------------------------------------------------
echo "[cloud-run] setting PYTHON_WORKER_URL on ${CORE_SERVICE}"
gcloud run services update "${CORE_SERVICE}" \
  --region "${REGION}" \
  --update-env-vars "PYTHON_WORKER_URL=${WORKER_URL}"

echo "[cloud-run] done."
echo "[cloud-run] verify: curl -fsS ${CORE_URL}/health"
echo "[cloud-run] verify: curl -fsS ${WORKER_URL}/health"

# ---------------------------------------------------------------------------
# 7. Print the manual steps that follow the deploy
# ---------------------------------------------------------------------------
cat <<EOF

[cloud-run] Track A deploy complete.

  core-api:     ${CORE_URL}
  heavy-worker: ${WORKER_URL}
  media bucket: gs://${MEDIA_BUCKET}

Next (manual, after testing the *.run.app URLs):
  1. Warm up and run the test matrix from plan/cloud-run-migration-plan.md §11.
  2. Upload a file, restart both revisions, download it again.
  3. Generate a Hindi astrology PDF and confirm the Devanagari text renders.
  4. Copy R2 -> GCS once more (final sync):
       rclone sync r2:nasven-media gcs:${MEDIA_BUCKET} --checksum --progress
  5. Cut over api.nasven.com only after those pass. See README.md.

EOF

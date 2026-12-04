#!/usr/bin/env bash
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# One-time bootstrap: let GitHub Actions deploy the backend to Cloud Run
#
# Run this ONCE from Cloud Shell (or a machine signed in as a project owner).
# It creates:
#   - the Artifact Registry repository
#   - a dedicated runtime service account for the two Cloud Run services
#   - a dedicated deployer service account for GitHub Actions
#   - the GCS media bucket and its runtime permission
#   - a GitHub OIDC Workload Identity Federation pool/provider (no JSON key)
#
# It does NOT create application secrets. Create them first with the block in
# README.md §2.1 (nasven-db-password, jwt-access, ...).
#
# Required:
#   PROJECT        GCP project id
#
# Optional:
#   GITHUB_REPO    default NavaSanganakah-Multiventures/nasven-system
#   REGION         default asia-southeast1
#   REPO           Artifact Registry repo, default nasven
#   MEDIA_BUCKET   default nasven-media-prod-<PROJECT>
#   RUNTIME_SA_NAME default nasven-runtime
#   DEPLOYER_SA_NAME default nasven-gh-deployer
#   POOL           WIF pool, default github
#   PROVIDER       WIF provider, default github-main
# ==============================================================================

set -euo pipefail

PROJECT="${PROJECT:?Set PROJECT to your GCP project id}"
GITHUB_REPO="${GITHUB_REPO:-NavaSanganakah-Multiventures/nasven-system}"
REGION="${REGION:-asia-southeast1}"
REPO="${REPO:-nasven}"
MEDIA_BUCKET="${MEDIA_BUCKET:-nasven-media-prod-${PROJECT}}"
RUNTIME_SA_NAME="${RUNTIME_SA_NAME:-nasven-runtime}"
DEPLOYER_SA_NAME="${DEPLOYER_SA_NAME:-nasven-gh-deployer}"
POOL="${POOL:-github}"
PROVIDER="${PROVIDER:-github-main}"

command -v gcloud >/dev/null 2>&1 || {
  echo "[bootstrap] gcloud is not installed." >&2
  exit 1
}

gcloud config set project "${PROJECT}" >/dev/null
PROJECT_NUMBER="$(gcloud projects describe "${PROJECT}" --format='value(projectNumber)')"
RUNTIME_SA="${RUNTIME_SA_NAME}@${PROJECT}.iam.gserviceaccount.com"
DEPLOYER_SA="${DEPLOYER_SA_NAME}@${PROJECT}.iam.gserviceaccount.com"

echo "[bootstrap] project=${PROJECT} (${PROJECT_NUMBER}) region=${REGION}"
echo "[bootstrap] github repo=${GITHUB_REPO}"

# ---------------------------------------------------------------------------
# 1. APIs
# ---------------------------------------------------------------------------
echo "[bootstrap] enabling APIs"
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  storage.googleapis.com \
  iam.googleapis.com \
  iamcredentials.googleapis.com \
  sts.googleapis.com \
  cloudresourcemanager.googleapis.com

# ---------------------------------------------------------------------------
# 2. Artifact Registry
# ---------------------------------------------------------------------------
if ! gcloud artifacts repositories describe "${REPO}" \
  --location="${REGION}" >/dev/null 2>&1; then
  echo "[bootstrap] creating Artifact Registry ${REPO}"
  gcloud artifacts repositories create "${REPO}" \
    --repository-format=docker \
    --location="${REGION}" \
    --description="NASVEN backend images"
else
  echo "[bootstrap] Artifact Registry ${REPO} already exists"
fi

# ---------------------------------------------------------------------------
# 3. Service accounts
# ---------------------------------------------------------------------------
ensure_sa() {
  local email="$1" display="$2"
  if ! gcloud iam service-accounts describe "${email}" >/dev/null 2>&1; then
    echo "[bootstrap] creating service account ${email}"
    gcloud iam service-accounts create "${email%%@*}" --display-name="${display}"
  else
    echo "[bootstrap] service account ${email} already exists"
  fi
}

ensure_sa "${RUNTIME_SA}" "NASVEN Cloud Run runtime"
ensure_sa "${DEPLOYER_SA}" "NASVEN GitHub Actions deployer"

# ---------------------------------------------------------------------------
# 4. Media bucket + runtime access
# ---------------------------------------------------------------------------
if ! gcloud storage buckets describe "gs://${MEDIA_BUCKET}" >/dev/null 2>&1; then
  echo "[bootstrap] creating gs://${MEDIA_BUCKET}"
  gcloud storage buckets create "gs://${MEDIA_BUCKET}" \
    --location="${REGION}" \
    --uniform-bucket-level-access
else
  echo "[bootstrap] bucket gs://${MEDIA_BUCKET} already exists"
fi

gcloud storage buckets add-iam-policy-binding "gs://${MEDIA_BUCKET}" \
  --member="serviceAccount:${RUNTIME_SA}" \
  --role="roles/storage.objectUser" \
  >/dev/null

# Cloud Build stages the uploaded source in gs://<PROJECT>_cloudbuild. Create it
# explicitly and scope the deployer to that bucket only, so `gcloud builds
# submit` works without project-wide storage admin.
STAGING_BUCKET="${PROJECT}_cloudbuild"
if ! gcloud storage buckets describe "gs://${STAGING_BUCKET}" >/dev/null 2>&1; then
  echo "[bootstrap] creating gs://${STAGING_BUCKET}"
  gcloud storage buckets create "gs://${STAGING_BUCKET}" \
    --location=us \
    --uniform-bucket-level-access
fi

for member in "serviceAccount:${DEPLOYER_SA}" \
  "serviceAccount:${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com"; do
  gcloud storage buckets add-iam-policy-binding "gs://${STAGING_BUCKET}" \
    --member="${member}" \
    --role="roles/storage.objectAdmin" \
    >/dev/null
done

# Cloud Build pushes the images.
gcloud projects add-iam-policy-binding "${PROJECT}" \
  --member="serviceAccount:${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com" \
  --role="roles/artifactregistry.writer" \
  >/dev/null 2>&1 || \
  echo "[bootstrap] warning: could not grant Artifact Registry Writer to Cloud Build"

# ---------------------------------------------------------------------------
# 5. Deployer permissions (least privilege for this repo's workflow)
# ---------------------------------------------------------------------------
grant_project_role() {
  gcloud projects add-iam-policy-binding "${PROJECT}" \
    --member="serviceAccount:${DEPLOYER_SA}" \
    --role="$1" \
    >/dev/null
}

echo "[bootstrap] granting deployer roles"
grant_project_role roles/run.admin
grant_project_role roles/cloudbuild.builds.editor
grant_project_role roles/serviceusage.serviceUsageConsumer
grant_project_role roles/secretmanager.viewer

# The deployer deploys AS the runtime account; it must not be able to act as
# every service account in the project.
gcloud iam service-accounts add-iam-policy-binding "${RUNTIME_SA}" \
  --member="serviceAccount:${DEPLOYER_SA}" \
  --role="roles/iam.serviceAccountUser" \
  >/dev/null

# ---------------------------------------------------------------------------
# 6. Workload Identity Federation for GitHub Actions (keyless)
# ---------------------------------------------------------------------------
if ! gcloud iam workload-identity-pools describe "${POOL}" \
  --location=global >/dev/null 2>&1; then
  echo "[bootstrap] creating Workload Identity pool ${POOL}"
  gcloud iam workload-identity-pools create "${POOL}" \
    --location=global \
    --display-name="GitHub Actions"
else
  echo "[bootstrap] Workload Identity pool ${POOL} already exists"
fi

if ! gcloud iam workload-identity-pools providers describe "${PROVIDER}" \
  --location=global --workload-identity-pool="${POOL}" >/dev/null 2>&1; then
  echo "[bootstrap] creating OIDC provider ${PROVIDER}"
  gcloud iam workload-identity-pools providers create-oidc "${PROVIDER}" \
    --location=global \
    --workload-identity-pool="${POOL}" \
    --display-name="GitHub main branch" \
    --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
    --attribute-condition="assertion.repository == '${GITHUB_REPO}' && assertion.ref == 'refs/heads/main'"
else
  echo "[bootstrap] OIDC provider ${PROVIDER} already exists (left unchanged)"
fi

# Only tokens from this repository (and, via the condition above, main) may
# impersonate the deployer.
gcloud iam service-accounts add-iam-policy-binding "${DEPLOYER_SA}" \
  --member="principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/attribute.repository/${GITHUB_REPO}" \
  --role="roles/iam.workloadIdentityUser" \
  >/dev/null

PROVIDER_NAME="projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/providers/${PROVIDER}"

cat <<EOF

[bootstrap] done.

Add these GitHub repository variables (Settings -> Secrets and variables -> Actions -> Variables):
  GCP_PROJECT_ID                 ${PROJECT}
  GCP_REGION                     ${REGION}
  GCS_MEDIA_BUCKET               ${MEDIA_BUCKET}
  GCP_RUNTIME_SERVICE_ACCOUNT    ${RUNTIME_SA}
  PGHOST                         <your PostgreSQL host>
  PGDATABASE                     <your database name>
  PGUSER                         <your database user>

Add these GitHub repository secrets:
  GCP_WORKLOAD_IDENTITY_PROVIDER ${PROVIDER_NAME}
  GCP_DEPLOY_SERVICE_ACCOUNT     ${DEPLOYER_SA}

Still required once: create the application secrets in Secret Manager
(README.md section 2.1) before the first workflow run.

Then run the "Deploy Backend to Cloud Run" workflow manually once.
EOF

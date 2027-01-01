#!/usr/bin/env bash
# NASVEN System: one-time Google Cloud setup for Core API on Cloud Run.
# Run in Google Cloud Shell from a checkout of this repository:
#   bash infrastructure/gcp/bootstrap.sh          # plan only, changes nothing
#   bash infrastructure/gcp/bootstrap.sh apply    # create / update resources
# Idempotent: re-running skips what already exists. No keys are downloaded and
# no secret values are created; only empty Secret Manager containers.
set -euo pipefail

MODE="${1:-plan}"
HERE="$(cd "$(dirname "$0")" && pwd)"
HELPER="python3 $HERE/core_api_runtime.py"
manifest() { python3 -c "import json,sys;d=json.load(open('$HERE/core-api-runtime.json'))
for k in sys.argv[1:]: d=d[k]
print(d)" "$@"; }
PROJECT="$(manifest project)"
REGION="$(manifest region)"
REPO_ID="$(manifest github repository_id)"
OWNER_ID="$(manifest github owner_id)"
REPO="$(manifest github repository)"
AR_REPO="$(manifest artifact_repository)"
SEEDER="$(manifest service_accounts seeder)"
GH_SYNC="$(manifest service_accounts github_sync)"
POOL=github-pool
PROVIDER=nasven-system

[[ "$MODE" == plan || "$MODE" == apply ]] || { echo "usage: $0 [plan|apply]"; exit 2; }
run() { echo "+ $*"; if [[ "$MODE" == apply ]]; then "$@"; fi; }
exists() { "$@" >/dev/null 2>&1; }

gcloud config set project "$PROJECT" >/dev/null
NUMBER="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
echo "project=$PROJECT number=$NUMBER region=$REGION mode=$MODE"
sa() { echo "$1@$PROJECT.iam.gserviceaccount.com"; }
prefix() { echo "projects/$NUMBER/secrets/nasven-system-$1-"; }

echo "== 1. APIs"
run gcloud services enable run.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com iam.googleapis.com iamcredentials.googleapis.com \
  sts.googleapis.com cloudresourcemanager.googleapis.com cloudscheduler.googleapis.com \
  logging.googleapis.com

echo "== 2. Artifact Registry"
exists gcloud artifacts repositories describe "$AR_REPO" --location="$REGION" ||
  run gcloud artifacts repositories create "$AR_REPO" --repository-format=docker \
    --location="$REGION" --description="NASVEN System images"

echo "== 3. Service accounts"
for name in nasven-core-staging-deploy nasven-core-prod-deploy nasven-core-staging-run nasven-core-prod-run \
            "$SEEDER" "$GH_SYNC"; do
  exists gcloud iam service-accounts describe "$(sa "$name")" ||
    run gcloud iam service-accounts create "$name" --display-name="$name"
done

echo "== 4. Workload Identity Federation (GitHub OIDC, this repository only)"
exists gcloud iam workload-identity-pools describe "$POOL" --location=global ||
  run gcloud iam workload-identity-pools create "$POOL" --location=global --display-name="GitHub"
CONDITION="assertion.repository_id=='$REPO_ID' && assertion.repository_owner_id=='$OWNER_ID' && assertion.ref=='refs/heads/main' && assertion.event_name=='workflow_dispatch' && assertion.workflow_ref in ['${REPO}/.github/workflows/gcp-secrets.yml@refs/heads/main', '${REPO}/.github/workflows/deploy-core-cloud-run.yml@refs/heads/main']"
MAP="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.repository_id=assertion.repository_id,attribute.environment=assertion.environment,attribute.ref=assertion.ref"
if exists gcloud iam workload-identity-pools providers describe "$PROVIDER" --location=global --workload-identity-pool="$POOL"; then
  run gcloud iam workload-identity-pools providers update-oidc "$PROVIDER" --location=global \
    --workload-identity-pool="$POOL" --attribute-mapping="$MAP" --attribute-condition="$CONDITION"
else
  run gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" --location=global \
    --workload-identity-pool="$POOL" --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="$MAP" \
    --attribute-condition="$CONDITION"
fi
POOL_ID="projects/$NUMBER/locations/global/workloadIdentityPools/$POOL"
# This repository was created 2026-10-29 (after GitHub's 2026-07-15 cutoff), so
# its OIDC subject uses the immutable format repo:OWNER@OWNER-ID/REPO@REPO-ID
# (verified via the GitHub OIDC customization API: use_immutable_subject=true).
subject() { echo "principal://iam.googleapis.com/$POOL_ID/subject/repo:${REPO%%/*}@$OWNER_ID/${REPO#*/}@$REPO_ID:environment:$1"; }
bind_wif() { run gcloud iam service-accounts add-iam-policy-binding "$(sa "$1")" \
  --role=roles/iam.workloadIdentityUser --member="$(subject "$2")" --condition=None >/dev/null; }
bind_wif nasven-core-staging-deploy staging
bind_wif nasven-core-prod-deploy production
bind_wif "$SEEDER" secrets-admin
bind_wif "$GH_SYNC" secrets-admin

echo "== 5. Roles (least privilege)"
proj_role() { run gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$(sa "$1")" \
  --role="$2" --condition="${3:-None}" >/dev/null; }
cond() { echo "expression=resource.name.startsWith('$(prefix "$1")'),title=nasven-system-$1-only"; }
# Each deployer may act only as its own runtime account, so a staging token
# cannot start a revision that reads production secrets. Residual risk:
# roles/run.admin is project-wide; protect the production environment.
# secretmanager.viewer is metadata only (no payloads), limited to its env prefix.
for pair in staging-deploy:staging-run:staging prod-deploy:prod-run:production; do
  IFS=: read -r d r e <<<"$pair"; deployer="nasven-core-$d"; runtime="nasven-core-$r"
  proj_role "$deployer" roles/run.admin
  proj_role "$deployer" roles/run.invoker   # explicit for the post-deploy smoke test
  proj_role "$deployer" roles/secretmanager.viewer "$(cond "$e")"
  run gcloud artifacts repositories add-iam-policy-binding "$AR_REPO" --location="$REGION" \
    --member="serviceAccount:$(sa "$deployer")" --role=roles/artifactregistry.writer >/dev/null
  run gcloud iam service-accounts add-iam-policy-binding "$(sa "$runtime")" \
    --member="serviceAccount:$(sa "$deployer")" --role=roles/iam.serviceAccountUser >/dev/null
done
proj_role nasven-core-staging-run roles/secretmanager.secretAccessor "$(cond staging)"
proj_role nasven-core-prod-run roles/secretmanager.secretAccessor "$(cond production)"
proj_role "$SEEDER" roles/secretmanager.secretVersionAdder "$(cond production)"
proj_role "$SEEDER" roles/secretmanager.viewer "$(cond production)"
proj_role "$GH_SYNC" roles/secretmanager.secretAccessor "$(cond production)"

echo "== 6. Empty secret containers (values are added separately)"
make_secret() {
  exists gcloud secrets describe "$1" ||
    run gcloud secrets create "$1" --replication-policy=user-managed --locations="$REGION" \
      --labels=system=nasven-system >/dev/null
}
for env in staging production; do
  for sid in $($HELPER resource-ids --env "$env"); do make_secret "$sid"; done
done
make_secret nasven-system-github-sync-token
run gcloud secrets add-iam-policy-binding nasven-system-github-sync-token \
  --member="serviceAccount:$(sa "$GH_SYNC")" --role=roles/secretmanager.secretAccessor >/dev/null
for pair in staging:staging-deploy production:prod-deploy; do
  run gcloud secrets add-iam-policy-binding "nasven-system-${pair%%:*}-core-api-vars" \
    --member="serviceAccount:$(sa "nasven-core-${pair##*:}")" --role=roles/secretmanager.secretAccessor >/dev/null
done

echo
echo "== GitHub repository variables to set (Settings > Secrets and variables > Actions > Variables):"
echo "GCP_PROJECT_ID=$PROJECT"
echo "GCP_WIF_PROVIDER=$POOL_ID/providers/$PROVIDER"
[[ "$MODE" == plan ]] && echo "(plan only: re-run with 'apply' to make these changes)"

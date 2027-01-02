#!/usr/bin/env bash
# NASVEN System: Google Cloud setup, one component and one environment at a time.
# Run in Google Cloud Shell from a checkout of this repository:
#   bash infrastructure/gcp/bootstrap.sh --component core|worker|scheduler --env staging|production
#       plan only (the default), changes nothing
#   bash infrastructure/gcp/bootstrap.sh --component worker --env staging apply
#       create / update resources (--apply is accepted too)
# Idempotent: re-running skips what already exists. No keys are downloaded and
# no secret values are created; only empty Secret Manager containers.
# Components:
#   core       Core deployer and runtime accounts, WIF binding, secrets of that environment.
#              --env production also covers the shared seeder and GitHub-sync identities.
#   worker     Heavy worker accounts, Cloud Tasks queue, worker IAM (run core first).
#   scheduler  Cloud Scheduler, and nothing else: one keyless account for this environment,
#              roles/run.invoker for that account on this environment's Core service only, and the
#              two OIDC HTTP jobs, which end PAUSED. It never touches the WIF pool or provider,
#              another account or service, the core or worker sections, an API or a secret. The
#              Scheduler API must already be enabled and the Core service must exist, otherwise it
#              stops before any write. Staging is opt-in (3 free jobs per billing account):
#              ENABLE_STAGING_SCHEDULER=1. Jobs are resumed only by the separate step
#                ACTIVATE_CONFIRM=<env> bash infrastructure/gcp/bootstrap.sh --component scheduler \
#                  --env <env> --activate apply
#              after founder approval (scheduler-runbook.md). Update never changes a job's state.
# Initial bootstrap versus daily deploy: this script never creates a Cloud Run
# service and never gives a deployer a project-wide Cloud Run role. The founder
# creates each service once (heavy-worker-runbook.md, "Create the service once"),
# then re-runs apply so the daily deployer gets rights on that one service only.
# Enabling the Cloud Tasks API is a separate opt-in:
#   ENABLE_CLOUD_TASKS_API=1 bash infrastructure/gcp/bootstrap.sh --component worker --env staging apply
set -euo pipefail

usage() {
  echo "usage: $0 --component core|worker|scheduler --env staging|production [plan|apply]"
  echo "       $0 --component scheduler --env staging|production --activate [plan|apply]   (resume jobs only)"
  echo "  plan is the default and changes nothing. The old '$0 [plan|apply]' form is not accepted"
  echo "  any more: run the script once per component and environment."
}
COMPONENT=""; ENVN=""; MODE=plan; ACTIVATE=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --component) [[ $# -ge 2 ]] || { usage; exit 2; }; COMPONENT="$2"; shift 2 ;;
    --env) [[ $# -ge 2 ]] || { usage; exit 2; }; ENVN="$2"; shift 2 ;;
    plan|--plan) MODE=plan; shift ;;
    apply|--apply) MODE=apply; shift ;;
    --activate) ACTIVATE=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) usage; exit 2 ;;
  esac
done
[[ "$COMPONENT" == core || "$COMPONENT" == worker || "$COMPONENT" == scheduler ]] || { usage; exit 2; }
[[ "$ENVN" == staging || "$ENVN" == production ]] || { usage; exit 2; }
[[ "$ACTIVATE" == 0 || "$COMPONENT" == scheduler ]] || { usage; exit 2; }
# Resuming jobs starts real traffic: apply needs an explicit per-environment confirmation, checked before any gcloud call.
if [[ "$ACTIVATE" == 1 && "$MODE" == apply && "${ACTIVATE_CONFIRM:-}" != "$ENVN" ]]; then
  echo "refusing: --activate apply needs ACTIVATE_CONFIRM=$ENVN (founder approval, scheduler-runbook.md)" >&2; exit 2
fi

HERE="$(cd "$(dirname "$0")" && pwd)"
HELPER="python3 $HERE/core_api_runtime.py"
WIF="python3 $HERE/wif_policy.py"
manifest() { python3 -c "import json,sys;d=json.load(open('$HERE/core-api-runtime.json'))
for k in sys.argv[1:]: d=d[k]
print(d)" "$@"; }
PROJECT="$(manifest project)"
REGION="$(manifest region)"
AR_REPO="$(manifest artifact_repository)"
SEEDER="$(manifest service_accounts seeder)"
GH_SYNC="$(manifest service_accounts github_sync)"
POOL=github-pool
PROVIDER=nasven-system
C_SERVICE="$(manifest environments "$ENVN" service)"
C_RUN="$(manifest environments "$ENVN" runtime_sa)"
C_DEP="$(manifest environments "$ENVN" deployer_sa)"

# Plan prints every command; apply prints and runs it.
run() { echo "+ $*"; if [[ "$MODE" == apply ]]; then "$@" >/dev/null; fi; }
exists() { "$@" >/dev/null 2>&1; }

# No `gcloud config set`: the project is passed through the environment, nothing is stored.
export CLOUDSDK_CORE_PROJECT="$PROJECT"
NUMBER="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
echo "project=$PROJECT region=$REGION component=$COMPONENT env=$ENVN mode=$MODE"
sa() { echo "$1@$PROJECT.iam.gserviceaccount.com"; }
prefix() { echo "projects/$NUMBER/secrets/nasven-system-$1-"; }
POOL_ID="projects/$NUMBER/locations/global/workloadIdentityPools/$POOL"
wif_member() { echo "principalSet://iam.googleapis.com/$POOL_ID/attribute.deploy_scope/$($WIF scope --sa "$1")"; }

# Read-only drift reports. They print and never remove anything: removal is a
# separate founder-approved step (iam-before-after.md).
audit_wif() {
  local want m
  want="$(wif_member "$1")"
  while IFS= read -r m; do
    [[ -z "$m" || "$m" == "$want" ]] && continue
    echo "STALE: $1 has another workloadIdentityUser member: ${m##*/workloadIdentityPools/} (see iam-before-after.md)"
  done < <(gcloud iam service-accounts get-iam-policy "$(sa "$1")" --flatten='bindings[].members' \
    --filter='bindings.role=roles/iam.workloadIdentityUser' --format='value(bindings.members)' 2>/dev/null || true)
}
audit_project_roles() {
  local role hit
  for role in roles/run.admin roles/run.invoker roles/run.developer roles/iam.serviceAccountTokenCreator \
              roles/owner roles/editor; do
    hit="$(gcloud projects get-iam-policy "$PROJECT" --flatten='bindings[].members' \
      --filter="bindings.role=$role AND bindings.members=serviceAccount:$(sa "$1")" \
      --format='value(bindings.role)' 2>/dev/null || true)"
    [[ -z "$hit" ]] || echo "STALE: $1 holds project-wide $role (see iam-before-after.md)"
  done
}
bind_wif() { run gcloud iam service-accounts add-iam-policy-binding "$(sa "$1")" \
  --role=roles/iam.workloadIdentityUser --member="$(wif_member "$1")" --condition=None; }
proj_role() { run gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$(sa "$1")" \
  --role="$2" --condition="${3:-None}"; }
cond() { echo "expression=resource.name.startsWith('$(prefix "$1")'),title=nasven-system-$1-only"; }
make_secret() {
  exists gcloud secrets describe "$1" ||
    run gcloud secrets create "$1" --replication-policy=user-managed --locations="$REGION" \
      --labels=system=nasven-system
}
ensure_sa() {
  exists gcloud iam service-accounts describe "$(sa "$1")" ||
    run gcloud iam service-accounts create "$1" --display-name="$1"
}

# Shared project setup: core and worker only. The scheduler component never reaches the WIF pool.
if [[ "$COMPONENT" != scheduler ]]; then
echo "== 1. APIs"
run gcloud services enable run.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com iam.googleapis.com iamcredentials.googleapis.com \
  sts.googleapis.com cloudresourcemanager.googleapis.com cloudscheduler.googleapis.com \
  logging.googleapis.com

echo "== 2. Artifact Registry"
exists gcloud artifacts repositories describe "$AR_REPO" --location="$REGION" ||
  run gcloud artifacts repositories create "$AR_REPO" --repository-format=docker \
    --location="$REGION" --description="NASVEN System images"

echo "== 3. Workload Identity Federation provider (GitHub OIDC, this repository, these workflows only)"
# Immutable repository_id and repository_owner_id, ref main, workflow_dispatch,
# exact workflow_ref, a protected environment and a workflow+environment scope.
# Each service account is bound to exactly one scope, never to the environment alone.
exists gcloud iam workload-identity-pools describe "$POOL" --location=global ||
  run gcloud iam workload-identity-pools create "$POOL" --location=global --display-name="GitHub"
CONDITION="$($WIF condition)"
MAP="$($WIF mapping)"
if exists gcloud iam workload-identity-pools providers describe "$PROVIDER" --location=global --workload-identity-pool="$POOL"; then
  run gcloud iam workload-identity-pools providers update-oidc "$PROVIDER" --location=global \
    --workload-identity-pool="$POOL" --attribute-mapping="$MAP" --attribute-condition="$CONDITION"
else
  run gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" --location=global \
    --workload-identity-pool="$POOL" --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="$MAP" --attribute-condition="$CONDITION"
fi
fi

if [[ "$COMPONENT" == core ]]; then
  echo "== 4. Core accounts and WIF binding ($ENVN)"
  wif_names=("$C_DEP")
  [[ "$ENVN" == production ]] && wif_names+=("$SEEDER" "$GH_SYNC")
  for name in "$C_RUN" "${wif_names[@]}"; do ensure_sa "$name"; done
  for name in "${wif_names[@]}"; do bind_wif "$name"; audit_wif "$name"; audit_project_roles "$name"; done
  audit_project_roles "$C_RUN"

  echo "== 5. Core roles (least privilege)"
  # The deployer acts only as its own runtime account, so a staging token cannot
  # start a revision that reads production secrets. secretmanager.viewer is
  # metadata only (no payloads), limited to its environment prefix.
  proj_role "$C_DEP" roles/secretmanager.viewer "$(cond "$ENVN")"
  run gcloud artifacts repositories add-iam-policy-binding "$AR_REPO" --location="$REGION" \
    --member="serviceAccount:$(sa "$C_DEP")" --role=roles/artifactregistry.writer
  run gcloud iam service-accounts add-iam-policy-binding "$(sa "$C_RUN")" \
    --member="serviceAccount:$(sa "$C_DEP")" --role=roles/iam.serviceAccountUser
  proj_role "$C_RUN" roles/secretmanager.secretAccessor "$(cond "$ENVN")"
  if exists gcloud run services describe "$C_SERVICE" --region="$REGION"; then
    # On this one service only. Covers deploy, traffic rollback, the
    # allow/no-allow-unauthenticated flag of gcloud run deploy and the smoke test.
    run gcloud run services add-iam-policy-binding "$C_SERVICE" --region="$REGION" \
      --member="serviceAccount:$(sa "$C_DEP")" --role=roles/run.admin
  else
    echo "note: $C_SERVICE does not exist yet. Create it once (heavy-worker-runbook.md, 'Create the service once'), then re-run apply to grant the deployer its service-level role."
  fi
  if [[ "$ENVN" == production ]]; then
    proj_role "$SEEDER" roles/secretmanager.secretVersionAdder "$(cond production)"
    proj_role "$SEEDER" roles/secretmanager.viewer "$(cond production)"
    proj_role "$GH_SYNC" roles/secretmanager.secretAccessor "$(cond production)"
  fi

  echo "== 6. Empty secret containers (values are added separately)"
  for sid in $($HELPER resource-ids --env "$ENVN"); do make_secret "$sid"; done
  run gcloud secrets add-iam-policy-binding "nasven-system-$ENVN-core-api-vars" \
    --member="serviceAccount:$(sa "$C_DEP")" --role=roles/secretmanager.secretAccessor
  if [[ "$ENVN" == production ]]; then
    make_secret nasven-system-github-sync-token
    run gcloud secrets add-iam-policy-binding nasven-system-github-sync-token \
      --member="serviceAccount:$(sa "$GH_SYNC")" --role=roles/secretmanager.secretAccessor
  fi
fi

if [[ "$COMPONENT" == worker ]]; then
  echo "== 4. Heavy worker: accounts, Cloud Tasks queue, IAM ($ENVN; private service, no public invoker)"
  HW_CFG() { python3 -c "import json;d=json.load(open('$HERE/core-api-runtime.json'))['heavy_worker']['environments']['$1']
print(d['$2'])"; }
  QUEUE_LIMIT() { manifest heavy_worker queue_limits "$1"; }
  # Off by default. The API is not enabled unless the operator asks for it.
  if [[ "${ENABLE_CLOUD_TASKS_API:-0}" == 1 ]]; then
    run gcloud services enable cloudtasks.googleapis.com
  else
    echo "skip: Cloud Tasks API enabling (set ENABLE_CLOUD_TASKS_API=1 to enable)"
  fi
  # Worker deployer: a custom role with only what `gcloud run deploy` on an
  # EXISTING service and traffic moves need. roles/run.admin and run.developer
  # also hold run.routes.invoke, and run.admin holds run.services.setIamPolicy
  # and delete, so neither is used. No run.services.create: the founder creates
  # the service once. The role is bound on the one worker service, not the project.
  WORKER_ROLE=nasvenHeavyWorkerDeployer
  WORKER_ROLE_PERMS=run.services.get,run.services.update,run.services.getIamPolicy,run.revisions.get,run.revisions.list,run.configurations.get,run.configurations.list,run.routes.get,run.routes.list,run.operations.get,run.operations.list
  if exists gcloud iam roles describe "$WORKER_ROLE" --project="$PROJECT"; then
    run gcloud iam roles update "$WORKER_ROLE" --project="$PROJECT" --permissions="$WORKER_ROLE_PERMS"
  else
    run gcloud iam roles create "$WORKER_ROLE" --project="$PROJECT" --title="NASVEN heavy worker deployer" \
      --description="Update one existing Cloud Run service. No create, invoke, IAM policy change or delete." \
      --permissions="$WORKER_ROLE_PERMS"
  fi
  w_run="$(HW_CFG "$ENVN" runtime_sa)"; w_dep="$(HW_CFG "$ENVN" deployer_sa)"
  w_svc="$(HW_CFG "$ENVN" service)"; w_queue="$(HW_CFG "$ENVN" queue)"
  core_run="$(HW_CFG "$ENVN" core_runtime_sa)"
  for name in "$w_run" "$w_dep"; do ensure_sa "$name"; done
  bind_wif "$w_dep"; audit_wif "$w_dep"; audit_project_roles "$w_dep"; audit_project_roles "$w_run"
  run gcloud artifacts repositories add-iam-policy-binding "$AR_REPO" --location="$REGION" \
    --member="serviceAccount:$(sa "$w_dep")" --role=roles/artifactregistry.writer
  run gcloud iam service-accounts add-iam-policy-binding "$(sa "$w_run")" \
    --member="serviceAccount:$(sa "$w_dep")" --role=roles/iam.serviceAccountUser
  # Worker secrets: its own JSON vars container plus the Core ids it needs, per secret.
  w_vars="$($HELPER worker-settings --env "$ENVN" | sed -n 's/^VARS_RESOURCE=//p')"
  make_secret "$w_vars"
  run gcloud secrets add-iam-policy-binding "$w_vars" \
    --member="serviceAccount:$(sa "$w_dep")" --role=roles/secretmanager.secretAccessor
  run gcloud secrets add-iam-policy-binding "$w_vars" \
    --member="serviceAccount:$(sa "$w_run")" --role=roles/secretmanager.secretAccessor
  for wsecret in $(python3 -c "import json;print(' '.join(json.load(open('$HERE/core-api-runtime.json'))['heavy_worker']['protected_env']))"); do
    sid="nasven-system-$ENVN-$(echo "${wsecret,,}" | tr _ -)"
    run gcloud secrets add-iam-policy-binding "$sid" \
      --member="serviceAccount:$(sa "$w_run")" --role=roles/secretmanager.secretAccessor
    run gcloud secrets add-iam-policy-binding "$sid" \
      --member="serviceAccount:$(sa "$w_dep")" --role=roles/secretmanager.viewer
  done
  # Cloud Tasks queue (describe before create; update keeps limits converged).
  # Before the API is on, the describe fails and the create is only printed.
  limits=(--max-attempts="$(QUEUE_LIMIT max_attempts)" --min-backoff="$(QUEUE_LIMIT min_backoff_seconds)s" \
    --max-backoff="$(QUEUE_LIMIT max_backoff_seconds)s" \
    --max-concurrent-dispatches="$(QUEUE_LIMIT max_concurrent_dispatches)" \
    --max-dispatches-per-second="$(QUEUE_LIMIT max_dispatches_per_second)")
  if exists gcloud tasks queues describe "$w_queue" --location="$REGION"; then
    run gcloud tasks queues update "$w_queue" --location="$REGION" "${limits[@]}"
  else
    run gcloud tasks queues create "$w_queue" --location="$REGION" "${limits[@]}"
  fi
  # Core runtime account: enqueue on this queue only, mint OIDC as itself.
  run gcloud tasks queues add-iam-policy-binding "$w_queue" --location="$REGION" \
    --member="serviceAccount:$(sa "$core_run")" --role=roles/cloudtasks.enqueuer
  run gcloud iam service-accounts add-iam-policy-binding "$(sa "$core_run")" \
    --member="serviceAccount:$(sa "$core_run")" --role=roles/iam.serviceAccountUser
  # Service-level rights on the worker service (it exists only after it is created once).
  if exists gcloud run services describe "$w_svc" --region="$REGION"; then
    run gcloud run services add-iam-policy-binding "$w_svc" --region="$REGION" \
      --member="serviceAccount:$(sa "$w_dep")" --role="projects/$PROJECT/roles/$WORKER_ROLE"
    run gcloud run services add-iam-policy-binding "$w_svc" --region="$REGION" \
      --member="serviceAccount:$(sa "$core_run")" --role=roles/run.invoker
    run gcloud run services add-iam-policy-binding "$w_svc" --region="$REGION" \
      --member="serviceAccount:$(sa "$w_dep")" --role=roles/run.invoker
  else
    echo "note: $w_svc does not exist yet. Create it once (heavy-worker-runbook.md), then re-run apply for the deployer role and the invoker grants."
  fi
  # Claim and callback to Core: the worker runtime account may invoke the Core
  # service of this environment and no other service. Core checks the ID token
  # audience (JOB_CALLBACK_AUDIENCE, the Core URL) and email (JOB_CALLBACK_WORKER_SA,
  # rendered from this registry by core_api_runtime.py).
  if exists gcloud run services describe "$C_SERVICE" --region="$REGION"; then
    run gcloud run services add-iam-policy-binding "$C_SERVICE" --region="$REGION" \
      --member="serviceAccount:$(sa "$w_run")" --role=roles/run.invoker
  else
    echo "note: $C_SERVICE does not exist yet; re-run apply to grant run.invoker on it to $w_run"
  fi
fi

# Cloud Scheduler. Reads first (API, Core service, audience), writes only after every read passed.
# It shares no code path with core or worker: no WIF, no other account, no other service, no secret, no API.
scheduler_main() {
  echo "== 8. Cloud Scheduler ($ENVN): scheduler account, run.invoker on this Core service only, PAUSED OIDC jobs"
  # Like run, but the command output (the policy dump) is hidden while the plan line stays visible.
  runq() { echo "+ $*"; if [[ "$MODE" == apply ]]; then "$@" >/dev/null; fi; }
  die() { echo "ERROR: $*" >&2; exit 1; }
  job_state() { gcloud scheduler jobs describe "$1" --location="$2" --format='value(state)'; }
  # Unique id of the scheduler account: the `sub` of its tokens. Read only; empty until the account exists.
  emit_sub() {
    local sub
    if sub="$(gcloud iam service-accounts describe "$s_sa" --format='value(uniqueId)' 2>/dev/null)" && [[ "$sub" =~ ^[0-9]{10,30}$ ]]; then
      echo "SCHEDULER_INVOKER_SUB=$sub   (optional Core variable: also binds the token sub, so a recreated account with this email is refused)"
    else
      echo "SCHEDULER_INVOKER_SUB: account not readable yet. After apply: gcloud iam service-accounts describe $s_sa --format='value(uniqueId)'"
    fi
  }
  SCH() { $HELPER scheduler-settings --env "$1" | sed -n "s/^$2=//p"; }
  local never="0 0 29 2 *"   # a schedule that cannot fire in practice, only used between create and pause
  if [[ "$(SCH "$ENVN" DEFAULT_ENABLED)" != true && "${ENABLE_STAGING_SCHEDULER:-0}" != 1 ]]; then
    echo "skip: $ENVN scheduler jobs (set ENABLE_STAGING_SCHEDULER=1; exceeds the 3 free jobs)"
    return 0
  fi
  local s_sa s_core s_loc s_tz
  s_sa="$(SCH "$ENVN" SCHEDULER_SA)"; s_core="$(SCH "$ENVN" CORE_SERVICE)"
  s_loc="$(SCH "$ENVN" LOCATION)"; s_tz="$(SCH "$ENVN" TIME_ZONE)"
  [[ -n "$s_sa" && -n "$s_core" && -n "$s_loc" && -n "$s_tz" ]] || die "scheduler settings for $ENVN are incomplete in the registry"

  echo "-- preflight (read-only)"
  local api_on core_err core_url core_vars
  api_on="$(gcloud services list --enabled --filter='config.name=cloudscheduler.googleapis.com' \
    --format='value(config.name)')" || die "cannot read the enabled APIs"
  [[ "$api_on" == cloudscheduler.googleapis.com ]] ||
    die "Cloud Scheduler API is not enabled. Nothing was changed. This component never enables an API: enable it as a separate approved step."
  core_err="$(mktemp)"
  if core_url="$(gcloud run services describe "$s_core" --region="$REGION" --format='value(status.url)' 2>"$core_err")"; then
    rm -f "$core_err"
  elif grep -qiE 'NOT_FOUND|Cannot find service|could not be found' "$core_err"; then
    rm -f "$core_err"; die "Core service $s_core does not exist yet. Nothing was changed. Deploy Core first."
  else
    sed 's/^/  /' "$core_err" >&2; rm -f "$core_err"
    die "cannot read Cloud Run service $s_core (not a 'not deployed' case)"
  fi
  # The audience is exactly this URL; an empty or malformed one stops here.
  core_vars="$($HELPER scheduler-audience --env "$ENVN" --url "$core_url")" || die "Core URL '$core_url' is not a valid OIDC audience"
  echo "audience and identity (Core variables, non-secret): $(echo "$core_vars" | tr -d '\n ')"
  emit_sub

  local jobs=() line
  while IFS= read -r line; do jobs+=("$line"); done < <($HELPER scheduler-settings --env "$ENVN" | sed -n 's/^JOB=//p')
  [[ ${#jobs[@]} -gt 0 ]] || die "registry lists no scheduler jobs"

  if [[ "$ACTIVATE" == 1 ]]; then
    # Separate approved step: resume only. No account, binding, create or update.
    echo "-- activate (resume only)"
    local name state core_doc
    # Core must already run with oidc and this audience and account; otherwise every tick is a 503.
    core_doc="$(gcloud run services describe "$s_core" --region="$REGION" --format=json)" || die "cannot read Cloud Run service $s_core. Nothing was resumed."
    printf '%s' "$core_doc" | $HELPER scheduler-core-check --env "$ENVN" --url "$core_url" >/dev/null ||
      die "Core service $s_core is not configured for scheduler OIDC (see above). Set the Core variables, redeploy, then retry. Nothing was resumed."
    # Preflight every job before the first resume: it exists, is PAUSED or ENABLED, and its target
    # (URI, method, OIDC account, audience, schedule, attempt deadline, retry policy) equals the registry. One mismatch resumes nothing.
    local job_doc
    local -a states=()
    for line in "${jobs[@]}"; do
      name="${line%%|*}"
      job_doc="$(gcloud scheduler jobs describe "$name" --location="$s_loc" --format=json 2>/dev/null)" ||
        die "job $name does not exist or cannot be read; run the normal apply first. Nothing was resumed."
      printf '%s' "$job_doc" | $HELPER scheduler-job-check --env "$ENVN" --url "$core_url" --name "$name" >/dev/null ||
        die "job $name does not match the registry (see above). Fix it with the normal apply, then retry. Nothing was resumed."
      state="$(job_state "$name" "$s_loc")" || die "cannot read the state of $name. Nothing was resumed."
      case "$state" in PAUSED|ENABLED) ;; *) die "$name is in state '$state'; not resuming. Nothing was resumed." ;; esac
      states+=("$state")
    done
    # Resume. A failure part way pauses every job this run resumed (and the failing one) and stops.
    local -a resumed=()
    local i=0 p
    rollback() {
      echo "ERROR: $1. Pausing the jobs this run resumed so the set is not left half active." >&2
      for p in "$2" ${resumed[@]+"${resumed[@]}"}; do
        gcloud scheduler jobs pause "$p" --location="$s_loc" >/dev/null ||
          echo "ERROR: could not pause $p. Run now: gcloud scheduler jobs pause $p --location=$s_loc" >&2
      done
      exit 1
    }
    for line in "${jobs[@]}"; do
      name="${line%%|*}"
      if [[ "${states[$i]}" == PAUSED ]]; then
        run gcloud scheduler jobs resume "$name" --location="$s_loc" || rollback "resume of $name failed" "$name"
        [[ "$MODE" != apply || "$(job_state "$name" "$s_loc")" == ENABLED ]] || rollback "$name is not ENABLED after resume" "$name"
        resumed+=("$name")
      else
        echo "$name is already ENABLED"
      fi
      i=$((i + 1))
    done
    return 0
  fi

  echo "-- account and invoker grant"
  # No keys and no project roles: the only grant is run.invoker on this Core service.
  local n
  if ! exists gcloud iam service-accounts describe "$s_sa"; then
    run gcloud iam service-accounts create "${s_sa%%@*}" --display-name="${s_sa%%@*}"
    if [[ "$MODE" == apply ]]; then   # a new account needs a moment before IAM can name it
      for n in 1 2 3 4 5 6 7 8 9 10 11 12; do
        exists gcloud iam service-accounts describe "$s_sa" && break
        [[ $n -lt 12 ]] || die "account $s_sa is not visible after creation; re-run apply"
        sleep "${SCHEDULER_RETRY_SLEEP:-5}"
      done
    fi
  fi
  for n in 1 2 3 4 5 6; do
    runq gcloud run services add-iam-policy-binding "$s_core" --region="$REGION" \
      --member="serviceAccount:$s_sa" --role=roles/run.invoker && break
    [[ $n -lt 6 ]] || die "could not grant run.invoker on $s_core to $s_sa; re-run apply (IAM can lag after account creation)"
    sleep "${SCHEDULER_RETRY_SLEEP:-5}"
  done

  echo "-- jobs (created PAUSED, update keeps the current state)"
  local j_name j_cron j_path j_deadline j_retry j_min j_max j_rdur j_dbl before common want
  local -A expect=()
  for line in "${jobs[@]}"; do
    IFS='|' read -r j_name j_cron j_path j_deadline j_retry j_min j_max j_rdur j_dbl <<<"$line"
    common=(--location="$s_loc" --time-zone="$s_tz" --uri="${core_url}${j_path}" \
      --http-method=POST --oidc-service-account-email="$s_sa" --oidc-token-audience="$core_url" \
      --attempt-deadline="${j_deadline}s" --max-retry-attempts="$j_retry" \
      --min-backoff="${j_min}s" --max-backoff="${j_max}s" \
      --max-retry-duration="${j_rdur}s" --max-doublings="$j_dbl")
    if exists gcloud scheduler jobs describe "$j_name" --location="$s_loc"; then
      # Update converges settings. It must keep the current paused or enabled state; verify that.
      before="$(job_state "$j_name" "$s_loc")"
      case "$before" in PAUSED|ENABLED) ;; *) die "$j_name is in state '$before'; not updating" ;; esac
      run gcloud scheduler jobs update http "$j_name" "${common[@]}" --schedule="$j_cron"
      [[ "$MODE" != apply || "$(job_state "$j_name" "$s_loc")" == "$before" ]] ||
        die "$j_name changed state from $before during update; check it in the console"
      expect[$j_name]="$before"
    else
      # gcloud has no create-paused flag. Create with a schedule that cannot fire, pause, verify,
      # and only then set the real schedule. If the pause fails the job is live but cannot fire: stop loudly.
      run gcloud scheduler jobs create http "$j_name" "${common[@]}" --schedule="$never"
      run gcloud scheduler jobs pause "$j_name" --location="$s_loc" || {
        echo "ERROR: $j_name was created but could not be paused. It is ENABLED with a schedule that cannot fire: run" >&2
        echo "  gcloud scheduler jobs pause $j_name --location=$s_loc   (or delete it) before anything else." >&2
        exit 1
      }
      [[ "$MODE" != apply || "$(job_state "$j_name" "$s_loc")" == PAUSED ]] ||
        die "$j_name is not PAUSED after create; pause or delete it now"
      run gcloud scheduler jobs update http "$j_name" "${common[@]}" --schedule="$j_cron"
      [[ "$MODE" != apply || "$(job_state "$j_name" "$s_loc")" == PAUSED ]] ||
        die "$j_name is not PAUSED after the schedule update; pause or delete it now"
      expect[$j_name]=PAUSED
    fi
  done
  if [[ "$MODE" == apply ]]; then
    for j_name in "${!expect[@]}"; do
      want="${expect[$j_name]}"
      [[ "$(job_state "$j_name" "$s_loc")" == "$want" ]] || die "$j_name is not $want at the end; not ready"
    done
    echo "ready: $ENVN scheduler jobs exist, new jobs are PAUSED, existing jobs kept their state. Resuming is a separate approved step (--activate)."
  fi
}

if [[ "$COMPONENT" == scheduler ]]; then scheduler_main; fi

if [[ "$COMPONENT" != scheduler ]]; then
echo
echo "== GitHub repository variables to set (Settings > Secrets and variables > Actions > Variables):"
echo "GCP_PROJECT_ID=$PROJECT"
echo "GCP_WIF_PROVIDER=$POOL_ID/providers/$PROVIDER"
fi
if [[ "$MODE" == plan ]]; then echo "(plan only: re-run with 'apply' to make these changes)"; fi

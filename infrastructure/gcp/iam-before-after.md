# IAM and WIF: before, after, rollback (for separate founder approval)

Status: **proposal, nothing applied.** This PR changes code and scripts only. No live IAM, WIF provider, service or secret was changed while writing it. Every step marked **[FOUNDER APPROVAL]** needs its own explicit yes.

Sources: read-only audit of 2027-01-02 (sections B, C, D; findings F-02, F-03, F-04, F-08) and the #977 security review. The live state below was not re-read for this document. Step 0 re-reads it before anything changes. Names are short service account names; `<PN>` is the project number; `<project>` is `nasven`. Full emails and the project number are left out on purpose.

Code that produces the target: `infrastructure/gcp/wif_policy.py` (provider condition, mapping, one scope per account), `infrastructure/gcp/bootstrap.sh` (interface below), `infrastructure/gcp/core_api_runtime.py` (Core callback variables). Offline proofs: `backend/tests/test-gcp-wif-condition.py`, `backend/tests/test-gcp-bootstrap-ledger.py`, `backend/tests/test-gcp-core-api-runtime.py`.

## Interface (shared with #978)

```
bash infrastructure/gcp/bootstrap.sh --component core|worker|scheduler --env staging|production [plan|apply]
```

- `plan` is the default. It runs only `describe`, `list` and `get-iam-policy`, prints every command it would run, and prints `STALE:` lines for old bindings and project-wide roles. It never removes anything.
- `apply` must be typed. It only adds bindings (idempotent). Removals are the separate steps below.
- The old form (`bootstrap.sh`, `bootstrap.sh apply`) exits 2 with the usage text before any gcloud call.
- `scheduler` (#978) is scoped on its own: its account, `run.invoker` on that environment's Core service, and two PAUSED jobs. It never touches the WIF pool, other accounts or services, or secrets. See `scheduler-runbook.md` section 9 for its before/after.
- Initial bootstrap and daily deploy are separate. The script never creates a Cloud Run service. The founder creates a service once (`heavy-worker-runbook.md`, "Create the service once"). The daily deployers only get rights on that existing service.

## Before (live, from the audit)

WIF provider `github-pool/nasven-system`:

- Condition: `repository_id`, `repository_owner_id`, `ref == refs/heads/main`, `event_name == workflow_dispatch`, `workflow_ref in [gcp-secrets.yml@main, deploy-core-cloud-run.yml@main]`. No environment clause.
- Mapping: `google.subject = assertion.sub`, `attribute.repository`, `attribute.repository_id`, `attribute.environment`, `attribute.ref`.

`roles/iam.workloadIdentityUser` members on `nasven-core-prod-deploy`, `nasven-core-staging-deploy`, `nasven-secrets-seeder` and `nasven-github-sync` (5 each, F-08):

| Member | Effective | Problem |
|---|---|---|
| `principal://.../subject/repo:<owner>@<owner-id>/nasven-system@<repo-id>:environment:<env>` | yes | Environment only. Any allowed workflow in that environment can pick any account bound to it |
| `principalSet://.../attribute.repository/<owner>/nasven-system` | **yes** | F-02: whole repository, no environment gate. All four accounts reachable from any allowed workflow |
| old mutable `principal://.../subject/repo:<owner>/nasven-system:environment:<env>` | no | never matches since immutable subjects are on |
| `principalSet://.../attribute.repository/.../attribute.environment/<env>` | no | malformed value, never matches |
| `principalSet://.../attribute.repository_id/<repo-id>/attribute.environment/<env>` | no | malformed value, never matches |

Other relevant bindings:

| Principal | Role | Resource | Problem |
|---|---|---|---|
| `nasven-core-prod-deploy`, `nasven-core-staging-deploy` | `roles/run.admin`, `roles/run.invoker` | **project** | F-04: the staging deployer can delete, re-IAM or redeploy the production Core service |
| `nasven-secrets-seeder`, `nasven-github-sync` | `workloadIdentityUser` | same `secrets-admin` subject | F-03: the seed job can become the sync account and the reverse |
| worker accounts (`nasven-worker-*`) | none | | not created yet; no queue; Cloud Tasks API off |

Outside this change (recorded, not touched): F-05 (project-wide Token Creator and a user-managed key on the Firebase Admin SDK account), F-06 (cross-project unconditioned `secretAccessor`), F-07 (Editor on the default compute account), F-09 (prefix-wide runtime secret access). Each needs its own decision (audit section D, batches 6 and 7).

On the #977 branch before this fix, `bootstrap.sh` also bound the worker deployer to the same `environment:<env>` subject as the Core deployer. Then any `environment: production` job could become either account, and the Core deployer's project-wide `run.admin` undid the worker's narrow role.

## After (target)

WIF provider (printed by `python3 infrastructure/gcp/wif_policy.py condition|mapping`):

- Mapping adds `attribute.deploy_scope = assertion.workflow_ref.split('/.github/workflows/')[1].split('@')[0] + ':' + assertion.environment`, for example `deploy-core-cloud-run.yml:production`. `google.subject` is unchanged, so existing `principal://` bindings keep working until they are removed.
- Condition: `repository_id == '<repo-id>' && repository_owner_id == '<owner-id>' && ref == 'refs/heads/main' && event_name == 'workflow_dispatch' && workflow_ref in [the three workflow files @refs/heads/main] && environment in ['production', 'secrets-admin', 'staging'] && attribute.deploy_scope in [the five scopes]`.

`roles/iam.workloadIdentityUser`, exactly one member per account, `principalSet://iam.googleapis.com/projects/<PN>/locations/global/workloadIdentityPools/github-pool/attribute.deploy_scope/<scope>`:

| Account | Scope |
|---|---|
| `nasven-core-staging-deploy` | `deploy-core-cloud-run.yml:staging` |
| `nasven-core-prod-deploy` | `deploy-core-cloud-run.yml:production` |
| `nasven-worker-staging-deploy` | `deploy-heavy-worker-cloud-run.yml:staging` |
| `nasven-worker-prod-deploy` | `deploy-heavy-worker-cloud-run.yml:production` |
| `nasven-secrets-seeder`, `nasven-github-sync` | `gcp-secrets.yml:secrets-admin` (residual risk, see below) |

Cloud Run and related roles (no project-wide Cloud Run role for any account):

| Principal | Role | Resource |
|---|---|---|
| `nasven-core-<env>-deploy` | `roles/run.admin` | its own Core service only (`nasven-core-api` or `nasven-core-api-staging`), once it exists |
| `nasven-core-<env>-deploy` | `roles/iam.serviceAccountUser` | `nasven-core-<env>-run` only (unchanged) |
| `nasven-core-<env>-deploy` | `roles/artifactregistry.writer` | repository `nasven` (unchanged) |
| `nasven-core-<env>-deploy` | `roles/secretmanager.viewer` (metadata) | project, condition: its environment prefix (unchanged) |
| `nasven-worker-<env>-deploy` | custom `nasvenHeavyWorkerDeployer` (service get/update/getIamPolicy, revisions, configurations, routes get/list, operations get/list; **no** create, delete, setIamPolicy, `run.routes.invoke`) | its worker service only |
| `nasven-worker-<env>-deploy` | `roles/run.invoker` | its worker service (smoke test) |
| `nasven-worker-<env>-deploy` | `roles/iam.serviceAccountUser` | `nasven-worker-<env>-run` only |
| `nasven-core-<env>-run` | `roles/run.invoker` | the worker service of the same env |
| `nasven-core-<env>-run` | `roles/cloudtasks.enqueuer` | queue `nasven-jobs[-staging]` |
| `nasven-core-<env>-run` | `roles/iam.serviceAccountUser` | itself (mint the task OIDC token) |
| `nasven-worker-<env>-run` | `roles/run.invoker` | the **Core service of the same env only** (claim and callback) |
| `nasven-worker-<env>-run` | `roles/secretmanager.secretAccessor` | its vars secret and the three Core secrets it needs, per secret |

Permissions behind the roles that matter: `roles/iam.workloadIdentityUser` grants `iam.serviceAccounts.getAccessToken`, `getOpenIdToken`, `signBlob`, `signJwt` on that one account. `roles/run.invoker` grants `run.routes.invoke` on that one service. `roles/run.admin` on a service covers deploy, traffic, the `--allow-unauthenticated` flag (production Core is public by design, F-13) and the smoke test on that service.

Core variables for the worker callback (FEAT-003): with `JOB_DISPATCH_MODE=cloud-tasks`, the Core render sets `JOB_CALLBACK_WORKER_SA` from the registry (`heavy_worker.environments.<env>.runtime_sa`) and refuses any other value. It also requires `JOB_CALLBACK_AUDIENCE` (the Core service URL, operator-set in `nasven-system-<env>-core-api-vars`).

Never granted: service account keys, Owner, Editor, project-wide `run.admin`, `run.developer` or `run.invoker`, project-wide Token Creator, `allUsers` on any worker service.

## Residual risks

- **Seeder and GitHub sync share a scope (F-03).** GitHub OIDC has no job claim, and both jobs run in `gcp-secrets.yml` with environment `secrets-admin`. Closing it needs a code change plus a GitHub change: two environments (for example `secrets-seed` and `secrets-sync`), two scopes, then the binding split. Tracked in `wif_policy.KNOWN_SHARED_SCOPES`; the offline test fails if any other pair shares a scope.
- **`main` is not protected (F-01).** The `workflow_ref @refs/heads/main` pin is only as strong as who can push to `main`. Batch 1 of the audit (ruleset, reviewers) should land first.
- **Core deployer keeps `run.admin` on its own service.** It can still change that service's IAM or delete it. This is narrower than today (project-wide). A custom role like the worker's is possible later, but production needs `setIamPolicy` for `--allow-unauthenticated`.
- **UNVERIFIED:** (1) that Cloud Run accepts the project custom role in a service IAM policy (staging first); (2) the exact Security Token Service error when the mapping cannot split a malformed `workflow_ref`. Either way the token is rejected, because the condition also requires an exact `workflow_ref`.
- The new provider condition requires an `environment` claim. Every WIF job today declares `environment:` (`deploy-core-cloud-run.yml`, `gcp-secrets.yml`, `deploy-heavy-worker-cloud-run.yml`). A future workflow without one is denied, which is intended.

## Change order (each step is separate; stop on any failure)

Shell helpers for the commands (no values are printed):

```bash
export CLOUDSDK_CORE_PROJECT=nasven
P=nasven; R=asia-south1
PN="$(gcloud projects describe "$P" --format='value(projectNumber)')"
sa() { echo "$1@$P.iam.gserviceaccount.com"; }
POOL="projects/$PN/locations/global/workloadIdentityPools/github-pool"
SNAP=./iam-snapshot-$(date -u +%Y%m%dT%H%M%SZ); mkdir -p "$SNAP"   # keep outside the repo
```

### Step 0. Snapshot (read-only, no approval needed)

```bash
gcloud projects get-iam-policy "$P" --format=json > "$SNAP/project.json"
gcloud iam workload-identity-pools providers describe nasven-system --location=global \
  --workload-identity-pool=github-pool --format=json > "$SNAP/provider.json"
for s in nasven-core-prod-deploy nasven-core-staging-deploy nasven-secrets-seeder nasven-github-sync \
         nasven-core-prod-run nasven-core-staging-run; do
  gcloud iam service-accounts get-iam-policy "$(sa "$s")" --format=json > "$SNAP/sa-$s.json"
done
gcloud run services get-iam-policy nasven-core-api --region="$R" --format=json > "$SNAP/run-nasven-core-api.json"
```

These files are the last-known-good baseline for rollback. They hold policy metadata, no secret values. Keep them out of the repository.

### Step 1. **[FOUNDER APPROVAL]** Provider mapping and condition

`bash infrastructure/gcp/bootstrap.sh --component core --env production apply` runs `update-oidc` with the new mapping and condition (first compare the plan output with `python3 infrastructure/gcp/wif_policy.py condition`). Effect today: stricter (environment and scope clauses added) plus the worker workflow allowed. The existing `principal://` environment binding still matches, so the Core and secrets workflows keep working.

- Risk: a mistake in the condition denies all three workflows. Nothing else is affected.
- Rollback: `gcloud iam workload-identity-pools providers update-oidc nasven-system --location=global --workload-identity-pool=github-pool --attribute-mapping="<mapping from $SNAP/provider.json>" --attribute-condition="<condition from $SNAP/provider.json>"`.

### Step 2. **[FOUNDER APPROVAL]** Add the per-scope bindings (additive)

Same `apply` runs (core production, core staging, worker staging, worker production) add one `attribute.deploy_scope` member per account. Nothing is removed yet.

- Risk: none to running workflows (additive).
- Rollback: `gcloud iam service-accounts set-iam-policy "$(sa <name>)" "$SNAP/sa-<name>.json"`.

### Step 3. **[FOUNDER APPROVAL]** Remove the old WIF members (F-02, F-08, environment subject)

For each of the four existing accounts, remove every `workloadIdentityUser` member except its `attribute.deploy_scope` member (the plan prints them as `STALE:`):

```bash
gcloud iam service-accounts remove-iam-policy-binding "$(sa nasven-core-prod-deploy)" \
  --role=roles/iam.workloadIdentityUser --member="<member printed by STALE>"
```

- Risk: if the scope mapping does not work as tested, the deploy and secrets workflows are denied. Verify with one approved `deploy-core` production run right after.
- Rollback: `gcloud iam service-accounts set-iam-policy "$(sa <name>)" "$SNAP/sa-<name>.json"`. This restores the snapshot exactly, with no new broad grant.

### Step 4. **[FOUNDER APPROVAL]** Core deployers: service-level instead of project-wide (F-04)

1. `bootstrap.sh --component core --env production apply` grants `roles/run.admin` on `nasven-core-api` to `nasven-core-prod-deploy` (additive).
2. One approved `deploy-core` production run must pass (deploy, smoke test).
3. Remove the project-wide grants:

```bash
for s in nasven-core-prod-deploy nasven-core-staging-deploy; do
  for role in roles/run.admin roles/run.invoker; do
    gcloud projects remove-iam-policy-binding "$P" --member="serviceAccount:$(sa "$s")" --role="$role" --condition=None
  done
done
```

- Risk: the production deploy fails if a service-level permission is missing. The staging deployer has no Cloud Run rights until the founder creates `nasven-core-api-staging` (no staging service exists today, F-21).
- Rollback: `gcloud projects set-iam-policy "$P" "$SNAP/project.json"`. If the etag changed since the snapshot, take a fresh snapshot and re-add only the removed bindings. Never add a wider role.

### Step 5. **[FOUNDER APPROVAL]** Worker (first time)

Follow `heavy-worker-runbook.md` section 3. The worker accounts and bindings are created directly in the target shape.

## Verification (all read-only)

Positive:

```bash
# Provider equals the code.
diff <(gcloud iam workload-identity-pools providers describe nasven-system --location=global \
  --workload-identity-pool=github-pool --format='value(attributeCondition)') \
  <(python3 infrastructure/gcp/wif_policy.py condition)
# One member per deploy account, the scope from the code.
for s in nasven-core-prod-deploy nasven-core-staging-deploy nasven-worker-prod-deploy nasven-worker-staging-deploy; do
  echo "$s want: $(python3 infrastructure/gcp/wif_policy.py scope --sa "$s")"
  gcloud iam service-accounts get-iam-policy "$(sa "$s")" --flatten='bindings[].members' \
    --filter='bindings.role=roles/iam.workloadIdentityUser' --format='value(bindings.members)' | sed 's|.*/attribute.deploy_scope/|  has: |'
done
# Service-level grants.
gcloud run services get-iam-policy nasven-core-api --region="$R" --format='table(bindings.role,bindings.members)'
gcloud run services get-iam-policy nasven-heavy-worker --region="$R" --format='table(bindings.role,bindings.members)'
# Plan prints no STALE lines.
bash infrastructure/gcp/bootstrap.sh --component core --env production | grep STALE || echo "no stale bindings"
```

Negative:

```bash
# No deploy account holds a project-wide Cloud Run, Token Creator, Owner or Editor role (expect empty).
gcloud projects get-iam-policy "$P" --flatten='bindings[].members' \
  --filter='bindings.role:(roles/run.admin roles/run.invoker roles/run.developer roles/iam.serviceAccountTokenCreator roles/owner roles/editor) AND bindings.members:(nasven-core- nasven-worker- nasven-secrets-seeder nasven-github-sync)' \
  --format='value(bindings.role,bindings.members)'
# No repository-wide or environment-only WIF member remains (expect empty).
for s in nasven-core-prod-deploy nasven-core-staging-deploy nasven-secrets-seeder nasven-github-sync; do
  gcloud iam service-accounts get-iam-policy "$(sa "$s")" --format=json | grep -E 'attribute\.repository/|:environment:' || true
done
# Policy Troubleshooter (reads policy, changes nothing). Expect CANNOT_ACCESS for each line.
ts() { gcloud policy-intelligence troubleshoot-policy iam "$1" --principal-email="$(sa "$2")" --permission="$3" \
  --format='value(overallAccessState)'; }
CORE="//run.googleapis.com/projects/$P/locations/$R/services/nasven-core-api"
WORKER="//run.googleapis.com/projects/$P/locations/$R/services/nasven-heavy-worker"
ts "$CORE"   nasven-core-staging-deploy run.services.update
ts "$CORE"   nasven-worker-prod-deploy  run.services.update
ts "$CORE"   nasven-worker-prod-deploy  run.routes.invoke
ts "$WORKER" nasven-core-prod-deploy    run.services.update
ts "$WORKER" nasven-worker-prod-deploy  run.services.delete
ts "$WORKER" nasven-worker-prod-deploy  run.services.setIamPolicy
ts "$WORKER" nasven-worker-prod-run     run.routes.invoke
# Expect CAN_ACCESS: the worker runtime account may call Core.
ts "$CORE"   nasven-worker-prod-run     run.routes.invoke
```

WIF claims cannot be tested against Google without a real token. The offline test `backend/tests/test-gcp-wif-condition.py` evaluates the exact condition and mapping strings against synthetic GitHub claims. It denies another repository or owner id, another branch or tag, `pull_request`, `push`, `schedule` and Dependabot `dynamic` events, unknown or foreign workflows, missing claims, and cross-workflow use within the same environment. The live positive check is one approved run of each workflow after step 3.

# Cloud Scheduler ticks for Core API: runbook

Status (2027-01-02): **Built, not Deployed.** Nothing in this file has been run against Google Cloud. Every command below is for a later session and each one marked **[FOUNDER APPROVAL]** must wait for an explicit yes from the founder.

API compatibility: internal. No public route or request changes. Both routes already existed and stay internal. Auth is now fail closed: `SCHEDULER_AUTH` must be `oidc` (Cloud Run and anywhere else) or an explicit `secret` (VPS only). An unset, empty or unrecognised value answers every call with a generic 503. Secret mode uses one secret per route (`SCHEDULER_TICK_SECRET` for the tick, `JOB_RECONCILE_SECRET` for reconcile). `INTERNAL_WORKER_SECRET` is never accepted on these routes, because the worker holds it. Response changes: a request with no `X-Internal-Secret` header gets 401 (it was 403), and a VPS that relied on the implicit secret default must now set `SCHEDULER_AUTH=secret` and `SCHEDULER_TICK_SECRET`. The VPS timer is in-process and is not affected. It is switched with `IN_PROCESS_SCHEDULER` (default `on`; section 5, Cutover).

Registry: `infrastructure/gcp/core-api-runtime.json` (`scheduler`). Infra: `infrastructure/gcp/bootstrap.sh --component scheduler` (section 8). Code: `backend/services/core-api/src/middlewares/scheduler-auth.middleware.ts`, `middlewares/scheduler-abuse-guard.ts`, `core/security/google-id-token.ts` (the one shared verifier, also used for the worker callback), `core/config/env.scheduler.ts`. Related: `heavy-worker-runbook.md`, `backend/docs/worker.md` (stale PENDING sweep), `infrastructure/CORE-REQUEST-BASED-STAGING.md`.

## 1. Purpose and shape

Core on Cloud Run scales to zero and starts no in-process timer when `PLATFORM=cloud-run`. Two Cloud Scheduler HTTP jobs replace the timer:

| Job | Schedule (UTC) | Route | Purpose |
|---|---|---|---|
| `nasven-outbox-tick` | `* * * * *` (every minute) | `POST /api/v1/system/internal/cron/outbox-tick` | Drain the event outbox |
| `nasven-job-reconcile` | `*/5 * * * *` (every 5 minutes) | `POST /api/v1/jobs/internal/reconcile` | Fail stale `PENDING` jobs (default and minimum age 60 minutes, `JOB_RECONCILE_MIN_MINUTES`) |

```
Cloud Scheduler job (asia-south1, POST)
   | Authorization: Bearer <Google ID token>, service account = nasven-scheduler-<env>, audience = Core service URL
   v
Core API (Cloud Run) verifies the token in the app, then runs the tick or the sweep
```

| Item | Staging (opt-in) | Production |
|---|---|---|
| Core service | `nasven-core-api-staging` | `nasven-core-api` |
| Scheduler account | `nasven-scheduler-staging` | `nasven-scheduler-prod` |
| Job names | `nasven-outbox-tick-staging`, `nasven-job-reconcile-staging` | `nasven-outbox-tick`, `nasven-job-reconcile` |
| Region | `asia-south1` | `asia-south1` |

Job settings: HTTP method POST, time zone `Etc/UTC`, attempt deadline 30 s, retries 0 for the tick (the next tick is one minute away) and 1 for the reconcile, backoff 5 s to 30 s. Jobs are created **PAUSED**. The Cloud Scheduler API must already be enabled (it was, on the last read-only check); the scheduler component enables nothing.

IAM: each scheduler account is keyless and holds only `roles/run.invoker` on its Core service. No project roles, no `serviceAccountUser`, no Secret Manager access, and it never sees `MIGRATION_ADMIN_SECRET` or `INTERNAL_WORKER_SECRET`.

## 2. Auth modes

| `SCHEDULER_AUTH` | Caller sends | Core checks |
|---|---|---|
| `secret` (explicit, VPS only, refused on Cloud Run: `K_SERVICE` set or `PLATFORM=cloud-run`) | `X-Internal-Secret` | Tick: `SCHEDULER_TICK_SECRET`. Reconcile: `JOB_RECONCILE_SECRET`. Constant time. An empty secret never matches and `INTERNAL_WORKER_SECRET` is never accepted. |
| `oidc` | `Authorization: Bearer <Google ID token>` | Google signature (JWKS, RS256 only), issuer, required `exp`, `aud` equals `SCHEDULER_OIDC_AUDIENCE`, `email` equals `SCHEDULER_INVOKER_SA` and is verified, `sub` equals `SCHEDULER_INVOKER_SUB` when set. Every secret header is ignored. |
| unset, empty or anything else | any | Denied: 503 on both routes, and one `scheduler.auth_denied` error at startup with the reason (`mode_not_set`, `mode_unrecognised`, `secret_mode_on_cloud_run`, `oidc_config_incomplete`). |

Core variables (registered, optional, non-secret, in `nasven-system-<env>-core-api-vars`):

```json
{
  "SCHEDULER_AUTH": "oidc",
  "SCHEDULER_OIDC_AUDIENCE": "<Core service URL, exactly as printed by gcloud run services describe>",
  "SCHEDULER_INVOKER_SA": "nasven-scheduler-prod@nasven.iam.gserviceaccount.com",
  "SCHEDULER_INVOKER_SUB": "<optional: unique id of that service account>"
}
```

`SCHEDULER_INVOKER_SUB` is optional in code but **set it for staging proof and production**: the token `sub` (the service account's numeric unique id, immutable) must then match, so a deleted and recreated account with the same email is refused and identity does not rest on the email alone. Read it with `gcloud iam service-accounts describe <email> --format='value(uniqueId)'`. Staging proof: set it in staging first, confirm `nasven_scheduler_auth_total{outcome="ok"}` grows on a resumed job, then change one digit in a test version and confirm `oidc_denied` grows and the tick stops, before copying the value to production. The registry lists it under the optional Core variables.

Empty or missing expected values deny every request with 503 (fail closed). `SCHEDULER_AUTH` must be set explicitly: `oidc` on Cloud Run with an exact `SCHEDULER_OIDC_AUDIENCE` and `SCHEDULER_INVOKER_SA`, otherwise Core logs a `scheduler.auth_denied` error at startup (reason only, no values) and keeps serving everything else. With `NODE_ENV=production` and explicit secret mode Core logs `scheduler.secret_mode_in_production`. The gauge `nasven_scheduler_auth_mode{mode}` (`oidc`, `secret` or `denied`, 1 for the active one) is on `/metrics`. Alert on `denied` after each deploy.

Responses: 401 missing or malformed credentials, 403 invalid caller (`oidc_denied`, `secret_denied`), 429 the per-instance budget for failed verifications is spent (`oidc_budget_spent`, section 8), 503 auth mode denied (`auth_mode_denied`) or Google JWKS unreachable or empty (`oidc_jwks_unavailable`, retryable, a Google or network problem and not a caller problem). Core fetches the JWKS at most once per minute, shares one fetch between concurrent requests and remembers a failed fetch for that minute. Tokens must carry `exp`. The metric `nasven_scheduler_auth_total{outcome}` counts results (`backend/docs/observability.md`).

## 3. Service-map rows (canonical map lives in PR #975; copy these rows there)

| Platform | Component | Owner | Status |
|---|---|---|---|
| Cloud Scheduler | job `nasven-outbox-tick` (1 minute) | Founder (Director) | Built, not Deployed |
| Cloud Scheduler | job `nasven-job-reconcile` (5 minutes) | Founder (Director) | Built, not Deployed |
| Cloud Run | scheduler service account `nasven-scheduler-prod` | Founder (Director) | Built, not Deployed |
| Cloud Scheduler | staging jobs and `nasven-scheduler-staging` (opt-in) | Founder (Director) | Built, not Deployed |

Set `Deployed` only after section 4 step 6 passes.

## 4. Deploy (Cloud Shell, project `nasven`)

Order matters. Run only what is approved. Core must already run on Cloud Run.

1. Review the plan per environment. Read-only, prints every command and changes nothing:

   ```bash
   bash infrastructure/gcp/bootstrap.sh --component scheduler --env production
   ENABLE_STAGING_SCHEDULER=1 bash infrastructure/gcp/bootstrap.sh --component scheduler --env staging
   ```

   The scheduler component has its own scope: it never reads or writes the WIF pool or provider, any other account or service, a secret, the worker or the core sections, and it enables no API. It first checks (read-only) that the Cloud Scheduler API is enabled and that this environment's Core service exists and has a valid `https://` origin. If either fails it exits 1 before any write, in plan and in apply. Staging and production are separate runs and never touch each other.

2. **[FOUNDER APPROVAL]** Create the account, the invoker grant and the paused jobs, one environment per run:

   ```bash
   bash infrastructure/gcp/bootstrap.sh --component scheduler --env production apply
   ```

   What happens per job: create with a schedule that cannot fire (`0 0 29 2 *`), pause, check the state is `PAUSED`, set the real schedule, check `PAUSED` again, and finally re-read every job. Any failed or unverified step exits 1 and never prints `ready:`. If the pause fails the script prints the pause command and stops before the real schedule is set. Re-running is safe: an existing job is updated in place and keeps its state (the script checks that), and an existing `ENABLED` job stays `ENABLED`. Only a job created by this script ends `PAUSED`. A new account may need a minute before IAM accepts it: the script waits for it and retries the grant (6 tries, 5 s apart) and then stops. Staging needs `ENABLE_STAGING_SCHEDULER=1` and adds two jobs, which exceeds the 3 free jobs (section 7).

   Why this order: `gcloud scheduler jobs create http` has no paused flag (checked read-only with `--help`, gcloud 596). Other options are worse: creating with the real schedule leaves a live window, and the REST `state` field is output only. The never-firing schedule means the job is harmless even in the seconds before the pause. UNVERIFIED: that Cloud Scheduler accepts `0 0 29 2 *` (valid five-field cron, next run Feb 29). If it rejects it, create fails, nothing exists, and the script exits 1.

3. Read the exact Core variables the script printed (`audience and identity`). The same text can be produced read-only:

   ```bash
   python3 infrastructure/gcp/core_api_runtime.py scheduler-audience --env production \
     --url "$(gcloud run services describe nasven-core-api --region asia-south1 --format='value(status.url)')"
   ```

   Empty or malformed URLs (no `https`, path, trailing slash, whitespace) fail. Output keys are `SCHEDULER_AUTH`, `SCHEDULER_OIDC_AUDIENCE`, `SCHEDULER_INVOKER_SA`, the exact names `env.scheduler.ts` reads and the registry lists as optional Core variables (`backend/tests/test-gcp-scheduler-bootstrap.py` checks all three agree). `SCHEDULER_INVOKER_SUB` is printed separately by the same run (read from the account's unique id once the account exists) and is set by hand (section 2). `SCHEDULER_TICK_SECRET` is deliberately not in the registry: it is only for the explicit `secret` mode on a VPS, which Core refuses on Cloud Run, so no Cloud Run secret or variable should carry it.

4. **[FOUNDER APPROVAL]** Point Core at OIDC. Add a new version of `nasven-system-<env>-core-api-vars` with the variables from step 3, keeping the existing required keys, then run **Deploy Core API to Cloud Run**. Do this while the jobs are still paused. Until this deploy `SCHEDULER_AUTH` is unset and Core answers every scheduler call with 503.

5. Check one call by hand before enabling (runs one sweep or tick):

   ```bash
   gcloud scheduler jobs run nasven-job-reconcile --location asia-south1   # [FOUNDER APPROVAL]: sends one real request
   ```

   Then read the health query in section 5. Expected: status 200, metric outcome `ok`.

6. **[FOUNDER APPROVAL]** Activate. This is the only way the script resumes a job, it does nothing else (no account, grant, create or update), it needs the environment named in `ACTIVATE_CONFIRM`, and it runs the same preflight:

   ```bash
   bash infrastructure/gcp/bootstrap.sh --component scheduler --env production --activate        # plan, prints the resume commands
   ACTIVATE_CONFIRM=production bash infrastructure/gcp/bootstrap.sh --component scheduler --env production --activate apply
   ```

   It also reads the Core service and refuses unless it runs with `SCHEDULER_AUTH=oidc` and the audience and account the jobs use (otherwise every tick would be a 503). Before the first resume it reads every job (read-only `describe`) and refuses, resuming nothing, if a job is missing, is not `PAUSED` or `ENABLED`, or its target URI, HTTP method, OIDC service account, audience or schedule differs from the registry (fix it with the normal apply). It checks each resumed job is `ENABLED`. If a resume fails part way, it pauses again every job this run resumed (and the failing one), prints the result and exits 1; a job that was already `ENABLED` is never paused. For a stepwise start use the manual commands in section 5 (tick first, reconcile after it is healthy). Staging first if it is created; production only after the founder approves.

## 5. Operations

### Health (read-only)

```bash
gcloud scheduler jobs describe nasven-outbox-tick --location asia-south1 --format='yaml(state,schedule,lastAttemptTime,status)'
gcloud scheduler jobs list --location asia-south1 --format='table(name.basename(),state,schedule,status.code)'
gcloud logging read 'resource.type="cloud_scheduler_job" AND resource.labels.job_id="nasven-outbox-tick"' --limit 10 --freshness 15m
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="nasven-core-api" AND httpRequest.requestUrl:"/internal/"' --limit 20 --freshness 15m
```

Healthy: state `ENABLED`, `lastAttemptTime` within the last minute (tick) or five minutes (reconcile), no `status.code` error. In Core metrics watch `nasven_scheduler_auth_total`: `ok` should grow, `oidc_denied` or `oidc_missing` growth means a wrong audience, wrong account or secret mode, and `oidc_jwks_unavailable` growth means Core cannot reach Google's key endpoint.

### Cutover: one writer (`IN_PROCESS_SCHEDULER`)

Exactly one side may run the outbox tick. Cloud Run never starts the in-process timer (`PLATFORM=cloud-run`, `K_SERVICE` or `CLOUD_RUN_JOB`; `IN_PROCESS_SCHEDULER=on` is ignored there with a warning). The VPS Core keeps it by default: an unset, empty or whitespace-only `IN_PROCESS_SCHEDULER` counts as absent and leaves the timer on (`default_on`, no warning). Any other value except `on` or `off` (case and surrounding spaces ignored) turns the timer off and logs `scheduler.in_process_unrecognised` (fail closed, never two writers). To stop the VPS timer, set exactly `off`.

**[FOUNDER APPROVAL]** Order at cutover, only after real traffic is on Cloud Run and the gates are green:

0. Before anything else confirm both jobs are `PAUSED` (`gcloud scheduler jobs list --location asia-south1 --format='table(name.basename(),state)'`). They are created paused. An `ENABLED` job would tick next to the VPS timer and duplicate work: pause it first.
1. VPS Core: add `IN_PROCESS_SCHEDULER=off` to the `.env` next to `docker-compose.yml` (the `api` service reads it through `env_file`), then recreate the container (`docker compose up -d api`; a plain `restart` does not re-read `.env`). Confirm the log line `in-process timer disabled`. From this moment nothing drains the outbox: a backlog that grows is expected (it only stays steady when it is already empty), not a failure. Keep this gap short, a few minutes, and do steps 2 and 3 straight away. If it runs longer than about 15 minutes, do the rollback below instead of waiting.
2. Run one tick by hand to start draining and check it: `gcloud scheduler jobs run nasven-outbox-tick --location asia-south1` (a paused job can be run), then read the health query in the next section. Expected: status 200, outcome `ok`. Confirm no event is processed twice.
3. Only then `gcloud scheduler jobs resume nasven-outbox-tick --location asia-south1`, then the reconcile job. Check the backlog falls.

Reverse (rollback): pause both jobs first (`gcloud scheduler jobs pause` on `nasven-outbox-tick` and `nasven-job-reconcile`), wait for any running tick to finish, then set `IN_PROCESS_SCHEDULER=on` (or remove the line) in the VPS `.env` and recreate the `api` container. Never resume the jobs while the VPS timer is on.

### Deploying a new Core revision

`deploy-core-cloud-run.yml` deploys without traffic, smoke-tests the tagged candidate and moves traffic only on `promote=10|100` (see `README.md`). Rollback is one command: `gcloud run services update-traffic nasven-core-api --region asia-south1 --to-revisions <previous>=100`.

### Rollback

1. Pause the job that misbehaves (kill switch below).
2. Stop ticks without weakening auth: pause the jobs. Secret mode is for a VPS only and is refused on Cloud Run, so do not roll back to it there. Run the sweep by hand from a VPS-style environment with the route's own secret if needed.
3. Restore a bad Core revision the usual way (`gcloud run services update-traffic`, see `heavy-worker-runbook.md`).

### Incident

1. Outbox not draining, or 401/403/503 from jobs: read the last attempt status, then the `nasven_scheduler_auth_total` outcomes. `oidc_jwks_unavailable` (503) means Core cannot fetch Google's keys: check Core egress and Google status, it clears within a minute of recovery and needs no config change. `oidc_denied` (403) with a correct account means `SCHEDULER_OIDC_AUDIENCE` differs from the job's `--oidc-token-audience` (both must equal the Core service URL, no path, no trailing slash).
2. Tick overlapping or piling up: Cloud Scheduler retries 0 times for the tick and does not queue, so pile-ups come from a slow Core. Check Core latency, pause the job, investigate.
3. Suspected stolen invoker rights: pause both jobs, remove the invoker binding (section 6 step 3), review the audit log for the scheduler account.
4. Duplicate work: the sweep only touches rows still `PENDING` older than the cutoff. Look first for a second tick source (section 8, timer).

### Kill switch

Stops new calls at once. Jobs keep their config.

```bash
gcloud scheduler jobs pause nasven-outbox-tick --location asia-south1
gcloud scheduler jobs pause nasven-job-reconcile --location asia-south1
gcloud scheduler jobs resume nasven-outbox-tick --location asia-south1   # [FOUNDER APPROVAL] to undo
```

Resuming in production needs founder approval.

## 6. Removal

**[FOUNDER APPROVAL]** for each command. Pause first.

1. Jobs:

   ```bash
   gcloud scheduler jobs delete nasven-outbox-tick --location asia-south1
   gcloud scheduler jobs delete nasven-job-reconcile --location asia-south1
   ```

2. Core variables: remove the three `SCHEDULER_*` names from the core-api-vars JSON and redeploy Core.
3. Invoker grant, then account:

   ```bash
   gcloud run services remove-iam-policy-binding nasven-core-api --region asia-south1 \
     --member="serviceAccount:nasven-scheduler-prod@nasven.iam.gserviceaccount.com" --role=roles/run.invoker
   gcloud iam service-accounts delete nasven-scheduler-prod@nasven.iam.gserviceaccount.com
   ```

Without a scheduler the outbox does not drain on Cloud Run. Have a replacement (timer on the VPS path, or manual ticks) before removing production jobs.

## 7. Cost

Cloud Scheduler gives 3 free jobs per billing account per month (check the current price page before staging is enabled). Production uses 2. Enabling staging adds 2 jobs (4 in total) and may bill per extra job. A minute tick means about 43,200 Core requests a month; with `min_instances` 0 each tick can start an instance, so watch Cloud Run instance-seconds during the first week. A slow tick can keep an instance warm. The job count limit is enforced by the offline registry test (`validate_scheduler`: default jobs at most 3), not by `bootstrap.sh`.

## 8. Known risks

- **Follow-up after merge: add the auth test to `ci.yml`.** `backend/tests/test-scheduler-auth.ts` (88 checks: OIDC, secret mode, sub, chunked bodies, rate-limit exemption, reconcile floor, startup warnings) is not wired into `.github/workflows/ci.yml`, because PR #976 also edits that file. After both PRs merge, add `npx tsx backend/tests/test-scheduler-auth.ts` on the line right after the existing `test-scheduler-endpoints.ts` step. Then run `zizmor`, `actionlint` and `workflow_policy.py`. Until then run it by hand before every change to the scheduler auth code.
- **Stale sweep and the queue (M1).** A job is `PENDING` from insert until the worker callback, so a job waiting in the Cloud Tasks queue looks the same as a lost one by status alone. Reconcile therefore never uses the creation time. It fails a job that a worker claimed (fencing token set, `jobs.claim.ts`) whose lease ended at least the floor ago, and only for Cloud Tasks job types (`PDF_INVOICE`, `PDF_REPORT`, `ASTROLOGY_REPORT`, `ASTROLOGY_DEEP_REPORT`; never `BULK_IMPORT`, `OCR_EXTRACT` or unknown types). The floor is 60 minutes after the lease ended (`JOB_RECONCILE_MIN_MINUTES`, 20 to 1440): the slowest retry chain is 3 x 300 s + backoff = 15.5 minutes and the queue runs 2 dispatches at a time, so nothing can still be delivered an hour after the last lease. The UPDATE re-checks the token it selected and clears it, so a late callback of the old worker is rejected. At most 100 rows are failed per call (the next tick continues) and each call logs `jobs.reconcile_swept`. A job with no token (never claimed, or its claim was released) is failed only by a second, much longer rule: untouched (`updated_at`) for the floor plus 120 minutes (180 by default, `ORPHAN_EXTRA_MINUTES` in `jobs.reconcile.ts`). A task that exhausted its retries before any claim (worker unavailable, OIDC fault) or was lost between the commit and the dispatch therefore stops counting as active quota after about 3 hours. A job that really waited longer than that (for example behind a paused queue) is failed too, and a late delivery cannot claim it because claiming needs `PENDING`; the user submits again. Still watch queue depth and `PENDING` age. The sweep is system wide by design (it does not filter by organization). A caller can ask for an older sweep, never a younger one.
- **Rate limiting and abuse (M2).** The per-IP limiter (240 requests a minute) skips exactly these two paths, because on Cloud Run the socket peer may be one shared Google front-end address and anyone could otherwise cause a 429 for the scheduler. The client IP on Cloud Run is UNVERIFIED and nothing here depends on it. The replacement is `scheduler-abuse-guard.ts`: non-POST gets 405, a declared body over 1 KB gets 413, a missing or oddly shaped `Bearer` token (or one over 4096 characters) gets 401 before any decoding, a token that is not RS256 with a `kid` gets 401, and a token whose unverified `aud`, `email` or `exp` cannot match gets 403, all without crypto, fetch or budget. Only a token that passes this screen is verified, and each failed verification spends one unit of a per-instance bucket of 30 that refills over a minute. An empty bucket answers 429 before further verification, so a forged-token flood costs at most 30 RSA verifications a minute per instance. Valid calls never spend budget, unrelated user traffic cannot touch it, and Google key fetches stay capped at one per minute with one shared in-flight fetch. Residual risk: a caller that knows the audience and the service account email (both are not secret) can spend the bucket and delay a tick by up to a minute on that instance. Cloud Armor or an ingress restriction is the complete fix. The real body is bounded after auth to 1 KB whatever the headers say (HTTP/2 without `Content-Length`, chunked, false length), 413 beyond that.
- **Overlapping ticks across instances.** The in-process running flag only covers one instance. Two Core instances rely on `FOR UPDATE SKIP LOCKED` in `event.drain.ts`, which the real-PostgreSQL two-connection fixture in `test-retired-outbox-drain.ts` (run by `test-recovery-stepup.ts`) covers.
- **OIDC verification lives in Core.** Core may be public (production has `--allow-unauthenticated`), so Cloud Run IAM does not protect these routes. The in-app check of signature, audience and account is the only gate. A wrong `SCHEDULER_INVOKER_SA` or audience denies everything (fail closed). If the Google JWKS endpoint is unreachable, verification fails closed with 503 and the tick stops until it recovers.
- **Secret fallback (closed).** There is no fallback: an unset or unrecognised `SCHEDULER_AUTH` denies every scheduler call, and secret mode is refused on Cloud Run. A scheduler that sends OIDC to a Core that is not in `oidc` mode gets 503, so keep the jobs paused until step 4 of section 4 is done.
- **One service account for both routes (L7).** Tick and reconcile share one scheduler account and one audience. Separate audiences or accounts per route would add a second service account, a second `run.invoker` binding and a second audience per environment for no attacker the shared one does not already cover: the account can only invoke this Core service, holds no other role, and the worker has no token for it. Reconcile is additionally limited by its own scoping (above) and the 1 KB body bound. Revisit if a third scheduler route is added.
- **Never run the in-process timer and the external tick together.** The timer runs on the VPS path (`RUNTIME=node-vps` without `PLATFORM=cloud-run`). If both drain the outbox, events are claimed twice and load doubles. Before resuming production jobs confirm that no VPS Core is running the timer against the same database.
- **Schedule drift.** Jobs use UTC and plain cron. Cloud Scheduler is at-least-once, so handlers must stay idempotent.
- **Jobs are created paused.** See section 4 step 2 for the sequence and the reason (no paused flag). Reading the Core URL distinguishes a missing service (exit 1 before any write) from a real error such as a permission failure (also exit 1). UNVERIFIED: the schedule `0 0 29 2 *` is accepted by Cloud Scheduler.
- **Workload Identity Federation: no scheduler scope (decision).** The scheduler is created by a founder-run `bootstrap.sh`, not by a GitHub workflow, so `wif_policy.py` has no scheduler scope and no scheduler account is bound to the WIF pool. Adding one would let a repository workflow impersonate an account that can call Core. `test-gcp-scheduler-bootstrap.py` fails if a scheduler identity ever appears in `wif_policy.py bindings`. Revisit only if scheduler deployment moves into a workflow.
- No secret value appears in the registry, script, job definition or this runbook. The token is minted by Google for the scheduler account, with no key file.

## 9. IAM before and after (scheduler only, for separate founder approval)

Nothing below has been applied. The bootstrap changes nothing by itself until `apply` is typed and approved. Before state was read with read-only `gcloud` calls while preparing this change (API list, service account list, Cloud Run IAM policy, scheduler jobs list); re-read it (step 0) before approving.

| Item | Before (read-only) | After `--component scheduler --env production apply` | After `--env staging apply` |
|---|---|---|---|
| Cloud Scheduler API | enabled | unchanged (required, never enabled by the script) | unchanged |
| Service accounts matching `scheduler` | none | `nasven-scheduler-prod` (no keys, no project roles) | `nasven-scheduler-staging` |
| `roles/run.invoker` on `nasven-core-api` | `allUsers` only | `allUsers` (unchanged) + `serviceAccount:nasven-scheduler-prod@nasven.iam.gserviceaccount.com` | not touched |
| `roles/run.invoker` on `nasven-core-api-staging` | no binding read | not touched | + `serviceAccount:nasven-scheduler-staging@nasven.iam.gserviceaccount.com` |
| Scheduler jobs in `asia-south1` | none | `nasven-outbox-tick`, `nasven-job-reconcile`, both `PAUSED` | `-staging` copies, both `PAUSED` |
| WIF pool, provider, other accounts, other services, secrets, Cloud Tasks | n/a | not read, not written | not read, not written |

The `allUsers` invoker on production Core means Cloud Run IAM does not protect the two internal routes; the in-app OIDC check is the gate (section 8). The new invoker grant matters for a Core that later drops `allUsers`.

Verify after approval (all read-only):

```bash
gcloud run services get-iam-policy nasven-core-api --region asia-south1 --flatten='bindings[].members' \
  --filter='bindings.members~scheduler' --format='value(bindings.role,bindings.members)'
# expect one line: roles/run.invoker serviceAccount:nasven-scheduler-prod@...
gcloud projects get-iam-policy nasven --flatten='bindings[].members' \
  --filter='bindings.members~scheduler' --format='value(bindings.role)'      # expect empty
gcloud scheduler jobs list --location asia-south1 --format='table(name.basename(),state)'   # expect PAUSED
```

Rollback: pause and delete the jobs, remove the invoker binding, delete the account (section 6). Staging Core was not confirmed to exist during the read (its policy printed `null`), so staging apply may stop at preflight until it is deployed.

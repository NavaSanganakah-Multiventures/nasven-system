# Cloud Scheduler ticks for Core API: runbook

Status (2027-01-02): **Built, not Deployed.** Nothing in this file has been run against Google Cloud. Every command below is for a later session and each one marked **[FOUNDER APPROVAL]** must wait for an explicit yes from the founder.

API compatibility: internal. No public route or request changes. Both routes already existed and stay internal. The default auth mode is unchanged (`SCHEDULER_AUTH` unset means the `X-Internal-Secret` check), so the VPS path stays valid (Rule 18). One response change in secret mode: a request with no `X-Internal-Secret` header now gets 401 `Unauthorized` (it was 403 `Unauthorized internal call`); a wrong secret still gets 403. Callers that only send the correct secret (the VPS timer is in-process, and the scheduler jobs send OIDC) are not affected. Any external script that checks for 403 on a missing header must be updated.

Registry: `infrastructure/gcp/core-api-runtime.json` (`scheduler`). Infra: `infrastructure/gcp/bootstrap.sh` section 8. Code: `backend/services/core-api/src/middlewares/scheduler-auth.middleware.ts`, `core/security/google-oidc.ts`, `core/config/env.scheduler.ts`. Related: `heavy-worker-runbook.md`, `backend/docs/worker.md` (stale PENDING sweep), `infrastructure/CORE-REQUEST-BASED-STAGING.md`.

## 1. Purpose and shape

Core on Cloud Run scales to zero and starts no in-process timer when `PLATFORM=cloud-run`. Two Cloud Scheduler HTTP jobs replace the timer:

| Job | Schedule (UTC) | Route | Purpose |
|---|---|---|---|
| `nasven-outbox-tick` | `* * * * *` (every minute) | `POST /api/v1/system/internal/cron/outbox-tick` | Drain the event outbox |
| `nasven-job-reconcile` | `*/5 * * * *` (every 5 minutes) | `POST /api/v1/jobs/internal/reconcile` | Fail stale `PENDING` jobs (default 30 minutes) |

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

Job settings: HTTP method POST, time zone `Etc/UTC`, attempt deadline 30 s, retries 0 for the tick (the next tick is one minute away) and 1 for the reconcile, backoff 5 s to 30 s. Jobs are created **PAUSED**. The Cloud Scheduler API is already enabled; bootstrap enables nothing.

IAM: each scheduler account is keyless and holds only `roles/run.invoker` on its Core service. No project roles, no `serviceAccountUser`, no Secret Manager access, and it never sees `MIGRATION_ADMIN_SECRET` or `INTERNAL_WORKER_SECRET`.

## 2. Auth modes

| `SCHEDULER_AUTH` | Caller sends | Core checks |
|---|---|---|
| unset or `secret` (default) | `X-Internal-Secret` | `INTERNAL_WORKER_SECRET`, constant time |
| `oidc` | `Authorization: Bearer <Google ID token>` | Google signature (JWKS), issuer, expiry, `aud` equals `SCHEDULER_OIDC_AUDIENCE`, `email` equals `SCHEDULER_INVOKER_SA` and is verified. The secret header is ignored. |

Core variables (registered, optional, non-secret, in `nasven-system-<env>-core-api-vars`):

```json
{
  "SCHEDULER_AUTH": "oidc",
  "SCHEDULER_OIDC_AUDIENCE": "<Core service URL, exactly as printed by gcloud run services describe>",
  "SCHEDULER_INVOKER_SA": "nasven-scheduler-prod@nasven.iam.gserviceaccount.com"
}
```

Empty or missing expected values deny every request. Production should set `SCHEDULER_AUTH` to `oidc` explicitly. Any other unrecognised value (for example a typo such as `odic`) falls back to secret mode and Core logs one `scheduler.auth_mode_unrecognised` warning per process, so search the logs for it after each deploy.

Responses: 401 missing or malformed credentials, 403 invalid caller (`oidc_denied`, `secret_denied`), 503 Google JWKS unreachable or empty (`oidc_jwks_unavailable`, retryable, a Google or network problem and not a caller problem). Core fetches the JWKS at most once per minute, shares one fetch between concurrent requests and remembers a failed fetch for that minute. Tokens must carry `exp`. The metric `nasven_scheduler_auth_total{outcome}` counts results (`backend/docs/observability.md`).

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

1. Review the plan. Read-only, prints every command and changes nothing:

   ```bash
   bash infrastructure/gcp/bootstrap.sh
   ```

   Section 8 lists the account, the invoker grant and the paused jobs. If the Core service cannot be read, the URL shows as `https://<url-of-...>`.

2. Read the Core URL (read-only) and keep it for step 4:

   ```bash
   gcloud run services describe nasven-core-api --region asia-south1 --format='value(status.url)'
   ```

3. **[FOUNDER APPROVAL]** Create the account, the invoker grant and the paused jobs:

   ```bash
   bash infrastructure/gcp/bootstrap.sh apply
   ```

   Re-running is safe: existing jobs are updated in place and keep their paused or enabled state. Staging needs `ENABLE_STAGING_SCHEDULER=1` and adds two jobs, which exceeds the 3 free jobs (section 7).

4. **[FOUNDER APPROVAL]** Point Core at OIDC. Add a new version of `nasven-system-<env>-core-api-vars` with the three names from section 2, keeping the existing required keys, then run **Deploy Core API to Cloud Run**. Do this while the jobs are still paused. Until this deploy, Core is in secret mode and would answer a scheduler token with 401.

5. Check one call by hand before enabling (read-only on Core state, runs one sweep or tick):

   ```bash
   gcloud scheduler jobs run nasven-job-reconcile --location asia-south1   # [FOUNDER APPROVAL]: sends one real request
   ```

   Then read the health query in section 5. Expected: status 200, metric outcome `ok`.

6. **[FOUNDER APPROVAL]** Enable, one job at a time. Tick first, reconcile after it is healthy:

   ```bash
   gcloud scheduler jobs resume nasven-outbox-tick --location asia-south1
   gcloud scheduler jobs resume nasven-job-reconcile --location asia-south1
   ```

Staging first if it is created; production only after the founder approves.

## 5. Operations

### Health (read-only)

```bash
gcloud scheduler jobs describe nasven-outbox-tick --location asia-south1 --format='yaml(state,schedule,lastAttemptTime,status)'
gcloud scheduler jobs list --location asia-south1 --format='table(name.basename(),state,schedule,status.code)'
gcloud logging read 'resource.type="cloud_scheduler_job" AND resource.labels.job_id="nasven-outbox-tick"' --limit 10 --freshness 15m
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="nasven-core-api" AND httpRequest.requestUrl:"/internal/"' --limit 20 --freshness 15m
```

Healthy: state `ENABLED`, `lastAttemptTime` within the last minute (tick) or five minutes (reconcile), no `status.code` error. In Core metrics watch `nasven_scheduler_auth_total`: `ok` should grow, `oidc_denied` or `oidc_missing` growth means a wrong audience, wrong account or secret mode, and `oidc_jwks_unavailable` growth means Core cannot reach Google's key endpoint.

### Rollback

1. Pause the job that misbehaves (kill switch below).
2. Return Core to secret mode: remove `SCHEDULER_AUTH` (or set `secret`) in the core-api-vars JSON and redeploy Core. Scheduler tokens are then rejected, so keep the jobs paused. Run the sweep by hand with the secret header if needed.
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

- **Test is run manually.** `backend/tests/test-scheduler-auth.ts` is not wired into `.github/workflows/ci.yml` yet (the file is frozen for this PR). Until ci.yml adds `npx tsx backend/tests/test-scheduler-auth.ts` next to `test-scheduler-endpoints.ts`, run it by hand before every change to the scheduler auth code.
- **Overlapping ticks across instances.** The in-process running flag only covers one instance. Two Core instances rely on `FOR UPDATE SKIP LOCKED` in `event.drain.ts`, which the real-PostgreSQL two-connection fixture in `test-retired-outbox-drain.ts` (run by `test-recovery-stepup.ts`) covers.
- **OIDC verification lives in Core.** Core may be public (production has `--allow-unauthenticated`), so Cloud Run IAM does not protect these routes. The in-app check of signature, audience and account is the only gate. A wrong `SCHEDULER_INVOKER_SA` or audience denies everything (fail closed). If the Google JWKS endpoint is unreachable, verification fails closed with 503 and the tick stops until it recovers.
- **Secret fallback.** Unset or unknown `SCHEDULER_AUTH` means secret mode (unknown values log one warning). A scheduler that sends OIDC to a Core in secret mode gets 401 (`secret_missing`). Mixed state is therefore safe but the ticks do nothing, so keep the jobs paused until step 4 of section 4 is done.
- **Never run the in-process timer and the external tick together.** The timer runs on the VPS path (`RUNTIME=node-vps` without `PLATFORM=cloud-run`). If both drain the outbox, events are claimed twice and load doubles. Before resuming production jobs confirm that no VPS Core is running the timer against the same database.
- **Schedule drift.** Jobs use UTC and plain cron. Cloud Scheduler is at-least-once, so handlers must stay idempotent.
- **Jobs are created paused.** `bootstrap.sh apply` creates and pauses with two calls; a job can fire once in the seconds between them. Core answers 401 while it is still in secret mode, so that call does nothing.
- No secret value appears in the registry, script, job definition or this runbook. The token is minted by Google for the scheduler account, with no key file.

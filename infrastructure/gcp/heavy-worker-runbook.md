# Heavy worker on Cloud Run with Cloud Tasks: runbook

Status (2027-01-02): **Built, not Deployed.** Nothing in this file has been run against Google Cloud. Every command below is for a later session and each one marked **[FOUNDER APPROVAL]** must wait for an explicit yes from the founder.

API compatibility: internal. No public route, request or response changes. Core keeps the direct HTTP path (`JOB_DISPATCH_MODE` unset or `direct`), so the VPS path stays valid (Rule 18).

Registry: `infrastructure/gcp/core-api-runtime.json` (`heavy_worker`). Workflow: `.github/workflows/deploy-heavy-worker-cloud-run.yml`. Code contract: `backend/docs/worker.md`.

## 1. Shape

```
Core API (Cloud Run, nasven-core-<env>-run)
   | POST tasks (REST, metadata token), task name job-<jobId>
   v
Cloud Tasks queue nasven-jobs-staging | nasven-jobs
   | OIDC token, service account = Core runtime account, audience = worker URL
   v
Heavy worker (Cloud Run, private) POST /internal/jobs/run
   | verifies the Google ID token (audience, Core account, email_verified),
   | claims the job from Core (skips COMPLETED or FAILED jobs, 503 while another attempt holds the lease),
   | renders PDF, hashes it, writes a new R2 object (never overwrites), deletes the local copy,
   | posts the callback with claim token, attempt, sha256, Google ID token and HMAC signature
   v
Core API /api/v1/jobs/internal/claim and /callback  (fenced by claim token, immutable after COMPLETED)
```

| Item | Staging | Production |
|---|---|---|
| Service | `nasven-heavy-worker-staging` | `nasven-heavy-worker` |
| Runtime account | `nasven-worker-staging-run` | `nasven-worker-prod-run` |
| Deployer account | `nasven-worker-staging-deploy` | `nasven-worker-prod-deploy` |
| Queue | `nasven-jobs-staging` | `nasven-jobs` |
| Region | `asia-south1` | `asia-south1` |

Service limits: min 0, max 3, concurrency 1, 2 vCPU, 4Gi, request timeout 300 s, `JOB_TIMEOUT_SECONDS=240`, `WORKER_RUN_AUTH=iam`, private (the deploy never passes the public-access flag; the workflow fails if the IAM policy holds `allUsers` or `allAuthenticatedUsers`), ingress `all` (Cloud Tasks reaches the public `run.app` URL, so Cloud Run IAM is the edge gate and the worker verifies the caller again, see section 7).

Queue limits: maxAttempts 3, minBackoff 10 s, maxBackoff 60 s, maxConcurrentDispatches 2, maxDispatchesPerSecond 1.

Secrets: `INTERNAL_WORKER_SECRET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` (same Secret Manager ids as Core: `nasven-system-<env>-<name>`). Non-secret settings: JSON secret `nasven-system-<env>-heavy-worker-vars`, including `WORKER_OIDC_AUDIENCE` (the worker service URL, added after the first deploy). The registry also renders `WORKER_EXPECTED_INVOKER_SA` (the Core runtime account of the environment).

## 2. Service-map rows (canonical map lives in PR #975; copy these rows there)

| Platform | Component | Owner | Status |
|---|---|---|---|
| Cloud Run | `nasven-heavy-worker-staging` | Founder (Director) | Built, not Deployed |
| Cloud Run | `nasven-heavy-worker` | Founder (Director) | Built, not Deployed |
| Cloud Tasks | queue `nasven-jobs-staging` | Founder (Director) | Built, not Deployed |
| Cloud Tasks | queue `nasven-jobs` | Founder (Director) | Built, not Deployed |
| Cloud Run | worker service accounts (4) | Founder (Director) | Built, not Deployed |

Update the status to `Deployed` only after section 4 passes for that environment.

## 3. One-time setup (Cloud Shell, project `nasven`)

Order matters. Run only what is approved.

Interface (shared with #978): `bash infrastructure/gcp/bootstrap.sh --component core|worker|scheduler --env staging|production [plan|apply]`. `plan` is the default and changes nothing; `apply` must be typed. The old form without `--component` and `--env` exits with the usage text and calls nothing. Each run covers one component in one environment. IAM before and after, rollback and verification: `infrastructure/gcp/iam-before-after.md`.

1. Review the plan. Read-only, changes nothing (it also prints `STALE:` lines for old WIF bindings and project-wide roles that must be removed by the approved steps in `iam-before-after.md`):

   ```bash
   bash infrastructure/gcp/bootstrap.sh --component core --env staging
   bash infrastructure/gcp/bootstrap.sh --component worker --env staging
   ```

2. **[FOUNDER APPROVAL]** Enable the Cloud Tasks API. This is the only API change and it is off by default:

   ```bash
   ENABLE_CLOUD_TASKS_API=1 bash infrastructure/gcp/bootstrap.sh --component worker --env staging apply
   ```

   Without the flag, `apply` skips it. The queue cannot be created until the API is on.

3. **[FOUNDER APPROVAL]** Create accounts, queue and IAM. `apply` also updates the WIF provider (mapping `attribute.deploy_scope`, condition below). Show the printed condition to the founder first (`python3 infrastructure/gcp/wif_policy.py condition`):

   ```bash
   bash infrastructure/gcp/bootstrap.sh --component worker --env staging apply
   ```

   WIF: the provider accepts only repository id `1438677555`, owner id `287885080`, `ref == refs/heads/main`, `event_name == workflow_dispatch`, `workflow_ref` in the three deploy/secrets workflows at `refs/heads/main`, an `environment` claim, and a `deploy_scope` (`<workflow file>:<environment>`) from the fixed list. The worker deployer is bound to `deploy-heavy-worker-cloud-run.yml:<env>` only, so a Core deploy job in the same GitHub environment cannot become the worker deployer, and the worker job cannot become the Core deployer. No service account keys.

   What it creates for the environment: the two worker accounts, the WIF binding above, Artifact Registry writer and `serviceAccountUser` (on the worker runtime account only) for the deployer, `secretAccessor` for the worker runtime account on only its four secrets, the queue with the limits above, `roles/cloudtasks.enqueuer` on that queue for the Core runtime account, `roles/iam.serviceAccountUser` for the Core runtime account on itself (needed to mint the OIDC token). Once the services exist (step 4): the custom role `nasvenHeavyWorkerDeployer` for the deployer **on the worker service** (service get/update/getIamPolicy, revisions, configurations, routes get/list, operations get/list; no create, delete, setIamPolicy or `run.routes.invoke`), `roles/run.invoker` on the worker service for the Core runtime account and for the deployer (smoke test), and `roles/run.invoker` on the **Core service of the same environment** for the worker runtime account (claim and callback). Nothing is granted on the project for Cloud Run. **Unverified:** that Cloud Run accepts the project custom role in a service IAM policy. Check it in staging with the verification commands in `iam-before-after.md`; if it is refused, stop and report; do not widen the role to `run.admin`. The image runs as root by default (VPS bind mount unchanged); the workflow builds it with `--build-arg WORKER_USER=nasven` for Cloud Run.

4. **[FOUNDER APPROVAL] Create the service once.** Initial bootstrap and daily deploy are separate: the deployers cannot create a Cloud Run service. The founder creates each service once with a placeholder image, private, running as its runtime account, then re-runs `apply` so the service-level grants are written. The workflow then replaces the image.

   ```bash
   P=nasven; R=asia-south1; E=staging; SVC=nasven-heavy-worker-staging; RUN_SA=nasven-worker-staging-run
   gcloud run deploy "$SVC" --project "$P" --region "$R" --image us-docker.pkg.dev/cloudrun/container/hello \
     --service-account "$RUN_SA@$P.iam.gserviceaccount.com" --no-allow-unauthenticated \
     --min-instances 0 --max-instances 1 --ingress all
   bash infrastructure/gcp/bootstrap.sh --component worker --env "$E" apply
   ```

   The same applies to the Core staging service `nasven-core-api-staging` (runtime account `nasven-core-staging-run`, then `--component core --env staging apply`). Production Core (`nasven-core-api`) already exists. The `note:` lines for these services no longer appear once they exist. The `run.invoker` grant on Core for the worker runtime account also needs the Core service to exist; re-run the worker `apply` after Core staging is created.

   Core then needs `JOB_CALLBACK_AUDIENCE` (the Core service URL, equal to the worker `CORE_API_URL`) in `nasven-system-<env>-core-api-vars`. `JOB_CALLBACK_WORKER_SA` is rendered from the registry (`heavy_worker.environments.<env>.runtime_sa`) whenever `JOB_DISPATCH_MODE=cloud-tasks`; do not set it by hand (the render refuses a different value).

5. **[FOUNDER APPROVAL]** Add secret values. Paste at the prompt, never in the command. `INTERNAL_WORKER_SECRET` and the R2 keys may already exist from the Core setup:

   ```bash
   add() { read -rsp "$1 value: " v; echo; printf '%s' "$v" | gcloud secrets versions add "$1" --data-file=-; unset v; }
   add nasven-system-staging-internal-worker-secret
   add nasven-system-staging-r2-access-key-id
   add nasven-system-staging-r2-secret-access-key
   ```

   Worker vars JSON (`nasven-system-staging-heavy-worker-vars`, new version). `CORE_API_URL` must be the Core URL the worker can reach over https:

   ```json
   {
     "CORE_API_URL": "https://<core service url>",
     "R2_ACCOUNT_ID": "<cloudflare account id>",
     "R2_BUCKET": "<staging media bucket>"
   }
   ```

6. In GitHub, the `staging` and `production` environments already exist (Core setup). Production keeps its required reviewer.

## 4. Deploy and verify

**[FOUNDER APPROVAL]** per environment. Always staging first.

1. Actions, **Deploy Heavy Worker to Cloud Run**, Run workflow, environment `staging`. The offline job runs first (registry test, WIF condition test, bootstrap ledger test, `bash -n bootstrap.sh`, the Cloud Tasks dispatch and callback owner tests, the worker run endpoint test). The deploy job builds `backend/services/heavy-worker`, pushes by digest, deploys privately, and runs the smoke test:
   - `GET /health` with an identity token returns 200.
   - `GET /health` and `POST /internal/jobs/run` without identity return 401 or 403.
   - An existing service first gets the new revision with **no traffic** (tag `candidate`). The smoke test runs against the candidate URL, then traffic moves to the tested revision, then `/health` is checked on the service URL. The first ever deploy has no previous revision and takes traffic immediately. **Unverified:** that the tagged URL accepts an ID token whose audience is the service URL. If the smoke test returns 401 on the candidate, traffic has not moved, so nothing is harmed; report it.
   - On any failure the workflow moves traffic back to the previous revision and removes the tag.
2. Note the URL from the run summary. Re-run `bootstrap.sh --component worker --env staging apply` if a `note:` line remained (section 3 step 4).
3. **[FOUNDER APPROVAL]** Point Core at it. In `nasven-system-staging-core-api-vars` add a new version with these names (all optional, all registered):

   ```json
   {
     "CLOUD_TASKS_WORKER_URL": "<worker service url>",
     "GCP_PROJECT": "nasven",
     "CLOUD_TASKS_LOCATION": "asia-south1",
     "CLOUD_TASKS_QUEUE": "nasven-jobs-staging",
     "CLOUD_TASKS_INVOKER_SA": "nasven-core-staging-run@nasven.iam.gserviceaccount.com",
     "JOB_DISPATCH_MODE": "cloud-tasks",
     "JOB_CALLBACK_AUDIENCE": "<core staging service url>"
   }
   ```

   Keep the existing required keys in the same JSON. **Leave `PYTHON_WORKER_URL` as it is** (the VPS worker): Core uses `CLOUD_TASKS_WORKER_URL` only in `cloud-tasks` mode, which is what makes the kill switch work. Also add the same URL as `WORKER_OIDC_AUDIENCE` in `nasven-system-staging-heavy-worker-vars` and deploy the worker again; until then `/internal/jobs/run` rejects every caller. Then run **Deploy Core API to Cloud Run** for `staging`.

   Optional Core variables: `JOB_QUOTA_USER_ACTIVE` (default 3), `JOB_QUOTA_ORG_ACTIVE` (10), `JOB_QUOTA_USER_PER_HOUR` (20), `JOB_QUOTA_ORG_PER_HOUR` (100). They limit `PDF_REPORT`, `ASTROLOGY_REPORT` and `ASTROLOGY_DEEP_REPORT` jobs created through `createReportJob()` (`POST /api/v1/jobs/dispatch` for `PDF_REPORT`, `POST /api/v1/astrology/reports/deep` for the astrology types) (HTTP 429 `JOB_QUOTA_EXCEEDED`). Secrets `JOB_CALLBACK_SECRET` and `JOB_RECONCILE_SECRET` are optional with the VPS path and **required** when `JOB_DISPATCH_MODE=cloud-tasks` (the Core render and deploy stop without an enabled version; `JOB_CALLBACK_AUTH=secret` is refused there). Create both in Secret Manager (`nasven-system-<env>-job-callback-secret`, `nasven-system-<env>-job-reconcile-secret`) before the first deploy (section 5).
4. Health and queue checks (read-only):

   ```bash
   gcloud run services describe nasven-heavy-worker-staging --region asia-south1 --format='value(status.url,status.latestReadyRevisionName)'
   gcloud tasks queues describe nasven-jobs-staging --location asia-south1 --format='yaml(state,rateLimits,retryConfig)'
   gcloud tasks queues describe nasven-jobs-staging --location asia-south1 --format='value(state)'   # RUNNING
   gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="nasven-heavy-worker-staging"' --limit 20 --freshness 1h
   ```

5. Later verification (not part of this PR): one end-to-end Hindi Deep Report PDF through staging. Create the job from an authenticated staging session, wait for `COMPLETED`, download the PDF and confirm Devanagari glyphs render (no boxes), the R2 key has no timestamp, and a manual second delivery of the same task name returns 409 without a second file. Record the result in the PR.
6. Production repeats steps 1 to 4 with the production names, after the benchmark in section 6 passes and the founder approves.

## 5. Operations

### Health

`/health` on the worker needs an identity token (service is private). From Cloud Shell:

```bash
URL="$(gcloud run services describe nasven-heavy-worker --region asia-south1 --format='value(status.url)')"
curl -sS -H "Authorization: Bearer $(gcloud auth print-identity-token --audiences="$URL")" "$URL/health"
```

Watch: queue depth, 5xx rate, instance count (must stay at or below 3), memory near 4Gi, request latency near 300 s, Core `system_jobs` rows stuck in `PENDING`. Fail rows older than 60 minutes (a job with a live 300 s lease is skipped, and the sweep clears its fencing token so a late callback is rejected) with `POST /api/v1/jobs/internal/reconcile` (OIDC, or header `X-Internal-Secret` with `JOB_RECONCILE_SECRET` in VPS secret mode; body `{"olderThanMinutes": 60}`); the `nasven-job-reconcile` Cloud Scheduler job is defined but paused and not deployed (`scheduler-runbook.md`). The minimum age is 60 minutes by default (`JOB_RECONCILE_MIN_MINUTES`, 20 to 1440): a job stays `PENDING` while it waits in the queue (2 concurrent dispatches) and through its slowest retry chain of 3 attempts of 300 s plus backoff (about 15.5 minutes), so a younger job may still be running or queued. See `scheduler-runbook.md` section 8. The endpoint logs how many jobs it failed. With `SCHEDULER_AUTH=oidc` the route takes the scheduler's Google ID token and ignores secrets. Secret mode (`SCHEDULER_AUTH=secret`, VPS only, refused on Cloud Run) accepts only `JOB_RECONCILE_SECRET`; `INTERNAL_WORKER_SECRET` (which the worker also holds) is never accepted, and an unset or unknown `SCHEDULER_AUTH` denies every call. Reconcile fails Cloud Tasks jobs a worker claimed whose lease ended at least the floor ago, and unclaimed ones untouched for the floor plus 120 minutes, at most 100 per call. Manual re-dispatch of a job id inside Cloud Tasks' task name retention window returns 409 and runs nothing, so create a new job instead.

### Rollback of a bad revision

The deploy workflow already rolls back when the smoke test fails. By hand:

```bash
gcloud run revisions list --service nasven-heavy-worker --region asia-south1
gcloud run services update-traffic nasven-heavy-worker --region asia-south1 --to-revisions <revision>=100
```

### Incident

1. Jobs failing or piling up: pause the queue (step 2 of the kill switch below) so the backlog stops growing, then read worker logs.
2. Callback not delivered (worker returns 503, queue retries): check `CORE_API_URL`, Core health and `INTERNAL_WORKER_SECRET` version parity between Core and worker. A secret change needs a redeploy of both.
3. Duplicate or late delivery: expected and safe. The task name is `job-<jobId>`. The worker claims first; a `COMPLETED` or `FAILED` job is skipped (log line `nothing to run`), a held lease gives 503 until it expires (300 s). After an upload failure or an undelivered callback the worker releases its own claim first (`/internal/jobs/run` 503 path, Core `/internal/release`), so the queue's retry at 10 s or 20 s claims at once; if the release itself cannot reach Core, the lease runs out by itself and the reconcile sweep is the fallback. Every attempt has its own R2 key (`_a<attempt>.pdf`), an existing object is never overwritten, and Core answers 409 `STALE_CLAIM` or `CHECKSUM_MISMATCH` to a callback that is not the current claim (the worker logs it and does not retry). Orphan objects of a crashed attempt stay in R2 under their attempt key.
3a. Callback or claim rejected (403 or 401 in worker logs, Core log `internal call rejected: <CODE>`): `BAD_SIGNATURE` means `JOB_CALLBACK_SECRET` (or `INTERNAL_WORKER_SECRET` when unset) differs between Core and worker. `ID_TOKEN_REQUIRED`, `ID_TOKEN_INVALID` or `CALLER_NOT_ALLOWED` mean the worker runtime account is not `JOB_CALLBACK_WORKER_SA` or the audience differs from `JOB_CALLBACK_AUDIENCE` (the Core service URL, equal to the worker's `CORE_API_URL`). `CALLBACK_AUTH_NOT_CONFIGURED` means Core has `JOB_CALLBACK_AUTH=iam` (the default with `JOB_DISPATCH_MODE=cloud-tasks`) without audience or service account. If Core is a private Cloud Run service (staging), Cloud Run returns 403 before Core sees the request unless the worker runtime account holds `run.invoker` on the Core service; `bootstrap.sh --component worker --env <env> apply` grants exactly that once the Core service exists.
4. A job FAILED with `Output owner not resolvable`: the job payload had no `ownerUserId` that is an existing user (or a `userId` that is an org member). Not retried. Fix the caller, create a new job.
5. Cost surprise: set `max_instances` lower in the registry, redeploy, or use the kill switch.

### Kill switch (use in this order, stop at the first step that fixes it)

1. **Core back to direct.** Remove `JOB_DISPATCH_MODE` (or set `direct`) in `nasven-system-<env>-core-api-vars` and redeploy Core. `direct` posts to `PYTHON_WORKER_URL` with `X-Internal-Secret` and no identity token, so it only works when `PYTHON_WORKER_URL` is the VPS worker. That is why the Cloud Run worker is configured through `CLOUD_TASKS_WORKER_URL` and `PYTHON_WORKER_URL` is never pointed at it. Check before the switch: `PYTHON_WORKER_URL` must still be the VPS worker and that worker must be running. If someone did set `PYTHON_WORKER_URL` to the private Cloud Run URL, change it back to the VPS URL in the same Core vars version; otherwise the private service returns 401 or 403 and every new job is marked FAILED with "Heavy worker unreachable after retries". Result after a correct switch: new jobs use the VPS path. Jobs already queued still run through the queue until it is paused (step 2).
2. **Pause the queue.** Stops dispatch, keeps tasks.

   ```bash
   gcloud tasks queues pause nasven-jobs --location asia-south1      # [FOUNDER APPROVAL] in production
   gcloud tasks queues resume nasven-jobs --location asia-south1
   ```

3. **Purge the queue** only if the backlog is unwanted (jobs stay `PENDING` in Core and must be failed or re-created):

   ```bash
   gcloud tasks queues purge nasven-jobs --location asia-south1      # [FOUNDER APPROVAL], destructive
   ```

4. **Fail new jobs deliberately.** Empty `PYTHON_WORKER_URL` (in `direct` mode) or `CLOUD_TASKS_WORKER_URL` (in `cloud-tasks` mode). Core then fails new jobs safely with "Heavy worker unreachable" or "Job queue unavailable".
5. **Stop the worker.** Remove the invoker binding of the Core runtime account (revert of the bootstrap grant) so no caller is accepted:

   ```bash
   gcloud run services remove-iam-policy-binding nasven-heavy-worker --region asia-south1 \
     --member="serviceAccount:nasven-core-prod-run@nasven.iam.gserviceaccount.com" --role=roles/run.invoker   # [FOUNDER APPROVAL]
   ```

### Removal (full teardown of one environment)

**[FOUNDER APPROVAL]** for each command. Do the kill switch steps 1 and 2 first.

```bash
gcloud run services delete nasven-heavy-worker-staging --region asia-south1
gcloud tasks queues delete nasven-jobs-staging --location asia-south1
gcloud iam service-accounts delete nasven-worker-staging-run@nasven.iam.gserviceaccount.com
gcloud iam service-accounts delete nasven-worker-staging-deploy@nasven.iam.gserviceaccount.com
gcloud secrets delete nasven-system-staging-heavy-worker-vars
gcloud artifacts docker images list asia-south1-docker.pkg.dev/nasven/nasven/heavy-worker   # then delete old digests if wanted
```

A deleted queue name cannot be reused for about seven days. Secrets shared with Core (`internal-worker-secret`, R2 keys) are not deleted. Remove the worker variables from the Core vars JSON and redeploy Core.

## 6. Benchmark plan: 20 synthetic Hindi Deep Reports (staging, before production)

Purpose: confirm that 2 vCPU, 4Gi, concurrency 1 and a 240 s job limit hold for the 50-page Hindi report, and size the queue limits. Use synthetic birth data only (no customer data, no real names).

1. Prepare 20 distinct synthetic profiles (varied dates and places, Hindi language). Keep the list in the PR description, not in the repo.
2. Enqueue 20 `ASTROLOGY_DEEP_REPORT` jobs through the staging Core API in one burst. Expected: queue releases at most 1 task per second and 2 in flight, worker scales to at most 3 instances.
3. Record per job: queued-to-started, render seconds, total seconds, final status, PDF size, peak memory from Cloud Run metrics.
4. Pass criteria: 20 of 20 `COMPLETED`, no job above 240 s, no instance above 80 percent of 4Gi, no OOM restarts, no duplicate R2 objects, zero 5xx from the callback.
5. If a job exceeds 240 s or memory is above 80 percent: do not raise limits silently. Report the numbers to the founder. Options: concurrency stays 1, raise memory to 8Gi, or split the report. Any change goes through the registry and a new PR.
6. Cost: note instance-seconds for the run and extrapolate to expected monthly volume in the PR.

Commands for reading results (read-only):

```bash
gcloud tasks queues describe nasven-jobs-staging --location asia-south1
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="nasven-heavy-worker-staging" AND severity>=ERROR' --limit 50 --freshness 2h
```

## 7. Secrets and hygiene

- No secret value appears in the registry, workflow, queue task body or this runbook. Authentication of the task is the OIDC token.
- `INTERNAL_WORKER_SECRET` is used by the VPS `direct` dispatch path and, unless `JOB_CALLBACK_SECRET` is set, as the key of the per-job callback HMAC (the key is never sent). `JOB_CALLBACK_SECRET` is in the worker's registry `protected_env` and is required in Cloud Tasks mode, so the worker's `INTERNAL_WORKER_SECRET` is not the HMAC key and cannot sweep jobs through reconcile. Rotate by adding a new secret version, then redeploying Core and the worker together. A callback also needs the claim token Core issued for that job and attempt, and in `iam` mode the worker's Google ID token (`JOB_CALLBACK_AUDIENCE`, `JOB_CALLBACK_WORKER_SA`, registry optional Core variables). Reconcile needs its own `JOB_RECONCILE_SECRET` in Cloud Tasks mode (section 5); without it the endpoint refuses every caller. A worker-only R2 token limited to the `nasven-media` bucket is later work.
- **How `/internal/jobs/run` is protected (decision).** Cloud Run IAM (`run.invoker`) is the edge gate, but every invoker identity could call the endpoint and set any job result, and the `X-CloudTasks-QueueName` value is public, so it proves nothing. The worker therefore verifies the Google-signed ID token itself: signature (Google certificates), issuer `accounts.google.com`, audience equal to `WORKER_OIDC_AUDIENCE`, `email_verified` true, and `email` equal to the Core runtime account (`WORKER_EXPECTED_INVOKER_SA`). In `iam` mode no secret or header is accepted instead. Chosen over an HMAC of the task body because it needs no new shared secret (nothing to rotate or leak), binds the caller to an identity that only Core can mint a token for (deployers cannot impersonate it; it needs `actAs`), and Google rotates the keys. Cost: `google-auth` and `requests` (pinned in `requirements.txt`) and an outbound call to Google's certificate endpoint (5 s timeout; on failure the worker answers 503 and the queue retries). A missing `WORKER_OIDC_AUDIENCE` rejects everyone.
- **Personal data in the queue.** A task body holds the whole job payload (for astrology reports: name, birth date, time and place) in base64 until the task completes and for the queue's task retention after that. Anyone with `roles/cloudtasks.viewer` or higher on the queue can read it, so grant that role to nobody beyond the founder. Moving to "task carries only the job id and the worker reads the payload from Core" would remove this, but it needs a new authenticated Core endpoint; it is listed as later work. Worker logs never print the payload, a 422 no longer echoes the request, and the worker deletes the local PDF after a successful upload.
- **Queue flooding.** Members can create `PDF_REPORT` jobs through `/api/v1/jobs/dispatch` (the generic route accepts only `PDF_INVOICE`, `PDF_REPORT`, `BULK_IMPORT`, `OCR_EXTRACT`). The paid `POST /api/v1/astrology/reports/deep` route (PDF export) creates its job through the same `createReportJob()` (`modules/jobs/jobs.create.ts`). Per-user and per-organization limits apply to both (section 3 step 3). The quota count and the insert run in one transaction behind a per-organization `pg_advisory_xact_lock`, so concurrent requests cannot exceed a limit. The queue (1 per second, 2 in flight) and max 3 instances remain a second bound.
- Remaining repository rules that say "Cloud Run is not used" (`rules/`) conflict with this service. Updating them needs the founder's decision and belongs to the PR that moves Core to Cloud Run, not to this change.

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
   | renders PDF, writes R2, posts callback with X-Internal-Secret
   v
Core API /api/v1/jobs/internal/callback  (immutable after COMPLETED)
```

| Item | Staging | Production |
|---|---|---|
| Service | `nasven-heavy-worker-staging` | `nasven-heavy-worker` |
| Runtime account | `nasven-worker-staging-run` | `nasven-worker-prod-run` |
| Deployer account | `nasven-worker-staging-deploy` | `nasven-worker-prod-deploy` |
| Queue | `nasven-jobs-staging` | `nasven-jobs` |
| Region | `asia-south1` | `asia-south1` |

Service limits: min 0, max 3, concurrency 1, 2 vCPU, 4Gi, request timeout 300 s, `JOB_TIMEOUT_SECONDS=240`, `WORKER_RUN_AUTH=iam`, `--no-allow-unauthenticated`, ingress `all` (Cloud Tasks reaches the public `run.app` URL; IAM is the only gate, no `allUsers`).

Queue limits: maxAttempts 3, minBackoff 10 s, maxBackoff 60 s, maxConcurrentDispatches 2, maxDispatchesPerSecond 1.

Secrets: `INTERNAL_WORKER_SECRET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` (same Secret Manager ids as Core: `nasven-system-<env>-<name>`). Non-secret settings: JSON secret `nasven-system-<env>-heavy-worker-vars`.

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

1. Review the plan. Read-only, changes nothing:

   ```bash
   bash infrastructure/gcp/bootstrap.sh
   ```

2. **[FOUNDER APPROVAL]** Enable the Cloud Tasks API. This is the only API change and it is off by default:

   ```bash
   ENABLE_CLOUD_TASKS_API=1 bash infrastructure/gcp/bootstrap.sh apply
   ```

   Without the flag, `apply` skips it. The queue cannot be created until the API is on.

3. **[FOUNDER APPROVAL]** Create accounts, queue and IAM. `apply` also widens the WIF provider condition so `deploy-heavy-worker-cloud-run.yml@refs/heads/main` may authenticate. Show the diff of the condition to the founder first:

   ```bash
   bash infrastructure/gcp/bootstrap.sh apply
   ```

   What it creates for each environment: the two worker accounts, WIF binding for the worker deployer (GitHub environment `staging` or `production`), Artifact Registry writer and `serviceAccountUser` for the deployer, `secretAccessor` for the worker runtime account on only its four secrets, the queue with the limits above, `roles/cloudtasks.enqueuer` on that queue for the Core runtime account, `roles/iam.serviceAccountUser` for the Core runtime account on itself (needed to mint the OIDC token), and `roles/run.invoker` on the worker service for the Core runtime account. The worker deployer has `roles/run.admin` at project scope (needed to create the service) but no project-wide `run.invoker`; the deploy workflow grants it invoker on the worker service only, for the smoke test. The image runs as root by default (VPS bind mount unchanged); the workflow builds it with `--build-arg WORKER_USER=nasven` for Cloud Run.

4. `run.invoker` on the worker can only be granted after the service exists. After the first deploy (section 4) run `apply` again. The `note:` line for that service no longer appears.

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

1. Actions, **Deploy Heavy Worker to Cloud Run**, Run workflow, environment `staging`. The offline job runs first (registry test, `bash -n bootstrap.sh`, the Cloud Tasks dispatch and callback owner tests, the worker run endpoint test). The deploy job builds `backend/services/heavy-worker`, pushes by digest, deploys privately, and runs the smoke test:
   - `GET /health` with an identity token returns 200.
   - `GET /health` and `POST /internal/jobs/run` without identity return 401 or 403.
   - On any failure the workflow moves traffic back to the previous revision.
2. Note the URL from the run summary. Re-run `bootstrap.sh apply` (section 3 step 4).
3. **[FOUNDER APPROVAL]** Point Core at it. In `nasven-system-staging-core-api-vars` add a new version with these names (all optional, all registered):

   ```json
   {
     "PYTHON_WORKER_URL": "<worker service url>",
     "GCP_PROJECT": "nasven",
     "CLOUD_TASKS_LOCATION": "asia-south1",
     "CLOUD_TASKS_QUEUE": "nasven-jobs-staging",
     "CLOUD_TASKS_INVOKER_SA": "nasven-core-staging-run@nasven.iam.gserviceaccount.com",
     "JOB_DISPATCH_MODE": "cloud-tasks"
   }
   ```

   Keep the existing required keys in the same JSON. Then run **Deploy Core API to Cloud Run** for `staging`.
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

Watch: queue depth, 5xx rate, instance count (must stay at or below 3), memory near 4Gi, request latency near 300 s, Core `system_jobs` rows stuck in `PENDING`. Fail rows older than 30 minutes with `POST /api/v1/jobs/internal/reconcile` (header `X-Internal-Secret`, body `{"olderThanMinutes": 30}`); no scheduler is provisioned. Manual re-dispatch of a job id inside Cloud Tasks' task name retention window returns 409 and runs nothing, so create a new job instead.

### Rollback of a bad revision

The deploy workflow already rolls back when the smoke test fails. By hand:

```bash
gcloud run revisions list --service nasven-heavy-worker --region asia-south1
gcloud run services update-traffic nasven-heavy-worker --region asia-south1 --to-revisions <revision>=100
```

### Incident

1. Jobs failing or piling up: pause the queue (step 2 of the kill switch below) so the backlog stops growing, then read worker logs.
2. Callback not delivered (worker returns 503, queue retries): check `CORE_API_URL`, Core health and `INTERNAL_WORKER_SECRET` version parity between Core and worker. A secret change needs a redeploy of both.
3. Duplicate delivery: expected and safe. The task name is `job-<jobId>`, the R2 key is per job, and Core ignores callbacks after `COMPLETED`.
4. A job FAILED with `Output owner not resolvable`: the job payload had no `ownerUserId` that is an existing user (or a `userId` that is an org member). Not retried. Fix the caller, create a new job.
5. Cost surprise: set `max_instances` lower in the registry, redeploy, or use the kill switch.

### Kill switch (use in this order, stop at the first step that fixes it)

1. **Core back to direct.** Remove `JOB_DISPATCH_MODE` (or set `direct`) in `nasven-system-<env>-core-api-vars`, redeploy Core. New jobs use the VPS path again. Jobs already queued still run.
2. **Pause the queue.** Stops dispatch, keeps tasks.

   ```bash
   gcloud tasks queues pause nasven-jobs --location asia-south1      # [FOUNDER APPROVAL] in production
   gcloud tasks queues resume nasven-jobs --location asia-south1
   ```

3. **Purge the queue** only if the backlog is unwanted (jobs stay `PENDING` in Core and must be failed or re-created):

   ```bash
   gcloud tasks queues purge nasven-jobs --location asia-south1      # [FOUNDER APPROVAL], destructive
   ```

4. **Empty `PYTHON_WORKER_URL`.** Core then fails new jobs safely with "Heavy worker unreachable".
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

- No secret value appears in the registry, workflow, queue task body or this runbook. Tasks carry the job id and payload only; authentication is the OIDC token.
- `INTERNAL_WORKER_SECRET` is used by the worker callback to Core. Rotate by adding a new secret version, then redeploying Core and the worker together.
- Remaining repository rules that say "Cloud Run is not used" (`rules/`) conflict with this service. Updating them needs the founder's decision and belongs to the PR that moves Core to Cloud Run, not to this change.

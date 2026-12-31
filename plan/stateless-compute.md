# Stateless compute and resumable NASVEN workflows

**PLANNED · Design for review only.** Target zero idle application instances and measure the total recurring bill. Production remains on the [current topology](../infrastructure/DEPLOYMENT-PORTABILITY.md). Before a production move obtain explicit Director approval and reconcile the [constitution](../rules/00-SAMVIDHAN.md), [deployment policy](../rules/05-deployment.md) and [portability rules](../rules/18-runtime-portability.md). This proposal grants no deployment or shutdown authority.

## First candidate — Cowork on Oracle

Keep the AWS Core API and centralized NASVEN login in place. Test one private LangGraph service in parallel with Oracle using synthetic threads. Keep the existing provider URL configurable. Reuse the same graph code and portable container across hosts.

```mermaid
flowchart LR
  UI[Cowork] --> Core[Core API and NASVEN identity]
  Core -->|interactive| Graph[Private Cloud Run LangGraph]
  Core -->|committed work| DB[(Neon PostgreSQL)]
  Core -->|enqueue job ID| Tasks[Cloud Tasks]
  Tasks -->|authenticated push| Handler[Private job handler]
  Handler -->|bounded work| Graph
  Handler -->|long work| Jobs[Cloud Run Jobs]
  Graph --> DB
  Handler --> DB
  Jobs --> DB
  Graph -->|optional inference| ML[QuickML]
  Graph -->|authorized tools| Core
  Jobs --> Store[Private object storage]
```

| Component | Proposed operating model |
| --- | --- |
| LangGraph | Replace the development server and local `/app/.langgraph_api` volume with a production HTTP runtime listening on `$PORT` and a durable checkpointer. Verify thread, wait, stream and cancellation semantics before routing traffic. |
| Cloud Run service | Start testing with request-based billing, minimum 0, maximum 3 instances, concurrency 2 per instance, 2 vCPU and 4 GiB each. These are trial settings. Measure cold starts, peak memory and queue delay before resizing. No keep-warm pings. |
| Neon | Store tenant-scoped threads, checkpoints, events, approvals, jobs and usage. Use TLS, separate least-privilege roles, versioned schemas and compatible connection pooling. Budget connections across all services and overlapping revisions, reserving capacity for Core and maintenance. |
| Files | Keep temporary scratch space disposable. Inventory the existing local vault and mounted storage before moving any worker. Use private R2 or GCS objects near consumers, scoped short-lived links, checksums and retention policies. Keep ownership and object references in the database. |
| Zoho Catalyst | Offer QuickML through a model adapter after verifying model access, data policy and billing. AppSail is optional for short controlled transformations. Benchmark its idle bill separately before adoption. Run each task on one selected provider. |
| Other products | Preserve Pururupa's Firebase, Firestore and GCS boundaries. Evaluate a separate render job once a renderer exists. Keep Studio tools and approvals separate. Use NASVEN OIDC with PKCE for product login and separate client registrations. |

## What happens when a user returns

1. Core validates the session and workspace membership. Resolve the user and organization server-side. Authorize the thread and every referenced file. Internal calls use short-lived service identity with a restricted audience and invoker role. Preserve existing application authorization during transition.
2. Record an operation keyed by organization, thread and client request ID. Reject reuse with different input. Return the existing operation on retry. Acquire a per-thread writer lease with a monotonically increasing fencing token. Reject stale writes and conflicting versions.
3. Load the last committed checkpoint. Persist each completed step, its ordered event and the next pending action atomically or through a recoverable outbox. Never rely on container memory for history, queued work or OAuth refresh coordination. Replace process-local refresh locks with versioned token updates before scaling out.
4. A model may propose a tool. Core rechecks access and any required approval against the exact action and inputs. Persist the approval wait and release compute. Resume on the approval event. Use a unique operation key for every external effect. Reconcile ambiguous outcomes before retrying a send, charge or model call.
5. Reopen the same thread after a restart and replay authorized events after the last acknowledged cursor. Preserve existing wait and SSE responses. Support reconnection through compatible extensions. Introduce asynchronous acceptance on a separate documented endpoint with contract tests. Follow API versioning rules for breaking changes.

**Example.** A user requests a report and closes Cowork while approval is pending. No process waits for the user. Approval wakes a fresh instance, which reloads the checkpoint and schedules generation. Reopening Cowork shows the saved status and a newly authorized download link.

## Waking a service with no instances

- Keep the current Core dispatcher during the pilot. Its interval loop cannot wake a scaled-down container. Before moving Core, write the job and outbox record in the same transaction. Attempt authenticated task creation before the request ends. Schedule future work externally at its due time.
- Recover missed enqueues with a bounded external reconciliation schedule. Track oldest pending work and alert on overdue entries. Price these wake-ups and their effect on Neon suspension. A lower frequency increases recovery latency.
- Push only job identifiers. Recheck ownership and cancellation on execution. For bounded work acknowledge after durable completion. For long work record the execution reference before acknowledging launch. Reconcile uncertain launches and enforce a single execution lease in the worker. Persist progress and completion independently of the browser.
- Apply bounded retries with backoff and a failed-job review queue. Stop work at deadlines and propagate cancellation. Never depend on CPU after sending an HTTP response. A long open stream consumes billable time.

## Cost decision

A minimum of zero allows scale-down after inactivity. Google controls shutdown timing. A cold request may wait for startup and database resume. Keep a warm minimum only after measuring the latency benefit and approving its recurring cost.

For 1,000 non-overlapping 12-second requests at the trial size, request time alone represents 24,000 vCPU-seconds and 48,000 GiB-seconds. Add startup, shutdown, retries and jobs. Compare actual regional billing with the VPS invoice over the same traffic window, both before and after credits.

Track cost per completed workflow, cold and warm p95 latency, queue age, retries, database activity, object storage, network transfer, logging, secrets, scheduling and inference. Idle storage and subscriptions can still cost money. Set budget alerts and enforce tenant quotas, task dispatch limits, model token limits and a spending cutoff for optional work. Alerts and instance limits alone cannot cap the invoice.

## Release and rollback gates

1. **Inventory.** Map Oracle and AWS processes, local AI dependencies, disks, ingress, Caddy, tunnels, secrets, scheduled jobs and migration commands. Baseline current costs and latency. Agree on p95, recovery and spend thresholds before a paid test.
2. **Isolated pilot.** Use synthetic data and a separate database role. Test idle to zero, a cold request, bursts above six concurrent requests, interrupted streams, duplicate delivery, approval replay, cross-tenant denial, expired credentials and database outages. Require zero lost committed steps and zero duplicate external effects. Verify with a restore drill.
3. **Cowork canary after approval.** Keep existing threads pinned to Oracle until drained or migrated with a verified export and restore. Route new opt-in threads to one backend each. Never shadow real tool calls. On regressions stop new assignments, drain or pause work and route new threads back to Oracle. Resume existing threads only on a compatible checkpoint reader.
4. **Workers, then Core.** Move bounded workers individually. Before Core cutover replace interval dispatch, local storage and host-specific networking. Run migrations once under a lock outside application startup. Validate login, callbacks, API compatibility and rollback independently. Keep the existing host if total cost or reliability misses the agreed thresholds.
5. **Retirement requires separate approval.** Confirm no traffic, pending jobs, unique files or remaining host dependencies. Verify backups, restore, rollback window and owner sign-off. Check the next invoice for residual disks, addresses, snapshots and subscriptions.

References — [autoscaling](https://cloud.google.com/run/docs/about-instance-autoscaling), [minimum instances](https://cloud.google.com/run/docs/configuring/min-instances), [billing](https://cloud.google.com/run/docs/configuring/billing-settings), [task delivery](https://cloud.google.com/run/docs/triggering/using-tasks), [pricing](https://cloud.google.com/run/pricing).

## Workload decisions for the wider system

A request handler can scale down when a replacement can recover every acknowledged operation using durable records and an external trigger. Test by terminating a replica after accepting work and resuming on a different replica. Proposed destinations below apply after validation.

| Workload | What can stop | What must survive and how to test it |
| --- | --- | --- |
| NASVEN login, OTP and SSO | HTTP replicas between requests, subject to login latency | Keep identity, revocation, one-time codes, session expiry and abuse counters shared. Keep signing material in controlled secret storage. Redeem a code concurrently on two replicas and accept once. |
| Client work, settings and project APIs | CRUD handlers | Persist ownership, records and revision numbers in Neon. Reopen after restart and reject stale edits without losing the newer version. |
| Cowork chat and integrations | Graph between steps, tool workers during approval | Persist checkpoints, event cursors, selected Zoho organization and refresh coordination. Reconnect after interruption and verify one refresh and no repeated tool effect. |
| VartaLekh | Post APIs and review workers | Replace deferred review timers and process-local throttles in ai-review.service.ts with scheduled work keyed by post revision. Share newsletter rate limits and view deduplication. Restart after editing and verify only the current revision is reviewed. |
| Payments, subscriptions and webhooks | Signature verification and event processors after durable acceptance | Keep a unique provider event ledger and transactional entitlement changes. Replay duplicate and out-of-order events without double credit or stale access. |
| Astrology, reports and PDF generation | Bounded calculations and job containers | Record input version, job progress and output reference. Retry after upload and publish one result. |
| File uploads and exports | URL issuance, transformation and completion handlers | Store private objects, upload IDs and checksums externally. Resume interrupted multipart uploads and expire abandoned parts. |
| Telephony and streaming | LiveKit token issuance and callbacks between requests | Active media requires a reachable media service throughout the call. Test reconnect and renewed authorization. A live stream can keep compute billable. |
| Studio and Pururupa | Workspace APIs and per-run build or render workers | Preserve project snapshots, artifacts and job records in each product. Isolate untrusted builds from credentials. Recover the latest saved revision after worker loss. |

A cache such as Cowork's assistant lookup may stay in memory if it can be rebuilt safely. Request-local maps can remain local. Review process-wide locks, timers and counters wherever losing them changes security, billing or user-visible results.

## Service selection and dependencies

| Platform | Decision for this plan | When to retain or add |
| --- | --- | --- |
| AWS | Retain the current Core host through the pilot. | Inventory host dependencies before removal. Consider SQS with Lambda for an AWS-local event source. Avoid mirroring Cloud Tasks delivery for the same operation. |
| Cloudflare | Retain current frontend delivery and edge protections. | Use R2 when measured transfer cost and access patterns favor it. Replace host-bound tunnels before retiring their origin. |
| Google Cloud | Proposed pilot compute and wake-up path via Cloud Run, Tasks and Jobs. | Add Scheduler for recurring triggers only where needed. Prefer GCS for render inputs already in Google Cloud. |
| Zoho Catalyst | Optional inference and short processing. | Use QuickML after model validation. Add AppSail only for a distinct measured workload. Model downtime should leave ordinary login and saved projects usable. |
| Neon and Firebase | Retain existing data boundaries. | Neon holds NASVEN durable state. Keep Pururupa's existing Firebase services scoped to that product. Avoid a second writable master for the same records. |

Required capabilities are reachable ingress, central identity, durable storage with tested recovery, protected secrets and monitoring. Deferred work also needs reliable delivery that operates when application replicas are at zero. These capabilities can be managed externally. No requirement exists for a permanent application VM or a request to cross all providers. Keep a dedicated host for any unresolved local dependency until a replacement passes the same tests.

## Four-provider rollout and education pilot

**Planning constraint.** Target at most one continuously running VPS after migration, reserved for self-hosted LiveKit and its network dependencies. Existing production hosts remain until the release gates above pass. Keep NASVEN as the sole login authority. Pick one execution owner per job and one authoritative store per dataset.

| Provider | First trial | Acceptance test |
| --- | --- | --- |
| Cloudflare | Serve the existing UI, enforce edge rate limits and test private R2 downloads for exported reports. | Direct origin access cannot bypass authorization. A second tenant and an expired link cannot read the file. Use an authenticated download handler where a shareable signed URL is inappropriate. |
| Google Cloud | Run one Cowork graph on private Cloud Run at minimum zero. Use Cloud Tasks to resume deferred work and Cloud Run Jobs for long exports. | Terminate a replica during a synthetic task. Verify recovery, one published report, cold-start latency and eventual scale-down without keep-alive traffic. |
| Zoho Catalyst | Test QuickML with synthetic Hindi notes for a draft summary. Trial AppSail separately for a bounded report transformation if it reduces cost or latency. | Compare output quality, latency and cost per accepted draft. A timeout leaves the notes accessible and the draft retryable. Verify model and credit eligibility first. |
| AWS | Keep Core on its current host during testing. Trial an independent daily recovery check using EventBridge Scheduler and Lambda to validate a signed backup manifest in private S3. | Detect a missing or stale manifest. Use synthetic backups for a separate restore drill. Manifest freshness alone cannot prove recoverability. |

### First end-to-end test

1. A teacher signs in through NASVEN and submits fictional lesson notes in Cowork. Exclude student identities, recordings and credentials. Core authorizes the workspace and writes the request to Neon.
2. Cloud Run loads the checkpoint and requests a QuickML draft. The teacher can disconnect. Save the draft and release compute while waiting for approval.
3. On approval, generate a report once and deliver it through an authorized download. Check that a repeated approval creates no duplicate. Keep AWS recovery checks independent of the interactive flow.
4. Compare the result with the current VPS baseline. Collect cold and warm latency, recovery time, storage, outbound bytes by provider, retries, model usage, recurring fees and gross cost before credits. Reject extra provider hops without a measurable benefit. No paid experiment is authorized by this document.

### Classroom decision

For one teacher and one learner on voice with occasional board sharing, 2 × 60 minutes × 30 days = 3,600 participant minutes. The [LiveKit Build allowance](https://docs.livekit.io/home/cloud/quotas-and-limits/) of 5,000 leaves 1,400 for other WebRTC usage if there are no other consumers. Track the separate 50 GB downstream limit. Check the actual endpoint, account usage and current terms before relying on this option. The free quota is capped. A managed trial is optional and requires approval for third-party media processing.

For self-hosting, reserve the 2 vCPU, 2 GiB VPS for LiveKit, TLS, TURN and monitoring. Keep token issuance in Core and send media directly to the media endpoint. Test UDP, restrictive networks with TURN, reconnect, board sharing, bandwidth, packet loss and concurrent rooms. Keep recording and transcoding off this host. Document patching, restart procedures and a class interruption plan because the single host is a failure point. Moving the media host does not require a new NASVEN identity.

### Cost and access controls

Use separate test identities and scoped credentials per provider. Do not copy production secrets or lesson content across clouds for benchmarking. Keep existing secret management until a separate migration is approved. Before any paid test record a spend ceiling, maximum runs, owner and stop procedure. Treat free quotas as shared until confirmed. Compare the full month including data transfer and residual VPS charges before retiring or adding capacity.

## Configuration and access register

**Proposed bindings, no values provisioned.** [Rule 24](../rules/24-github-actions-secrets-mandatory.md) remains authoritative. Register new secret names before workflow references. Separate staging from production identities, resource names, quotas and credentials. Never grant a preview or PR workflow production access. GitHub secret values cannot be read back via the API. Use secure reissuance or rotation when an original value is unavailable.

| Stage | GitHub Actions variables (non-secret) | Credentials and minimum permissions |
| --- | --- | --- |
| Release control | NASVEN_RELEASE_DIRECTOR_ID | Director dispatch on main after approval. Production environment restricted to main. Check latest CI and review findings manually before merge. |
| Identity rehearsal | GCP_SECRETS_PROJECT_ID, GCP_WORKLOAD_IDENTITY_PROVIDER, GCP_SECRETS_SERVICE_ACCOUNT | Dedicated staging principal with workloadIdentityUser on the staging account and secretAccessor on one empty probe. No service account key file. |
| Compute | GCP_PROJECT_ID, GCP_DEPLOY_SERVICE_ACCOUNT, GCP_REGION, GCP_ARTIFACT_REGISTRY, GCP_RUNTIME_ENVIRONMENT | Separate deployer with run.developer on managed resources, artifactregistry.writer on one repository and iam.serviceAccountUser on selected runtime identities only. Provision resources separately. |
| Cowork | GCP_CLOUD_RUN_COWORK_SERVICE, GCP_CLOUD_RUN_CORE_SERVICE | Core invokes the private graph via run.invoker. Preserve COWORK_LANGGRAPH_SECRET on the legacy route. Use COWORK_DATABASE_URL with checkpoint schema privileges only. Establish AWS-to-GCP service federation or a trusted proxy before an AWS caller enters the pilot. |
| Background work | GCP_CLOUD_TASKS_QUEUE, GCP_CLOUD_RUN_WORKER_JOB | Core enqueues on one queue and may act as the designated task caller. Grant that caller run.invoker on its handler only. Handler may execute one job. Worker uses WORKER_DATABASE_URL. Reserve DATABASE_MIGRATION_URL for the migration identity. |
| Catalyst inference | CATALYST_PROJECT_ID, CATALYST_ENVIRONMENT, CATALYST_API_BASE_URL, ZOHO_ACCOUNTS_URL, QUICKML_ENDPOINT_URL, QUICKML_MODEL_ID, QUICKML_ENABLED | Existing CATALYST_AI_TOKEN presence only enables a simulated adapter. Confirm the real endpoint's documented scheme. Use either inference-only QUICKML_API_KEY or dedicated CATALYST_CLIENT_ID, CATALYST_CLIENT_SECRET and CATALYST_REFRESH_TOKEN if OAuth is required. No connector credentials. |
| Catalyst formatting | CATALYST_APPSAIL_URL, APPSAIL_ENABLED | Separate LESSON_FORMATTER_TOKEN for caller and formatter. Limit deployment access to the staging application. Verify the supported deploy credential before registering CATALYST_DEPLOY_TOKEN. |
| Cloudflare | STORAGE_DRIVER, R2_ENDPOINT | Preserve existing Rule 24 bindings for R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY. Restrict the pair to the target bucket. Keep CLOUDFLARE_API_TOKEN for deployment separate from data access. |
| AWS backup verification | AWS_REGION, AWS_DEPLOY_ROLE_ARN, AWS_BACKUP_BUCKET, AWS_BACKUP_VERIFY_FUNCTION, AWS_ALERT_TOPIC_ARN | GitHub OIDC restricted to repository and environment. Lambda reads only the designated S3 prefix and publishes to one SNS topic. Separate backup writer and restore identities. |
| Classroom | No new public values | Preserve existing LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET bindings. Only the room URL and room-scoped participant token reach the client. |

### Promotion checklist

1. Keep new provider flags off. Review changes to deployment policy before any cloud cutover. Require verified release controls before merging unrelated changes that could trigger VPS deployments.
2. Confirm actual endpoint region, data policy, supported model, cost ceiling and credential scope. Enable a single staging provider for synthetic input. Compare with the mock and revoke access to test denial. Restore the old routing on errors.
3. For storage, inventory the local vault, copy into a private staging bucket and verify object counts, checksums and tenant access. Quiesce writes for the final delta. Flip STORAGE_DRIVER only after restore testing. Preserve the local copy and reconcile any new objects before rolling back.
4. Promote by internal tenant, then 5%, 25%, 50% and 100% of eligible new sessions. Observe each stage for at least 24 hours with sufficient traffic. Stop immediately for data loss, unauthorized access or duplicate effects. Roll back sustained server errors above 1% for five minutes with adequate samples. Keep fallback capacity for at least seven stable days.
5. Track budgets at 50%, 75%, 90% and 100%. Notify, review, throttle optional processing and finally suspend optional paid work respectively. Preserve login, recovery and in-flight state. Record the tested image, rollback image, operator, cost, recovery results and final approvals.

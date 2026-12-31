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

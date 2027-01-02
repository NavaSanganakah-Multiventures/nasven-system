# Core API request-based Cloud Run rehearsal

**PARTIAL — isolated code/CI preparation only.** Production stays on its current approved VPS. This is not a deployment runbook and must not activate the deprecated historical Cloud Run scripts.

The Director's 1 January direction is a request-based Core API with minimum instances zero; independent managed services will follow. Preserve the Hono routes, NASVEN OIDC, tenant/session/entitlement and Neon source of truth. Proposed staging settings: 1 vCPU, 1 GiB, concurrency 10, maximum 3 instances, 60s timeout, request-based billing, minimum 0. Test measurements determine final values.

Use the existing Node entrypoint with `PLATFORM=cloud-run`, `RUNTIME=node-vps` and platform-assigned `PORT`. The scheduler adapter deliberately starts no local timer in this mode; the internal HTTP tick is guarded by a verified Google OIDC token from the scheduler service account (`SCHEDULER_AUTH=oidc` with an exact audience and service account). An unset or unknown `SCHEDULER_AUTH` denies every call, and secret mode is refused on Cloud Run. Two Cloud Scheduler jobs are defined (paused, not deployed) in `infrastructure/gcp/scheduler-runbook.md`. Existing VPS timer and Workers mode remain unchanged. The target managed scheduler/queue must use scoped service identity, durable job/lease/recovery and no duplicate scheduling before any actual traffic cutover. Do not enable the timer and external dispatch simultaneously.

CI tests select all three modes and run the actual Core HTTP entry point on an assigned loopback test port with non-production mock database, an empty temporary working directory, absolute source/loader paths and no inherited cloud credentials or checkout `.env`. Check /live, missing-secret denial and absence of an interval. The existing scheduler endpoint suite checks the positive authenticated fixture. This is not actual container deployment, live DB recovery or security/load proof.

Before staging provisioning: separate Director approval, reconcile rules and WIF/Secret Manager access, private synthetic DB roles/data, object storage, managed scheduler and bounded jobs, shared rate limits, supported runtime image, auth/route/paid-flow tests, backup restore, rollback. Keep required CI and review gates. No production changes in this PR.

Rollback: revert this branch's adapter selection and tests. Current VPS remains on its same Node timer; no live resources or stored data are changed.

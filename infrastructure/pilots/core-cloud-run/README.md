# Core API Cloud Run staging specification (#953 / #946)

**PLANNED / not deployable.** This directory is a request-based staging design for the complete Core API process, not a cloud deployment or provider configuration. The JSON template uses deliberately invalid unresolved placeholders. Do not apply it, add a deployment workflow, create secrets/IAM/resources, or run historical `infrastructure/cloud-run/` scripts. Rule 05/18 amendment #960 and separate Director approvals must be in effect first.

## Current source and required changes

- Root Dockerfile builds the same Hono Core from `server.ts`, pins the Graha Laghava source, uses Node 20 and tsx. Existing Node 22 migration/dependency PRs #900/#898 need separate review; verify supported, reproducible image and rootless execution, SBOM/security scan, no embedded .env or secrets (inspect actual image, not just .dockerignore). Build from exact approved main SHA and immutable registry digest; never use a mutable latest tag or embed runtime secrets in image/build args.
- App reads Cloud Run PORT and serves `/live` without database I/O; use it for startup only. `/health` probes the actual Neon backend; require authenticated health after deploy from an internal caller. Production mode is required so dev OTP and mock fallback do not weaken security. #956 must be merged and verified for the external scheduler; #957 is prototype only, not yet shared ingress quota; #959 is retired outbox only, not a durable live-job solution.
- Existing `STORAGE_DRIVER=r2` chooses R2 on Node. Use isolated staging objects and credentials; prove private object access, tenant/owner scope, restart persistence and restore. The old local disk vault is not durable on Cloud Run. No production DB URL, JWT/OIDC keys, R2 bucket or provider credentials.
- Source has production-default URLs and host operations in system/hosting routes. Explicit stage URLs, origins, secret refs, verified admin perimeter, and safe failure of VPS-only routes and unconfigured provider calls are prerequisites, not proven by this template. Placeholder .invalid destinations are intentionally nonfunctional; verify all optional integrations cannot contact production by default. Do not enable payments, SMTP, AI, FCM, LiveKit and worker external effects until test-mode isolation verified. Do not create mock production credentials to satisfy startup.
- All existing Core routes must remain compatible; no alternative login or second main database. Stage uses separate PostgreSQL with disposable synthetic tenants and additive schema, no startup migration; controlled migration job with restore proof. DB pool 5 per instance as initial bound (15 at 3, plus migration/overlap/replacement allowance). Measure actual Neon connections and cost; max instances is not an absolute cost guarantee.

## Proposed private service and credentials

The template specifies 1 vCPU, 1 GiB, concurrency 10, timeout 60s, min 0, service/revision max 3, request-based CPU throttling, no startup boost, internal ingress, enabled IAM invoker checks, and port 3000. No public IAM binding or custom domain. Rendered image, project, identity and pinned secret versions must be separately validated and approved. The staging GitHub deployer, runtime, and caller identities are distinct, least privilege; staging probe identity cannot deploy. WIF must restrict immutable repo/owner IDs, main, staging subject, workflow identity and event. Deny other refs/workflows and no `allUsers` or `allAuthenticatedUsers` invoker grant (including inherited roles). A private IAM token alone does not give NASVEN application authorization; for application Bearer JWT use separate `X-Serverless-Authorization` Google identity token. Test using an approved internal caller in the same project/network; public GitHub hosted runners are not assumed to reach internal ingress.

Names in template reflect actual env getters (not confirmed Google secret resources). Rule 24 currently keeps GitHub secrets authoritative. Do not create any secret or copy values until approved Secret Manager pilot, role bindings and cutover strategy. Use staged names/versions and never echo values. Project/region, Artifact Registry, network, service/identity names and budgets are **unverified**. Candidate project `nasven`, region `asia-south1`; verify actual eligibility, WIF role and stage isolation before any spend.

## Non-executing checklist before real staging

1. Named approvals and all CI, migration history and current base green for #956/#957/#959/#960; review later shared quota activation and host-only routes separately. Reproducible scan and restore, seed disposable stage schema, config registry, approved budget and cost estimate; no provider duplicates.
2. Verify staging-only WIF probe and independent deployer/identity restrictions; stage data resources and least-privilege secret bindings after explicit approval. Do not route public traffic.
3. Render a new service specification from reviewed actual resources (no placeholders), independently validate its isolation, request billing, IAM, quotas and image digest, then seek explicit staging deployment authorization. This template has no deploy command/workflow.
4. Smoke actual `/live`, `/health`, OIDC discovery, login/session refresh, tenant/RBAC, deterministic kundli, report access and synthetic payment/webhook signatures. Verify both platform IAM rejection and app auth rejection. Test no real emails, payment or AI calls; no production DNS/callbacks. Restart/retry and two replicas must share state/rate limit, not duplicate actions or rely on background CPU. Scheduler/Cloud Tasks internal ingress may use same-project default run.app URL and scoped IAM identity; current cron path also needs X-Internal-Secret, so use an authenticated bounded trigger design with protected runtime access, not a plaintext scheduler header. Do not activate recurrent work before durable state and idempotency proof.
5. Validate logging redaction, latency, cold start, quota and budget; measure actual cost without credits. Canary and production approval follow separately only after the master plan's restore and monitoring gates. Rollback staging: stop caller/traffic, retain evidence, revoke staged grants and retire resources only with explicit cleanup authorization. Current VPS remains unchanged.

Google documentation (reviewed): [billing](https://docs.cloud.google.com/run/docs/configuring/billing-settings), [YAML schema](https://docs.cloud.google.com/run/docs/reference/yaml/v1), [internal ingress](https://docs.cloud.google.com/run/docs/securing/ingress), [IAM](https://docs.cloud.google.com/run/docs/securing/managing-access), [service identity tokens](https://docs.cloud.google.com/run/docs/authenticating/service-to-service), [secret references](https://docs.cloud.google.com/run/docs/configuring/services/secrets).

Local offline contract: `node --test infrastructure/pilots/core-cloud-run/staging-template.test.mjs`. It checks this intentionally blocked design, not GCP configuration or authorization.

## Offline checks and staging prerequisites

- Cloud Run injects the reserved PORT from containerPort (3000). Keep the
  startup probe on that same port. Never supply PORT via the environment list.
- RUNTIME=node-vps selects Node adapters. Require #956 in the exact image
  and PLATFORM=cloud-run to select externally driven scheduling. Prove no
  replica timer starts and test an authenticated external tick before traffic.
- Leave METRICS_TOKEN unset. No remote token scrape is planned. Use platform
  logs and metrics and confirm a non-loopback unauthenticated scrape fails.
- Before rendering, reject an empty, unresolved or invalid ADMIN_ALLOWED_IPS
  substitution. Verify each approved address against the application IP guard
  and test denial from an unapproved client. No renderer ships in this PR.
- The 60-second budget covers entitlement lookup only. Exercise paid and
  unpaid synthetic sessions within it. Long report generation belongs in
  separate work with its own deadline. Do not extend the synchronous route.
- CI runs the template tests offline. They do not demonstrate live readiness.

**HOLD until #956 and #963 are both merged.** Before substitution run
`node infrastructure/pilots/core-cloud-run/check-prerequisites.mjs` on the
candidate checkout with the proposed ADMIN_ALLOWED_IPS supplied privately.
Stop on failure. This source check cannot prove image behavior. The isolated
HTTP scheduler rehearsal and the startup rejection tests must also pass.

Staging deliberately requires literal IPs or CIDR under #963. Convert legacy IPv4 wildcards such as `103.21.*` to an approved equivalent CIDR before validation. Source checks catch drift only. Require runtime tests of the rendered revision before traffic.

# Deployment Portability — VPS Docker backend, Cloudflare Worker frontends

> Planned architecture for review — [Stateless compute and resumable workflows](../plan/stateless-compute.md). **Current state (2027-01-02):** production traffic is still served by the VPS. The Core API is deployed and smoke-tested on Cloud Run (**Tested**); cutover is not approved. Authoritative per-service status: [Service Map](SERVICE-MAP.md).

**Status:** **IMPLEMENTED** repository deployment topology; host migration to other providers is **PLANNED** / experimental, not an active production route.

The [Master Constitution](../rules/00-SAMVIDHAN.md) and [Rule 18](../rules/18-runtime-portability.md) require a portable codebase and provider boundaries, not a separate code fork. The current production contract is defined by [Rule 05](../rules/05-deployment.md).

| Host | Repository status | Runtime and entry point |
|---|---|---|
| Own Linux VPS | Last known production backend (traffic location UNVERIFIED today, see SERVICE-MAP §1) and rollback target; not a permanent requirement (Rule 05 §2.2) | Docker Compose, `node-vps`, `backend/services/core-api/src/server.ts` |
| Oracle VPS (Cowork LangGraph) | Separately deployed Cowork component | LangGraph service, `backend/services/heavy-worker/langgraph_cowork` |
| Google Cloud Run | Core API `nasven-core-api` deployed and smoke-tested (**Tested**) via `deploy-core-cloud-run.yml`; no production traffic. ~~Historical experiment; no production deploy~~ superseded 2027-01-02 | Production target after Director-approved cutover (Rule 05 §2.2); heavy work and Jobs also Cloud Run |
| Zoho Catalyst AppSail / QuickML | Not in production | AppSail only for tasks that pass the service-map criteria and Director approval; QuickML behind a default-OFF flag with Gemini fallback ([Service Map](SERVICE-MAP.md) §2) |
| Cloudflare Workers | Production frontend target; backend adapter retired | OpenNext / static-assets frontend Workers; backend `worker.ts` retained for portability |

Cloudflare Pages and VPS-hosted frontends are prohibited by Rule 05. ~~No backend Cloud Run or backend Worker deployment workflow is present in the current CI topology.~~ **Superseded 2027-01-02:** the one reviewed Core API Cloud Run workflow is [deploy-core-cloud-run.yml](../.github/workflows/deploy-core-cloud-run.yml); **Amended 2027-01-02:** Cloud Run deploy workflows are an exact allowlist (Core API, and the heavy-worker workflow named in Rule 05 §4.6 once #977 merges); any other Cloud Run deploy workflow and any backend Worker deploy workflow fail `check-frontend-topology.ts`.

## 1. Active runtime contract

- [Docker Compose](../docker-compose.yml) defines `api`, `heavy-worker`, `migrate`, `caddy` and `cloudflared`. The one-shot migration container and API use external Neon PostgreSQL through `DATABASE_URL`; any optional local database profile is not production.
- API runtime is `node-vps`; ordinary Compose traffic reaches the heavy worker on the internal service network.
- Cowork LangGraph is packaged separately from the general Python heavy worker. Its dedicated [deployment workflow](../.github/workflows/deploy-cowork.yml) deploys the component to an Oracle VPS and verifies the Core API link. This does not move the general Core API, storage or database to Oracle.
- Storage defaults to the mounted local vault (`STORAGE_DRIVER=local`, `STORAGE_VAULT_PATH`). The Node R2 adapter is code-supported and optional (`STORAGE_DRIVER=r2`), not proof of a configured or active production R2 media store. See [storage API](../backend/docs/storage.md).
- **PLANNED** [Google Secret Manager delivery](SECRET-MANAGER-MIGRATION.md) changes credential sourcing independently of hosting. Keep the VPS, Neon connection and Worker frontend boundaries unchanged. Review both deployment and standalone sync before migrating any credential.
- Host-only processes, backups and the native Python PDF worker remain subject to the approved infrastructure and recovery rules. Provider-specific secret values are managed outside documentation under Rule 24.

## 2. Deployments and verification

Backend production configuration is [deploy-vps.yml](../.github/workflows/deploy-vps.yml) and the [Docker runbook](docker/README.md), not a PM2 start or legacy Cloud Run migration command. The Core API Cloud Run deploy is `deploy-core-cloud-run.yml`; the VPS path is the rollback path gated by `VPS_DEPLOY_ENABLED` (Rule 24, Rule 05 §2.2). Production deploys only from main under Rule 05, with health checks.

Frontends follow [the frontend deployment contract](../docs/frontend-deploy.md), including isolated PR previews. The [topology guard](../backend/scripts/ci/check-frontend-topology.ts) verifies the repository's approved deployment routes.

Dated deployment evidence: on 26 December 2026, the [Cowork LangGraph deployment](https://github.com/NavaSanganakah-Multiventures/nasven-system/actions/runs/51904258979) on main commit `31bd284dd7c08e74ff53376b9d8e7646399b7829` reported both its service deployment and Core API link jobs successful. That is a release-specific result, not proof of model entitlement, live responses or sustained service health.

A current config or committed workflow is not proof that all production domains or integrations are healthy. Verify per-release CI and deployment evidence. No production deployment or DNS change is authorized by this document.

## 3. Historical Cloud Run Track A (superseded by the Core API runbook, 2027-01-02)

The current Core API Cloud Run procedure is [infrastructure/gcp/README.md](gcp/README.md). Track A below is historical only.

The [Cloud Run Track A runbook](cloud-run/README.md) is retained as a historical engineering experiment, not a live operating procedure. Its GCS mount, region and cost assumptions, commands, deployment sequence and migration plan require fresh assessment before any future isolated staging use. A future environment must preserve the runtime and adapter boundary and satisfy the current security, secret, deployment and cost/approval rules.

The backend Worker adapter is retained for portability only. Re-enabling a production host, adding a deploy workflow, migrating storage or moving traffic requires an explicitly approved plan under the constitution. R2 is opt-in; backup use of R2 does not prove the live media driver.

# Module Guide: NASVEN Cowork (`cowork`)

**Scope:** NASVEN AI-assisted workbench web app, distinct from unrelated product modules. **IMPLEMENTED (code presence):** conversation workspace and provider/integration panels, Core API boundary and declared Cowork test/CI wiring. **PARTIAL:** full agent reliability, supported workflows, model behavior, integration availability and production readiness require independent evaluation; no claim of autonomous completion, every-provider availability or general coding-agent parity.

## Source boundaries

- [Workspace page](app/page.tsx) presents conversations, composer and status. [AI providers panel](components/AiProvidersPanel.tsx) and [integrations panel](components/IntegrationsPanel.tsx) expose configuration views; their presence does not prove a provider or connected service is available.
- [Core API client](lib/api-client.ts) is the web service boundary. [Cowork backend module](../../../backend/services/core-api/src/modules/cowork/cowork.routes.ts) and [Cowork graph configuration](../../../backend/services/heavy-worker/langgraph_cowork/langgraph.json) exist in the repository. Keep runtime and authority on the server side; frontend status is not proof that a run or external action completed.
- **PARTIAL:** URL-based integration validation, document imports and MCP OAuth metadata/token requests use a DNS-pinned HTTPS transport on the production Node/VPS runtime. The retained Workers backend runtime cannot resolve named integration URLs and rejects these remote operations until it can provide equivalent DNS pinning and TLS identity; it never falls back to an unpinned fetch.
- **PARTIAL:** Remote MCP Streamable HTTP calls use the same pinned transport; literal loopback HTTP remains available for local MCP servers. Legacy MCP SSE still uses its own transport and needs separate security review.
- [AI provider documentation](../../../backend/docs/ai-providers.md) is a related source contract. Keep tested capability, research hypothesis and roadmap separate. Human review, consent, data minimization, and accurate outcome reporting remain the design principles under [Rule 08](../../../rules/08-ai-governance.md), [Rule 20](../../../rules/20-corporate-compliance-and-vedic-iks.md), and [Rule 25](../../../rules/25-ui-design-system.md). Do not introduce hidden autonomous actions, production access, or cross-module dependencies.

## Local verification

From the app directory:

```bash
npm ci --legacy-peer-deps
npx tsc --noEmit
npm run lint
npm run build
npm run dev
```

[package.json](package.json) defines local development port 3105, build/start/lint. The repository contains [provider tests](lib/ai-providers.test.ts), [integration tests](lib/integrations.test.ts), and [Cowork backend tests](../../../backend/tests/test-cowork.ts); root `package.json` declares `test:cowork` and `ci:check-cowork-guards`. Their presence is not evidence of a current passing run. Verify current CI/test results and use isolated synthetic data and mocked integrations where needed. No credentials or live operations are required for this guide.

## Runtime and release

[Hostname map](../../../scripts/frontend/hostname-for.sh) configures `cowork.nasven.com`. [OpenNext frontend deployment](../../../.github/workflows/deploy-frontend.yml) packages the web app as Worker independently of the backend graph runtime. [CI](../../../.github/workflows/ci.yml) defines a dedicated Cowork build/typecheck/lint job; [affected checks](../../../.github/workflows/frontend-checks.yml) independently validate selected frontend changes. Required CI and reviewed Director-authorized PR are release policy; confirm actual evidence separately. No live deployment or runtime validation is implied.

Remaining evidence: supported user workflows and benchmark/evaluation criteria, model/integration capability matrix with dated results, isolated end-to-end verification and production operational status.

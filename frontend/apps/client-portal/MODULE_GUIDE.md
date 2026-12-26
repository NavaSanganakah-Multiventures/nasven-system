# Module Guide: Client Portal (`client-portal`)

**Scope:** Client-facing website project status workspace, not the retired legacy Portal SaaS module. **IMPLEMENTED (source contract):** current project status UI and API integration files exist. **PARTIAL:** actual client workflow, operational actions and release state need independent verification.

## Current module boundary

- [Application page](app/page.tsx) presents the client's website project status and selected project detail. [API client](lib/api.ts) and [labels](lib/labels.ts) support this workspace.
- Current backend ownership is the Core API [client-work portal module](../../../backend/services/core-api/src/modules/client-work/client-work.portal.routes.ts). [Historical Portal documentation](../../../backend/docs/portal.md) names this successor at the top; the old module below that header is explicitly retired and must not be used as the current API contract.
- Project data and permission decisions belong to the backend; do not regard a frontend status or available control as proof of operational success. Do not claim active provisioning, integration or deployment merely because a UI control exists.
- Follow the [Rule 20](../../../rules/20-corporate-compliance-and-vedic-iks.md) lifecycle boundary and [Rule 25](../../../rules/25-ui-design-system.md) workspace design. This guide does not re-enable retired SaaS modules.

## Local verification

From this app directory:

```bash
npm ci --legacy-peer-deps
npx tsc --noEmit
npm run build
npm run dev
```

[package.json](package.json) uses local development port 3116. `npm start` is a local smoke test. Functional project checks must use isolated synthetic records, not client projects, connected services or production credentials.

**Known verification blocker (audited main):** the manifest declares `npm run lint`, but the app-local ESLint dependencies/configuration are absent. Affected frontend CI run 51642152107 reproduced “eslint: not found”; typecheck succeeded and the subsequent build step was skipped. Lint remains a required check, not an optional or passing result. Resolve the separate toolchain/lint work and rerun affected CI before release; do not bypass the failed check.

## Runtime and release

[Hostname map](../../../scripts/frontend/hostname-for.sh) configures `client.nasven.com`; [Next config](next.config.ts) and [OpenNext deployment workflow](../../../.github/workflows/deploy-frontend.yml) provide Worker packaging. [Affected frontend checks](../../../.github/workflows/frontend-checks.yml) run type/lint/build for selected changes. Review required CI, the Director-authorized PR and independent operational evidence before any release; no production deployment or live service verification follows from these docs.

Remaining evidence: current project status contract, synthetic end-to-end UI/API checks, lifecycle and integration support explicitly validated, dated release confirmation.

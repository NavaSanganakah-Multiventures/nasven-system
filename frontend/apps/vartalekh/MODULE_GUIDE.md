# Module Guide: VartaLekh (`vartalekh`)

**Scope:** Digital publishing and editorial workspace, including public reading and author/dashboard surfaces. **IMPLEMENTED (source contract):** public pages, dashboard pages and API client are present. **PARTIAL:** author onboarding, publication/approval, delivery and production release require current independent verification.

## Web and backend boundary

- [Home](app/page.tsx), [public article route](app/%5Busername%5D/%5Bcategory%5D/%5Bslug%5D/page.tsx), [dashboard](app/dashboard/page.tsx), [write page](app/dashboard/write/page.tsx) and [posts page](app/dashboard/posts/page.tsx) are source evidence for public/editorial UI.
- [Login](app/login/page.tsx), [register](app/register/page.tsx) and [forgot-password](app/forgot-password/page.tsx) are account-flow entry/redirect pages; account credentials are handled by the central identity service, not local forms.
- [API client](lib/api-client.ts) is the frontend integration boundary. [VartaLekh backend contract](../../../backend/docs/vartalekh.md) and the app [README](README.md) are related documentation. A UI role or status label is not proof that backend authorization or publication occurred.
- Follow [Rule 20](../../../rules/20-corporate-compliance-and-vedic-iks.md) and [Rule 25](../../../rules/25-ui-design-system.md). Keep product capabilities and their actual evidence distinct; do not assert real-time delivery, moderation coverage or integration operation from route names alone.

## Local verification

From the app directory:

```bash
npm ci --legacy-peer-deps
npm run typecheck
npm run lint
npm run build
npm run dev
```

[package.json](package.json) has an explicit typecheck script and local development/start on port 3112. Configure the test environment according to the README; use synthetic authors/articles, not production accounts or publishing actions.

## Runtime and release

[Hostname map](../../../scripts/frontend/hostname-for.sh) configures `vartalekh.in` and `www.vartalekh.in`; [Next config](next.config.ts) and [OpenNext workflow](../../../.github/workflows/deploy-frontend.yml) provide Worker packaging. [Affected frontend checks](../../../.github/workflows/frontend-checks.yml) validate selected changes. Required CI, reviewed PR and Director-authorized merge are policy; verify actual release evidence separately.

Remaining evidence: publish/edit lifecycle, isolated user/author/editor checks, current backend contract and dated operational confirmation.

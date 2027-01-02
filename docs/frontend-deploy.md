# Frontends on Cloudflare Workers

**Status:** **IMPLEMENTED** in the repository (deployment workflows and topology guard). Runtime availability for an individual deployment still requires its own build, review and release evidence.

The approved topology is [Rule 05 §4](../rules/05-deployment.md#4-frontend-deploys) and the [Master Constitution](../rules/00-SAMVIDHAN.md). Every frontend is built and served as a Cloudflare Worker, never Cloudflare Pages or a VPS process. The VPS is reserved for the Docker Compose backend.

## What deploys

- Next.js apps under `frontend/apps/` use OpenNext (`@opennextjs/cloudflare`) on Workers, including `nasven-site`. Static-export output is not supported by the automatic Next.js deploy matrix.
- The Vite/static `acharypdt-site` has a dedicated [static-assets Worker workflow](../.github/workflows/deploy-acharypdt-worker.yml).
- The [topology guard](../backend/scripts/ci/check-frontend-topology.ts) checks app configurations and automatic deploy paths, and disallows Cloudflare Pages, backend Cloudflare Worker deploy workflows, and any Cloud Run deploy workflow that is not on the exact allowlist in Rule 05 §4.6.

Do not infer that a historical list of apps is current. The production matrix derives its app list from the repository; retired modules are not reinstated.

## Build and review workflow

[Frontend deployment](../.github/workflows/deploy-frontend.yml) is configured for relevant pushes to `main` and manual dispatch. It builds the affected Next.js apps; manual dispatch supports a named app or all, and a dry-run flag. App source remains standard Next.js.

The workflow installs OpenNext and Wrangler without adding them to the app manifest, copies the shared configuration, builds the Worker and deploys only through the approved production release route.

[Frontend preview](../.github/workflows/deploy-frontend-preview.yml) runs on PRs as defined in the workflow. The preview is isolated from custom production domains, and website reviews take place there before merge. A preview or successful build alone does not establish production deployment.

## Shared configuration

The [Worker template](../frontend/cloudflare/wrangler.template.jsonc) is expanded at build time into a per-app Wrangler configuration. Each Worker is named `nasven-web-<app>`. The app-specific API origin and custom-domain configuration come from the approved workflow and template, not a VPS frontend fallback.

See [deployment portability](../infrastructure/DEPLOYMENT-PORTABILITY.md) for the backend and storage contract. This supersedes the historical November 2026 manual pilot description; no DNS or deployment changes are performed by this documentation.

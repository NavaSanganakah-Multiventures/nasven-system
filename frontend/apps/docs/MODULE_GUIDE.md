# Module Guide: NASVEN Docs Portal (`docs`)

**Scope:** Public developer/documentation portal, Shastra Docs Shell under [Rule 25](../../../rules/25-ui-design-system.md). **IMPLEMENTED (code contract):** this app renders and indexes repository Markdown. **PARTIAL (verification):** this guide does not certify the accuracy, current lifecycle status or public suitability of each underlying document, or production availability.

## Canonical content boundary

- Source: [backend/docs](../../../backend/docs/index.md). Edit those Markdown files to change the published documentation; do not maintain a separate handwritten content copy in this app.
- [next.config.ts](next.config.ts) mirrors source Markdown into generated `content/docs/` at config load so the Fumadocs compiler can resolve project-local files. [.gitignore](.gitignore) excludes the generated content and build artifacts. Do not store authored work or credentials in generated content.
- [lib/source.ts](lib/source.ts) defines the Fumadocs collection at `/docs`, and the [docs layout](app/docs/layout.tsx) uses the source page tree.
- Lifecycle labels in Markdown distinguish historical/retired contracts from current ones; a label is not a publication filter. Review every published document for intended audience and accuracy. Do not publish internal or sensitive content merely because it exists in the repository. Follow the constitutional source/claim and confidentiality rules.

## Public route contract (source evidence)

| Surface | Code evidence and behavior |
| --- | --- |
| Root `/` | [app/page.tsx](app/page.tsx) redirects to `/docs`. |
| Docs index and document pages | [Optional catch-all page](app/docs/%5B%5B...slug%5D%5D/page.tsx) resolves source slugs, loads compiled Markdown/metadata, generates static params and uses not-found for an absent page. |
| Full-text search | [Search route](app/api/search/route.ts) uses Fumadocs source collection; the docs UI exposes Ctrl+K. |

No product runtime/admin feature is implemented by the docs navigation itself.

## Local verification

Node 22 is selected by the dedicated CI job. From this app directory:

```bash
npm ci --legacy-peer-deps
npx tsc --noEmit
npm run lint
npm run build
npm run dev
```

The dev script starts Next.js using webpack on local port 3106. Alternatively, `npm start` smoke-tests the built app. The generated content is recreated during config load; the canonical backend Markdown must be present in the checkout.

## Packaging and release

- [package.json](package.json) declares Next.js 16, Fumadocs, and shared `@nasven/ui`. [Hostname mapping](../../../scripts/frontend/hostname-for.sh) configures `docs.nasven.com`. The app is packaged with the shared OpenNext Cloudflare Worker [deployment workflow](../../../.github/workflows/deploy-frontend.yml); do not serve frontend on the VPS.
- [Affected frontend selector](../../../scripts/frontend/affected-apps.mjs) routes backend Markdown edits to Docs; [CI](../../../.github/workflows/ci.yml) defines a dedicated Docs Portal build, TypeScript and lint job; [affected checks](../../../.github/workflows/frontend-checks.yml) validate the selected web apps.
- Mandatory policy remains reviewed PR, required green CI and Director-authorized merge. Independently verify actual workflow results and release state; this guide does not assert branch-protection configuration, independent production deployment approval, or live content freshness.
- [Phase 0 evidence matrix](../../../docs/audits/phase-0-module-documentation-mapping.md) tracks module-to-documentation work. A successful portal build does not prove that every described API is implemented.

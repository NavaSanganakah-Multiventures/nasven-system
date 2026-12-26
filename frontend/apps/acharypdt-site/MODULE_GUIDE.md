# Module Guide: Acharya Pandit Dheerendra Tripathi Website (`acharypdt-site`)

**Scope:** Public Acharya site and consultation-information/booking interface. **IMPLEMENTED (source contract):** Vite/React pages and consultation integration code are present. **PARTIAL:** actual appointment creation, calendar consistency, delivery and production release require isolated tests and live-release evidence separately.

## App boundary

- Vite SPA entry: [src/main.tsx](src/main.tsx), [src/App.tsx](src/App.tsx). Public [Home](src/pages/Home.tsx), [About](src/pages/AboutPage.tsx), [Services](src/pages/ServicesPage.tsx), [Booking](src/pages/BookingPage.tsx) and [Contact](src/pages/ContactPage.tsx) pages.
- [Consultation client](src/lib/consultations.ts) is the integration boundary to the centrally managed consultation service; [astrology backend documentation](../../../backend/docs/astrology.md) is the related contract. A local UI confirmation is not independent proof of an appointment or its delivery. No live appointment creation is needed for ordinary local UI testing.
- Preserve educational, interpretive and research framing; no deterministic guarantees or unsupported scientific claims. Follow [Rule 20](../../../rules/20-corporate-compliance-and-vedic-iks.md) and [Rule 25](../../../rules/25-ui-design-system.md). The [README](README.md) remains the public-site overview.

## Local verification

From the app directory:

```bash
npm ci --legacy-peer-deps
npm run lint
npm run build
npm run preview
```

[package.json](package.json) defines lint as `tsc --noEmit`; `npm run dev` uses [Vite config](vite.config.ts) local port 3000; build emits `dist/`. Establish a separate isolated API/test fixture as needed, not live consultations or credentials.

**Known verification blocker:** Current affected frontend CI on the audited documentation baseline (51642377240) fails TypeScript before the lint/build steps due to an existing component typing issue; separate PR #780 addresses that issue. Do not claim this local verification passes until the actual combined code has been checked.

## Runtime and release

[wrangler.jsonc](wrangler.jsonc) and [Acharypdt Worker workflow](../../../.github/workflows/deploy-acharypdt-worker.yml) identify a static-assets Worker with SPA fallback and configured host `www.acharypdt.com`. This Vite app has a separate production packaging workflow from the shared Next/OpenNext apps. [Affected frontend checks](../../../.github/workflows/frontend-checks.yml) include the static app when selected. Required green CI and reviewed, Director-authorized PR are release policy; verify actual evidence separately. No production operation is certified here.

# NavaSanganakah Multiventures — Official Website

Official corporate website of **NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED**, built with Next.js 16 (App Router), React 19, Tailwind CSS 4 and TypeScript. NASVEN's approved direction is original AI and deep-technology research, engineering and product development, with Vedic Science and Indian Knowledge Systems as a continuing research pillar. Public claims follow Rules 00 and 20; research aims are not shipped-feature guarantees.

## Local development

- Node.js 20.9+ (Node 22 for the Worker deployment workflow); npm.
- From this app directory:

```bash
npm ci --legacy-peer-deps
npm run dev
npm run typecheck
npm run lint
npm run build
```

The standalone Next build can be smoke-tested locally with `npm start`. This is a local Node entrypoint, not the production deployment method. `APP_URL` is an optional canonical site origin; the default is `https://www.navasanganakah.com`. See [site origin](lib/site.ts).

## Production packaging

The corporate site is a Cloudflare Worker packaged with OpenNext, not a frontend PM2, systemd, nginx or Caddy service on the VPS. The standalone output is an intermediate build format. Both apex and www are configured as Worker custom domains; [Next redirects](next.config.ts) send the apex to www.

The canonical workflow is [Deploy Frontends to Cloudflare](../../../.github/workflows/deploy-frontend.yml); [hostname mapping](../../../scripts/frontend/hostname-for.sh) supplies both domains. [Affected frontend checks](../../../.github/workflows/frontend-checks.yml) and the dedicated frontend-site CI job provide independent validation evidence. Repository policy requires reviewed PRs, green required CI and Director-authorized merge; the deployment workflow is not itself a separate enforcement gate for those CI jobs. Its success alone is not evidence that review and all CI passed. Branch-protection settings require independent operator verification. [Deployment guide](../../../docs/frontend-deploy.md) describes the repo-wide frontend policy. Do not use the historic VPS frontend runbook.

## Implemented web wiring (code evidence, not a live uptime claim)

- Bilingual public and legal pages: `app/[lang]/`, legal registry in `lib/legal/registry.ts`.
- Contact form: [page-client.tsx](app/%5Blang%5D/page-client.tsx) submits to the Core API public inquiry endpoint `POST /api/v1/public/inquiry`; see [Public API](../../../backend/docs/public.md). No live inquiry is needed to validate this documentation.
- The homepage AI interaction directs visitors to the signed-in NASVEN product. It does **not** generate a result through a public app-local AI endpoint. The former `/api/contact`, `/api/ai/generate` and `/api/health` routes are not present in this app at the audited baseline. Do not describe them or the former SMTP/Gemini settings as required frontend runtime configuration.

See [MODULE_GUIDE.md](MODULE_GUIDE.md) for legal-page sources, local verification and runtime boundaries.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Next standalone build and asset preparation |
| `npm start` | Local standalone smoke test |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate route types and TypeScript check |
| `npm run clean` | Remove local `.next` output |

Fonts are bundled under `public/fonts/`. Existing legacy start/build artifacts do not authorize a production VPS frontend deployment.

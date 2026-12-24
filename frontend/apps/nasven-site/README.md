# NASVEN official website

Public brand and corporate portal for NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED. Its documented shell is **Sovereign Portal**; see [MODULE_GUIDE.md](MODULE_GUIDE.md) and [the design system](../../DESIGN.md).

## Stack and production route

- Next.js 15 App Router, React 19, Tailwind CSS 4, Motion and shared `@nasven/ui`.
- OpenNext packages the app as a Cloudflare Worker. `www.nasven.com` is the canonical host; `next.config.ts` redirects the apex to it when requests reach the Worker.
- The core API runs separately at `api.nasven.com` on the VPS. The site calls its public inquiry endpoint directly.
- Security headers are configured in `next.config.ts`; changes to them require a production response check.

## Build and deploy

```sh
cd frontend/apps/nasven-site
npm ci --legacy-peer-deps
npm run dev
npm run build
npm run lint
```

Production deploys from `main` through [Deploy Frontends to Cloudflare](../../../.github/workflows/deploy-frontend.yml). The workflow builds the Worker with OpenNext, uses [the hostname mapping](../../../scripts/frontend/hostname-for.sh), and publishes with Wrangler. A manual workflow run with `app: nasven-site` and `dry_run: true` verifies the build without publishing. Preview deployments use the separate preview workflow and an isolated `workers.dev` address.

`server.js` and the `serve` script are obsolete static-export artifacts. A current `npm run build` does not create their required `out/` directory. Do not use them for development, verification or production. The VPS Docker stack serves the backend, not this frontend.

## Forms and sign-in

The contact form sends `POST /api/v1/public/inquiry` to the core API (`lib/public-api.ts`). `NEXT_PUBLIC_API_BASE` can override the public API origin at build time. The account app owns login; site sign-in links go there through `NEXT_PUBLIC_ACCOUNT_URL` (default `https://account.nasven.com/login`).

If the API is unreachable or SMTP is not configured, the UI shows the error rather than reporting a successful submission. The historical email OTP flow did not establish a shared account session and is no longer used.

## Claims

`components/ClaimLabel.tsx` labels claims as `LIVE`, `BETA`, or `ROADMAP`. New claims need verifiable evidence and must follow Rule 20's corporate and research disclaimers.

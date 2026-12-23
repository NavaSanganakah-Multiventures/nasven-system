# Module Guide: NASVEN Official Website (`nasven-site`)

## Scope and shell

- Public brand and corporate portal for NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED.
- **Sovereign Portal Shell** under Rule 25: clear grid and typography, accessible actions, and shared `@nasven/ui` tokens and components.
- `www.nasven.com` is the canonical host. `next.config.ts` redirects requests received on `nasven.com` to the `www` host.
- Contact inquiries go to the core API (`POST /api/v1/public/inquiry`); sign-in belongs to the account app.

## Runtime and deployment

- Next.js App Router is packaged as a Cloudflare Worker with OpenNext. The VPS serves the backend only; it does not build or serve this site (Rule 05 §2).
- `.github/workflows/deploy-frontend.yml` builds and deploys affected apps from `main`. For a manual run, select `nasven-site`; `dry_run: true` builds without publishing.
- The workflow copies the shared OpenNext and Wrangler templates from `frontend/cloudflare/`. `scripts/frontend/hostname-for.sh` supplies the custom domain.
- `npm run build` builds the Next.js app locally. Production packaging uses `npx opennextjs-cloudflare build` in the deployment workflow.
- Do not use the legacy `server.js`, PM2, or static `out/` instructions for production.

## Verification

Run `npx tsc --noEmit`, `npm run lint`, `npm run build`, the shared UI and frontend topology guards, and the required desktop/mobile visual checks in Rule 25 §4 before merging UI work. Follow Rule 20 for public claims, contact details and the footer disclaimer.

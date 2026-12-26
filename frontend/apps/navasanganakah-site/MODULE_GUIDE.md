# Module Guide: NAVASANGANAKAH Official Website (`navasanganakah-site`)

## 1. Domain Scope & Responsibility
- **Role:** Official corporate website of NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED; Sovereign Portal Shell (Rule 25).
- **Domain mapping:** `www.navasanganakah.com` and `navasanganakah.com` are configured as custom domains for the same Worker in `scripts/frontend/hostname-for.sh`. `next.config.ts` redirects apex to www.
- **Runtime:** Next.js 16, packaged by OpenNext as a Cloudflare Worker. `output: "standalone"` is an intermediate build format and local smoke-test entrypoint, not a production Node/PM2 frontend on the VPS. Core backend remains separate.

## 2. Actual public interaction contracts
| Entry point | Current code behavior |
| --- | --- |
| Contact form in `app/[lang]/page-client.tsx` | Sends JSON to the Core API `POST /api/v1/public/inquiry`. Consult `backend/docs/public.md` for the backend contract. |
| Homepage AI interaction | Explains that live AI tools require a signed-in NASVEN product account; does not generate via an app-local public route. |
| Local app API routes | No `app/api` routes present at the 24 Dec 2026 audited base; former `/api/health`, `/api/contact`, `/api/ai/generate` instructions are obsolete. |

`APP_URL` is an optional canonical origin (see `lib/site.ts`). Do not introduce frontend secrets or a public AI endpoint to match obsolete documentation.

## 3. Legal pages (public)
| Route | Document | Source |
| ----- | -------- | ------ |
| `/[lang]/legal/terms` | Terms of Use | `lib/legal/terms.ts` |
| `/[lang]/legal/privacy` | Privacy Policy | `lib/legal/privacy.ts` |
| `/[lang]/legal/app-privacy` | App Privacy Policy | `lib/legal/app-privacy.ts` |
| `/[lang]/legal/refund` | Refund & Cancellation Policy | `lib/legal/refund.ts` |
| `/[lang]/legal/shipping` | Shipping & Delivery Policy | `lib/legal/shipping.ts` |
| `/[lang]/legal/contact` | Contact Us | `lib/legal/contact.ts` |

- Renderer: `app/[lang]/legal/[slug]/page.tsx` (static, `generateStaticParams` over `en` + `hi`).
- `lib/legal/registry.ts` lists every published document; add an import there when a new
  policy ships, otherwise the page will 404 and it will not appear in the sitemap.
- `lib/legal/types.ts` holds `COMPANY` — the single place for CIN, NIC, DPIIT number and the
  CIN-registered address. Do not retype the address anywhere else.
- Every legal page ends with the mandatory global footer disclaimer (Rule 20 §3),
  kept verbatim in `page.tsx`.
- Footer links live in `app/[lang]/page-client.tsx`; labels come from `dictionaries/*.json`
  under `footer.legal_*`.

## 4. Local Build & Run

```bash
npm ci --legacy-peer-deps
npm run typecheck
npm run lint
npm run build
npm start # local standalone smoke test only
```

## 5. Production deployment

- Policy: Rules 00, 05 and 25, `docs/frontend-deploy.md`.
- `.github/workflows/deploy-frontend.yml` selects affected Next apps, applies shared OpenNext and Wrangler configuration, and uses the hostname mapping. Repository policy requires reviewed PR, green required CI and Director-authorized merge. Dedicated frontend-site CI and affected frontend checks independently run typecheck/lint/build; the deployment workflow does not itself verify their results or PR approval. Confirm policy compliance and required CI separately; branch-protection settings are not verified by this guide.
- Do not build, serve or process-manage the frontend on the VPS. Historic PM2, nginx/systemd and local port instructions are not production procedures.

## 6. AI and research presentation

- Rule 00 §0 and Rule 20 §5 make original AI/deep technology research, engineering and product development primary; Vedic Science/IKS remains a continuing research pillar. Distinguish research hypotheses, prototypes, tested results and shipped features.
- The core AI service lives in the backend; the current corporate homepage does not present its public demo as a working model call.
- Preserve Rule 20 legal notices verbatim, follow the existing UI system and module isolation. No unsupported scientific, predictive, performance or production capability claims.

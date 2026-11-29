# Module Guide: NAVASANGANAKAH Official Website (`navasanganakah-site`)

## 1. Domain Scope & Responsibility
- **Port**: 3002 (`www.navasanganakah.com`; `navasanganakah.com` 301-redirects here via the hosting panel)
- **PM2 Process**: `navasanganakah-site` (see `infrastructure/pm2/ecosystem.config.js`)
- **Role**: Official corporate website of NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED.
- **Runtime**: Next.js 16 `output: "standalone"` — real Node server (NOT static export).
  `npm start` runs `scripts/start.mjs`, which loads `.env*` files and executes
  `.next/standalone/server.js`. PM2 sets `PORT=3002` and `HOSTNAME=127.0.0.1`
  (internal loopback only — Caddy is the public gate).

## 2. API Routes (in-app)
| Route | Purpose | Env required |
| ----- | ------- | ------------ |
| `/api/health` | health ping | none |
| `/api/contact` | contact form via Gmail SMTP | `GMAIL_USERNAME`, `GMAIL_APP_PASSWORD`, `CONTACT_TO_EMAIL` |
| `/api/ai/generate` | AI playground (Google Gemini) | `GEMINI_API_KEY` (fails gracefully without it) |

## 3. Legal pages (public)
| Route | Document | Source |
| ----- | -------- | ------ |
| `/[lang]/legal/terms` | Terms of Use | `lib/legal/terms.ts` |
| `/[lang]/legal/privacy` | Privacy Policy | `lib/legal/privacy.ts` |
| `/[lang]/legal/refund` | Refund & Cancellation Policy | `lib/legal/refund.ts` |
| `/[lang]/legal/shipping` | Shipping & Delivery Policy | `lib/legal/shipping.ts` |
| `/[lang]/legal/contact` | Contact Us | `lib/legal/contact.ts` |

- Renderer: `app/[lang]/legal/[slug]/page.tsx` (static, `generateStaticParams` over `en` + `hi`).
- `lib/legal/registry.ts` lists every published document; add an import there when a new
  policy ships, otherwise the page will 404 and it will not appear in the sitemap.
- `lib/legal/types.ts` holds `COMPANY` — the single place for CIN, NIC, DPIIT number and the
  CIN-registered address. Do not retype the address anywhere else.
- Every legal page ends with the mandatory global footer disclaimer (Brand Compliance §5.1),
  kept verbatim in `page.tsx`.
- Footer links live in `app/[lang]/page-client.tsx`; labels come from `dictionaries/*.json`
  under `footer.legal_*`.

## 4. Build & Run
```bash
npm install --legacy-peer-deps
npm run build      # -> .next/standalone
PORT=3002 HOSTNAME=127.0.0.1 npm start
```

## 5. Deploy flow (production)
1. `git pull` on the VPS repo (nasven-system)
2. `npm --prefix frontend/apps/navasanganakah-site install --legacy-peer-deps`
3. `npm --prefix frontend/apps/navasanganakah-site run build`
4. `pm2 restart navasanganakah-site` (or start via the PM2 ecosystem config)
5. Domains managed via the hosting panel (`www.navasanganakah.com` -> 3002).

## 6. Sovereign AI Guardrails
- All traffic is served from our own VPS behind Caddy (zero managed cloud).
- `@google/genai` is used ONLY in the optional `/api/ai/generate` demo route;
  it fails gracefully (503) when `GEMINI_API_KEY` is absent. Core platform AI
  lives in the sovereign backend (`backend/services/core-api/src/modules/ai`).
- Follow Rule 12: No single file in this app may exceed 250 lines.
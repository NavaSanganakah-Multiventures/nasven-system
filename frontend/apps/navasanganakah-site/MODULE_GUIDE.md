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

## 3. Build & Run
```bash
npm install --legacy-peer-deps
npm run build      # -> .next/standalone
PORT=3002 HOSTNAME=127.0.0.1 npm start
```

## 4. Deploy flow (production)
1. `git pull` on the VPS repo (nasven-system)
2. `npm --prefix frontend/apps/navasanganakah-site install --legacy-peer-deps`
3. `npm --prefix frontend/apps/navasanganakah-site run build`
4. `pm2 restart navasanganakah-site` (or start via the PM2 ecosystem config)
5. Domains managed via the hosting panel (`www.navasanganakah.com` -> 3002).

## 5. Sovereign AI Guardrails
- All traffic is served from our own VPS behind Caddy (zero managed cloud).
- `@google/genai` is used ONLY in the optional `/api/ai/generate` demo route;
  it fails gracefully (503) when `GEMINI_API_KEY` is absent. Core platform AI
  lives in the sovereign backend (`backend/services/core-api/src/modules/ai`).
- Follow Rule 12: No single file in this app may exceed 250 lines.
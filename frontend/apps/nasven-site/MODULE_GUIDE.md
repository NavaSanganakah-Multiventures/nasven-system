# Module Guide: NASVEN Official Website (`nasven-site`)

## 1. Domain Scope & Responsibility
- **Port**: 3001 (`www.nasven.com`; `nasven.com` 301-redirects here via the hosting panel)
- **PM2 Process**: `nasven-site` (see `infrastructure/pm2/ecosystem.config.js`)
- **Role**: Public brand landing & corporate portal of NAVASANGANAKAH MULTIVENTURES (NASVEN).
- **Build**: Next.js `output: "export"` (fully static) — zero server runtime needed.
- **Serve**: `server.js` — a zero-dependency static file server over `./out`, bound to 127.0.0.1:3001. Caddy reverse-proxies `www.nasven.com` to it.

## 2. Build & Run
```bash
npm install --legacy-peer-deps
npm run build      # -> ./out
pm2 start server.js --name nasven-site
```

## 3. Deploy flow (production)
1. `git pull` on the VPS repo (nasven-system)
2. `npm --prefix frontend/apps/nasven-site install --legacy-peer-deps`
3. `npm --prefix frontend/apps/nasven-site run build`
4. `pm2 restart nasven-site` (or start via the PM2 ecosystem config)

## 4. Sovereign AI Guardrails
- Strictly zero external managed cloud services (No Vercel, No Netlify, No Catalyst AppSail).
- Production path is this monorepo on our own VPS only. The Cloudflare Workers
  packaging path (`worker/`, `wrangler.jsonc`, `db_migrations/`, `schema.sql`) was
  removed on 14-11-2026 — production never used it.
- Follow Rule 12: No single file in this app may exceed 250 lines.
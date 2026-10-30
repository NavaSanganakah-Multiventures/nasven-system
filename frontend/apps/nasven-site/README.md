# Nasven — Official Central Hub

Official central-hub landing page for **Nasven**, a visionary enterprise in modern
computing and a registered unit of **NavaSanganakah Multiventures (OPC) Private Limited**.

## Stack

- **Frontend**: Next.js 15 (App Router) + React 19, static-exported with `output: "export"`.
- **Backend**: Hono.js, running on Cloudflare Workers.
- **Styling**: Tailwind CSS 4 + Motion.
- **Data**: Cloudflare D1 (SQLite).
- **Email**: Cloudflare Email Service (OTP dispatch).

## Layout

- `app/`, `components/`, `lib/`, `hooks/`, `public/` — the Next.js frontend.
- `worker/` — the Hono.js backend (`worker/index.ts` exposes all `/api/*` routes).
- `db_migrations/` — D1 schema migrations.
- `wrangler.jsonc` — Cloudflare Workers configuration.

The Worker serves the static frontend (`out/`) via Workers Static Assets and handles
`/api/*` with Hono. Frontend and API share the same origin, so no CORS setup is needed.

## Cloudflare bindings

| Binding | Type | Purpose |
| --- | --- | --- |
| `ASSETS` | Static assets | `out/` (the Next.js static export) |
| `DB` | D1 | inquiries, OTP codes, sessions, waitlist |
| `EMAIL` | Email Service | OTP mail dispatch |

## Prerequisites

- Node.js 20+
- A Cloudflare account, logged in via `npx wrangler login`
- (For OTP) A domain on Cloudflare with **Email Service** enabled and the sending
  address `auth@nasven.com` verified

## Build & deploy (Cloudflare Workers)

```sh
npm install
npx wrangler d1 create nasven-db                 # once; copy database_id into wrangler.jsonc
npx wrangler d1 migrations apply nasven-db --remote
npm run deploy                                    # = next build + wrangler deploy
```

`npm run build` runs `next build`, which produces the static export in `out/`.
`wrangler deploy` bundles `worker/index.ts` and uploads `out/` as static assets.

## API routes (Hono)

- `GET  /api/health` — worker + D1 connectivity check
- `POST /api/inquiry` — persist a contact-form inquiry into D1
- `POST /api/auth/otp/send` — send a 6-digit OTP via Cloudflare Email
- `POST /api/auth/otp/verify` — verify OTP, upsert user, create a session
- `GET  /api/auth/session` — resolve a bearer session token

## Email Service (OTP)

1. Onboard your domain in Cloudflare **Email Service** and verify `auth@nasven.com`.
2. The `EMAIL` binding dispatches OTP codes from `vars.OTP_FROM_ADDRESS`.
3. Codes are stored only as SHA-256 hashes and expire after 10 minutes. Session tokens
   are stored hashed and expire after 7 days.

## Local development

```sh
npm run dev        # Next.js dev server (frontend only)
npx wrangler dev   # Hono worker + static assets, with D1/Email bindings
```

Copy `.dev.vars.example` to `.dev.vars` for local secrets (the Email binding only works
in the Cloudflare runtime; for local OTP testing set `ENVIRONMENT=development` to log
codes to the console).

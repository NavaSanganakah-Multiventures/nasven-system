# Astrology NASA Module Guide

**Module:** `backend/services/core-api/src/modules/astrology/`
**Route Prefix:** `/api/v1/astrology` (strict auth) and `/api/v1/public/astrology` (anonymous tools)
**API Reference:** `backend/docs/astrology.md`
**Database:** `nasven_db` — tables prefixed `astrology_*` (migration `0018_astrology_nasa_core.sql`)
**Engine:** `astronomy-engine` (open-source, zero vendor lock-in)

> Source of truth: cloned from `NavaSanganakah-Multiventures/astrology-api` (Cloudflare
> Workers JS) and re-written per NASVEN rules — Hono + TypeScript + PostgreSQL.
> AI endpoints (ai.js, ai-chat.js, milan-ai.js) are intentionally NOT ported
> (Director decision); they will follow the core-api AI adapter pattern later.

## 1. Module Isolation Rules

1. Work inside `modules/astrology/` only — never modify adjacent modules.
2. Cross-module access is limited to documented core services:
   `core/db/pool`, `core/security/crypto`, `core/email/mailer.service`,
   `core/config/env`.
3. Shared Vedic constants live in `engine/constants.ts` — no duplicate tables
   of Rashi/Nakshatra names in other files.

## 2. Architecture

```
modules/astrology/
  astrology.routes.ts            route wiring (public / dashboard / calculation)
  astrology.calculation-routes.ts shared calculation table (metered + public)
  astrology.public.routes.ts     anonymous tools namespace (/api/v1/public/astrology)
  astrology-auth.middleware.ts   x-api-key + Bearer + monthly quota (402)
  astrology-auth.plan.ts         plan resolution + quota enforcement (delegate)
  consultations.admin.appointments.ts admin appointment list/update (delegate)
  astrology-public.middleware.ts public quota only (50/day/IP → 429)
  usage.service.ts               usage + calculation-history audit logging
  controller-utils.ts            standard { success, data } responses + logging
  profile.controller             astrology extension profile (plan / API key / usage)
  plans.controller               public plan list
  kundli.controller/service      save / list saved kundlis (Bearer only)
  report-error.controller        admin error report via in-house SMTP
  <endpoint>.controller          thin HTTP layer
  <endpoint>.service             pure calculation logic
  engine/                        astronomy + Vedic logic (no HTTP, no DB)
```

## 3. Auth Model (reference parity)

- **Auth gateway:** registration, login, refresh, logout and `/me` live only at
  the central `/api/v1/auth/*` gateway (Rule 02 §5.3). This module has no
  `/astrology/auth/*` routes.
- **Public:** `/plans`, `/billing/products`, `/admin/report-error`
- **Dashboard (Bearer JWT):** `/profile`, `/kundli` — token signed by
  `CryptoEngine.signAccessToken`, plan resolved fresh from DB on every request.
- **API (x-api-key):** every calculation endpoint — key from
  `astrology_api_keys` with `active` status.
- **Strict calculation guard:** `/api/v1/astrology/*` calculation routes return
  HTTP 401 `MISSING_CREDENTIALS` when neither Bearer nor x-api-key is present.
- **Public namespace:** `/api/v1/public/astrology/*` runs the same controllers for
  logged-out visitors, capped at 50 calculations / 24h / IP (HTTP 429
  `GUEST_LIMIT_REACHED`). It never reaches account, billing or admin routes.
- **Quota:** monthly `astrology_api_usage` count per (user, source) vs plan
  limits; over-limit = HTTP 402. Usage logged only after a successful response.

## 4. Security Notes

- Passwords: bcrypt (12 rounds) — reference used plain SHA-256; upgraded per Rule 02.
- No secrets in code; the module reuses `env.JWT_ACCESS_SECRET` and `env.SMTP_*`.
- Elevation lookups (open-meteo in reference) were removed — Rule 03 zero
  third-party dependency; topocentric observer elevation is fixed at 0.

## 5. Quality Gates

1. `npm run ci:check-limits` — every `.ts` file ≤ 250 lines (Rule 12).
2. `npx tsc --noEmit` and `npm run lint` before commit.
3. Integration test: `backend/tests/test-astrology.ts` (real DB).
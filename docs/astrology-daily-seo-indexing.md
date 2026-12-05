# NASVEN Jyotish — Daily Midnight SEO Update & Instant Indexing Guide

## How Daily Midnight (IST) Updates Work Automatically
1. **Dynamic IST Date Metadata (`lib/seo.ts`, `lib/tools-seo.ts`):**
   - All 21 tools under `frontend/apps/astrology/app/tools/<slug>/layout.tsx` have dedicated `<title>`, `description`, `keywords`, `canonical`, OpenGraph, Twitter cards, and `WebApplication` + `BreadcrumbList` JSON-LD.
   - Daily tools (`panchang`, `choghadiya`, `muhurat`, `ephemeris`, `transit`, `weather`) use `dynamic = 'force-dynamic'` and `Asia/Kolkata` IST formatting, flipping automatically at **00:00 IST**.
2. **Server-Side Daily Panchang & Choghadiya Rendering (`lib/server-daily.ts`):**
   - `/tools/panchang` and `/tools/choghadiya` fetch today's live New Delhi (IST) calculations on the server during SSR, so search engine crawlers immediately receive today's Tithi, Nakshatra, Yoga, Karana, Sunrise/Sunset, Choghadiya, and Rahukaal in raw HTML.
3. **Live Daily Sitemap (`app/sitemap.ts`):**
   - `sitemap.xml` dynamically sets `lastmod` to today's **00:00 IST** (`midnightUtcIso`) for `/` and all daily-updating tools (`changefreq: daily`, `priority: 0.95`).
4. **Midnight Cron Warmup & Instant Search Push (`.github/workflows/daily-astrology-seo-ping.yml`):**
   - Runs nightly at **00:05 IST (`35 18 * * *` UTC)** to warm up daily routes and submit updated URLs.

## Public, Unauthenticated Daily Panchang API
The website, homepage widget and crawlers must not consume the metered
`/api/v1/astrology/*` product (API key / Bearer + quota + DB logging). A separate
read-only namespace exists for daily public data:

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/v1/public/astrology/panchang?date=YYYY-MM-DD&lat=&lon=&tz=` | Tithi, nakshatra, yoga, karana, vaar, sunrise/sunset/moonrise/moonset |
| `GET` | `/api/v1/public/astrology/muhurat/today?date=YYYY-MM-DD&lat=&lon=&tz=` | Rahu Kaal, Abhijit, Brahma Muhurat, Yamaghanta, Gulika, Choghadiya, Horas |

Properties:
- **No auth, no quota, no API key.** Defaults are today in IST and New Delhi coordinates.
- **No database reads or writes.** Calculation is pure `astronomy-engine`.
- **CDN-friendly.** `Cache-Control: public, s-maxage=1800` for today,
  `s-maxage=86400` for other dates, plus a strong `ETag` and `304` support.
- **Coordinates are rounded to 2 decimals** so cache keys stay stable.
- Invalid date/coordinate/timezone input returns
  `{ success: false, error: { code: "INVALID_QUERY", message } }`.

The homepage (`app/page.tsx`) and `/tools/panchang` read these routes through
`lib/server-daily.ts` and render the result in the initial HTML. The simplified
panchang form uses the same route via `calcPublicPanchang()`.

## Public Namespace (Read-Only Data + Anonymous Tools)
Anonymous tool usage never touches the metered `/api/v1/astrology/*` product.
Both cached data and logged-out calculations live in the same public namespace:

| Caller | Base URL | Guard |
|---|---|---|
| Logged-in user (Bearer JWT) | `/api/v1/astrology/*` | monthly dashboard quota |
| API customer (`x-api-key`) | `/api/v1/astrology/*` | monthly API quota |
| Logged-out visitor | `/api/v1/public/astrology/*` (POST) | 50 calculations / 24h / IP |
| Crawler / homepage SSR | `/api/v1/public/astrology/*` (GET) | cached read-only, no quota |

Calling `/api/v1/astrology/*` without a credential returns HTTP 401
`MISSING_CREDENTIALS`. The public namespace mounts the same controllers, so
behaviour is unchanged for visitors, but the product API can never be used
anonymously and the anonymous limit stays exactly 50/day/IP
(`GUEST_LIMIT_REACHED`). The public namespace does not expose `/kundli`,
`/auth/*`, billing, consultations or admin routes.

Deployment note: backend and frontend must ship together. The new frontend
calls `/api/v1/public/astrology/*`, and the new backend stops accepting
anonymous calls on `/api/v1/astrology/*`.

## Optional GitHub Secrets for Instant Indexing APIs
To activate instant push notifications beyond automatic sitemap/SSR crawling:
1. **`INDEXNOW_KEY`** (Bing, Yandex, Seznam, DuckDuckGo):
   - Add an 8–64 character alphanumeric key in GitHub Secrets (`INDEXNOW_KEY`) AND in the astrology Worker/PM2 environment (`INDEXNOW_KEY`) so `/api/indexnow-key.txt` serves the matching verification key.
2. **`GOOGLE_INDEXING_SA_JSON`** (Google Indexing API v3):
   - Create a Google Cloud Service Account with the Indexing API enabled, add its `client_email` as an **Owner** in Google Search Console for `astrology.nasven.com`, and paste the Service Account JSON into the `GOOGLE_INDEXING_SA_JSON` GitHub Secret.

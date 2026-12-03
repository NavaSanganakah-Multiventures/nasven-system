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

## Optional GitHub Secrets for Instant Indexing APIs
To activate instant push notifications beyond automatic sitemap/SSR crawling:
1. **`INDEXNOW_KEY`** (Bing, Yandex, Seznam, DuckDuckGo):
   - Add an 8–64 character alphanumeric key in GitHub Secrets (`INDEXNOW_KEY`) AND in the astrology Worker/PM2 environment (`INDEXNOW_KEY`) so `/api/indexnow-key.txt` serves the matching verification key.
2. **`GOOGLE_INDEXING_SA_JSON`** (Google Indexing API v3):
   - Create a Google Cloud Service Account with the Indexing API enabled, add its `client_email` as an **Owner** in Google Search Console for `astrology.nasven.com`, and paste the Service Account JSON into the `GOOGLE_INDEXING_SA_JSON` GitHub Secret.

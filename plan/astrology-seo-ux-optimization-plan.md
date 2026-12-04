# NASVEN Astrology — Existing Platform Optimization Plan (SEO, UX & Core API)

> **Scope:** Plan only (no code implementation). Focuses on improving the existing Kundli/Dasha/Panchang platform (`frontend/apps/astrology` + `backend/services/core-api/src/modules/astrology`).

---

## 1. Google Ranking & Technical SEO (`frontend/apps/astrology`)
1. **Dedicated Tool Landing Pages (SSR/SSG):**
   - Separate SEO-friendly routes for core tools: `/free-kundli`, `/kundli-matching`, `/dasha-calculator`, `/aaj-ka-panchang`, `/varshphal`.
2. **Metadata & Structured Data:**
   - Dynamic `title`, `description`, OpenGraph tags, and `SoftwareApplication` / `FAQPage` JSON-LD schema on each tool page.
   - Bilingual (Hindi + English) keyword targeting with `hreflang` / clean canonical URLs.
3. **Edge Performance:**
   - Fast TTFB via Cloudflare Workers deployment, optimized fonts, and minimal client-side JS on landing pages.

---

## 2. User-Friendly UX & Error-Free Kundli Flow
1. **Place-of-Birth Autocomplete:**
   - Fast city/lat-long/timezone lookup so users never struggle with manual coordinates or wrong timezone offsets.
2. **Mobile-First Form & Instant Preview:**
   - Clean step-by-step or single-screen mobile-friendly birth form with clear inline validation.
   - Instant North/South Indian SVG chart rendering (`chart-svg.ts`) and 1-click PDF download (`heavy-worker`).
3. **Clear Error States:**
   - Human-readable Hindi/English error messages if date/time/location is invalid or API times out.

---

## 3. Core API Reliability & Performance (`backend/services/core-api/src/modules/astrology`)
1. **Strict Input Validation:**
   - Validate date, time, latitude/longitude, and timezone bounds before running ephemeris/dasha calculations.
2. **Caching for High-Frequency Endpoints:**
   - Cache daily Panchang and Gochar/Transit responses so repeated requests return in milliseconds.
3. **Shared API Consistency:**
   - Keep `kundli.controller.ts` / `dasha.controller.ts` / `panchang-ashtakvarga.controller.ts` as the single source of truth for both `frontend/apps/astrology` and the new Appointment-Based Consultancy Platform.

# Vedic Astrology & Bharatiya Sanskriti — Master Vision & Execution Plan

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Date:** 2026-11-30  
**Status:** Active Discussion Draft (Locks technical & Phase-1 product direction; open branding/launch items noted in Section 7)  
**Constitutional Alignment:** [rules/00-SAMVIDHAN.md](../rules/00-SAMVIDHAN.md), [rules/12-vedic-enterprise-operating-system.md](../rules/12-vedic-enterprise-operating-system.md), [rules/17-sovereign-offline-mobile-sync.md](../rules/17-sovereign-offline-mobile-sync.md), [rules/18-runtime-portability.md](../rules/18-runtime-portability.md)

---

## 1. Core North Star (Phase-1 Focus)

> **"Authentic Vedic Knowledge (वैदिक ज्ञान) & Bharatiya Sanskriti (भारतीय संस्कृति) first — powered by modern, portable sovereign engineering."**

1. **Product Focus First (Astrology & Vedic Culture Only):**
   - Phase 1 ships **exclusively** **Vedic Astrology (`Jyotish`)**, **Vedic Knowledge & Panchang/Samskara**, **Acharya Consultations**, **Yagya/Vastu Services**, and the **Offline Android Jyotish App**.
   - General B2B SaaS modules (`crm`, `books`, `desk`, `lms`) stay behind the scenes as the internal operational engine (yajamana/client records, Razorpay + GST invoicing, consultation tickets, and future Vedic/Sanskrit courses) rather than separate public-facing flagship launches right now.
2. **Cultural & Shastra Integrity (No Fear-Mongering):**
   - Replace commercial superstition and borrowed westernized labels (such as leftover *"NASA"* titles/copy in `frontend/apps/astrology`) with **Drik Ganita / Surya-Siddhanta / Parashari** framing, classical Sanskrit shloka citations where relevant, simple dignified Hindi explanations, and Sattvic remedies centered on dharma, mantra, dana, samskara, and right timing (Muhurta).

---

## 2. Hosting & Zero-Rewrite VPS Portability Strategy

**Director Decision:** Operate immediately on **Cloudflare + Neon PostgreSQL**, while maintaining strict **Rule 18** portability so migrating to a **Dedicated Linux VPS** requires **configuration changes only (no rewrite)**.

| Layer | Current Primary (Cloudflare + Neon) | Future VPS Target (Zero-Rewrite Switch) | Portability Boundary |
|---|---|---|---|
| **Core API** | Cloudflare Workers (`worker.ts`, Hono.js) | Node.js + PM2 (`server.ts`, same Hono app) | `RUNTIME=workers` vs `RUNTIME=node-vps` in `core/adapters/` |
| **Database** | Neon PostgreSQL via Hyperdrive | Local PostgreSQL (`127.0.0.1:5432`) or Neon | Standard SQL (`$1` placeholders, JSONB, additive migrations) |
| **Storage** | Cloudflare R2 (`nasven-media`) | Local Disk Vault (`/var/nasven/storage`) | `core/adapters/storage/` (`storage.workers.ts` / `storage.node.ts`) |
| **Mail** | SMTP via Cloudflare TCP sockets | Nodemailer local/relay SMTP | `core/adapters/mail/` (`mail.workers.ts` / `mail.node.ts`) |
| **Web Frontends** | Standard Next.js built via `@opennextjs/cloudflare` | Standard Next.js (`next build && next start` + Caddy) | Pure Next.js app code; zero Cloudflare-only imports in React/Next |
| **Offline Mobile** | Flutter + local SQLite + AES-256-GCM backups | Identical Flutter APK syncing to VPS URL | Standard HTTPS REST (`https://api.nasven.com/api/v1/mobile/sync/*`) |

### Guardrails for "No-Rewrite / Minimal-Change" Portability
- Enforce `npm run ci:check-runtime-purity`, `npm run build:node`, and `npm run build:worker` on every PR (`Rule 18 §5`).
- Never depend on Cloudflare Queues (removed in `#271`) or vendor-specific database dialects (stay strictly on PostgreSQL).
- Keep frontend configuration driven exclusively by environment variables (`NEXT_PUBLIC_API_BASE`).

---

## 3. Verified Python Workers & Horoscope PDF Architecture

**Technical Verification (2026-11-30 against Cloudflare Docs & `backend/services/heavy-worker`):**
- Cloudflare Workers officially supports **Python Workers** (`python_workers` flag via Pyodide WebAssembly + `workers.asgi` for FastAPI, with **128 MB RAM** limit and no `uvicorn`, `threading`, or `multiprocessing`).
- **Why `backend/services/heavy-worker` cannot run unchanged on Cloudflare Python Workers today:**
  1. `requirements.txt` and `app/tasks/pdf_tasks.py` use **WeasyPrint**, which requires native Linux C libraries (`Cairo`, `Pango`, `GdkPixbuf`) unsupported inside Pyodide WebAssembly.
  2. The `ReportLab` fallback looks for `/usr/share/fonts/**/*.ttf` OS fonts and lacks HarfBuzz/Pango Devanagari ligature shaping.
  3. `pdf_tasks.py` writes outputs to local disk (`STORAGE_VAULT_PATH`) and uses local FastAPI background tasks with `CORE_API_URL=http://127.0.0.1:3000`.
- **Portable Resolution for Astrology Reports:**
  1. Core Vedic math (`astrology/engine/*` — D1–D60, Ashtakavarga, Shadbala, Dasha, Panchang, Muhurta, BNN, KP, Jaimini, Tajika) already runs **100% in TypeScript** inside `core-api` without Python.
  2. Port the North Indian SVG chart + Devanagari HTML horoscope template (`heavy-worker/app/tasks/astrology_pdf_renderer.py`) into a shared TypeScript module inside `core-api`.
  3. Keep PDF generation behind a **PDF adapter**:
     - **Client / Mobile:** Instant Devanagari print-ready HTML & on-device PDF share (`astrology_offline`).
     - **Server-side PDF (for email/R2 storage):** Cloudflare Browser Rendering (Headless Chromium) while on Cloudflare, seamlessly switching to local Chromium or the existing Python `WeasyPrint` worker when moved to a VPS.

---

## 4. Existing Asset Audit (What Is Already Built)

- **Backend API (`backend/services/core-api/src/modules/`):**
  - `astrology/`: 21 calculation tools, D1–D60 charts, Kundli CRUD, public plans, consultation booking + Razorpay payments (`0051_razorpay_payments.sql`, `0052_payment_products.sql`, `0053_astrology_consultations.sql`), automated CRM lead linking.
  - `yagya/` & `vedic-os/`: Muhurta/Choghadiya/Hora engine, Samkhya Triguna, 16-zone Vastu intelligence, Paninian deterministic parser.
  - `mobile/`: Delta sync API (`0054_mobile_sync_engine.sql`) for offline-first Flutter clients.
- **Web Frontends (`frontend/apps/`):**
  - `astrology`: Responsive Vedic landing page (`#270`), Quick Kundli hero, Live Panchang widget, `/tools/*` (21 tools), `/consult`, `/consult/manage`, `/dashboard`, `/pricing`.
  - `yagya-ashram`: Minimal scaffold (`page.tsx`, `auth/page.tsx`) ready for Anushthan/Samskara workflows.
  - `nasven-site` & `navasanganakah-site`: Corporate & hub sites (requires brand/email typo cleanup in `nasven-site/components/Footer.tsx`).
- **Mobile (`mobile/apps/astrology_offline/`):**
  - Local SQLite database, Pure-Dart calculations, 20+ screens (`chart_screen.dart`, `live_gochar_screen.dart`, `panchang_calendar_screen.dart`, `muhurta_finder_screen.dart`, `backup_screen.dart`, etc.), AES-256-GCM passphrase-encrypted backup/restore, and toggleable delta sync (`Rule 17`).

---

## 5. Technical Misalignments to Fix Before Scaling

1. **Cultural Copy & Naming Cleanup:**
   - Replace *"Astrology NASA Frontend"* / *"नासा परिशुद्ध लग्न"* in `frontend/apps/astrology/app/page.tsx` and `backend/services/core-api/src/modules/astrology/MODULE_GUIDE.md` with authentic **Drik Ganita / Surya-Siddhanta / Vedic Parashari** terminology.
   - Fix email typos in `frontend/apps/nasven-site/components/Footer.tsx` (`info@nusven.com`, `info@navasanganaka.com` -> canonical `info@navasanganakah.com`).
2. **Constitutional Docs Sync:**
   - Reconcile stale VPS-only wording in `README.md` / `GEMINI.md` and stale Cloudflare Queues mentions in `rules/00-SAMVIDHAN.md` / `rules/18-runtime-portability.md` so every developer and AI agent follows one unified runtime spec.
3. **Pure-Cloudflare Horoscope PDF Dispatch:**
   - Ensure `/api/v1/astrology/reports/deep` cleanly renders HTML/SVG / PDF on Cloudflare Workers + R2 even when no Python VPS server is attached.
4. **End-to-End CI Reliability:**
   - Resolve or document the pre-existing `gitleaks` historical-commit failure separately under Director approval (`Rule 19`) without polluting PRs.

---

## 6. Phased Execution Roadmap

### Phase 1A — Cultural Identity, Runtime Purity & Docs Alignment
- Lock product branding, primary Hindi/Sanskrit copy guidelines, and canonical domain mapping.
- Clean all *"NASA"* references and footer contact typos; synchronize `README.md` & `rules/` for Cloudflare + Neon + VPS portability.
- Define clean schema/content structure for **Vedic Knowledge & Sanskriti Library** (Panchang mahatmya, Vrat/Parva, Shodasha Samskara, Yoga/Dosha shloka references).

### Phase 1B — Public Vedic Astrology & Consultation Web Portal (`astrology`)
- Implement **Two-Mode UX**:
  - **Grihastha (Simple) Mode (Default):** Daily Panchang, Vrat/Festival guidance, Shubh Muhurta, simple Kundli summary, Vivaah Gun-Milan, and 1-click Acharya Consultation booking + Razorpay checkout.
  - **Acharya (Scholar) Mode:** One-click switch exposing all 21 deep computational tools (Shodashvarga D1–D60, Ashtakavarga, Shadbala, KP, Jaimini, BNN, Varshphal, Prashna, Nashta Jataka).
- Ship TypeScript SVG/HTML Janma Patrika + portable PDF output cleanly on Cloudflare Workers + R2.
- Verify live Neon database, Zoho/SMTP email confirmations, `.ics` invites, and Razorpay flows.

### Phase 1C — Sovereign Offline Android App Release (`astrology_offline`)
- Unify UI theme, cultural terminology, and Hindi/Sanskrit typography across mobile screens (`chart_screen`, `live_gochar_screen`, `panchang_calendar_screen`, `backup_screen`).
- Verify end-to-end offline SQLite + AES-256-GCM encrypted backup + toggleable delta sync against live Cloudflare Worker + Neon endpoints (`/api/v1/mobile/sync/*`).
- Package signed release APK for direct website download and Play Store readiness (`release-android.yml`).

### Phase 1D — Yagya, Samskara, Vastu & Vedic Gurukul Integration
- Expand `yagya-ashram` for authentic Sankalpa / Anushthan / Samskara / Vastu bookings integrated into the same consultation, CRM (`yajamana`), and Books GST receipt pipeline (`Rule 09`).
- Connect `vedic-os` Muhurta & Vastu advisories cleanly into public tools and consultation workflows.

---

## 7. Open Decisions to Finalize Before Coding Phase 1B

1. **Canonical Public Brand Name & Domain:** Unify naming across `NASVEN Jyotish`, `Aditya Anveshan Jyotish`, or `Navasanganakah Vedic Portal`, and assign the primary public hostname.
2. **Primary Language Default:** Default UI in pure Devanagari Hindi (with Sanskrit shloka references and an English toggle) vs English default with Hindi labels.
3. **Phase-1 Product Scope:** Digital Reports + Online Consultations + Anushthan/Vastu services only, or physical Vedic products (certified Rudraksha, Panchang print editions, puja items) later.
4. **Launch Sequence:** Ship the Web Astrology Portal + Report/Consultation flow first followed immediately by the Android APK, or simultaneous coordinated v1 release.

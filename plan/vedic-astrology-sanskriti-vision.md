# Vedic Astrology, Vedic Science & Sanskriti — Master Vision & Compliance Plan

**Company:** `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED` | **Brand:** `NASVEN`  
**CIN:** `U62011MP2026OPC087708` | **NIC Code:** `62011` | **DPIIT Startup:** `DIPP291795`  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Date:** 2026-12-01  
**Status:** Active Master Plan (`rules/` & `plan/` alignment; implementation scheduled in Phases 1A–1E)  
**Governing Rules:** [rules/00-SAMVIDHAN.md](../rules/00-SAMVIDHAN.md), [rules/12-vedic-enterprise-operating-system.md](../rules/12-vedic-enterprise-operating-system.md), [rules/17-sovereign-offline-mobile-sync.md](../rules/17-sovereign-offline-mobile-sync.md), [rules/18-runtime-portability.md](../rules/18-runtime-portability.md), [rules/20-corporate-compliance-and-vedic-iks.md](../rules/20-corporate-compliance-and-vedic-iks.md)

---

## 1. Strategic North Star (Phase-1 Direction)

> **"Decode the Vedas, Vedangas, Upanishads, and Shad-Darshana into authentic, modern digital software tools & educational products — legally sound, culturally dignified, and portable across Cloudflare and Linux VPS."**

1. **Phase-1 Exclusive Market Focus:**
   - Public launches prioritize **Vedic Astrology (`Jyotish` / Computational Astronomy)** and **Decoded Vedic Science & Sanskriti Online Digital Products** (`Upanishads`, `Samkhya-Yoga`, `Nyaya-Vyakarana-Chandas`, `Vastu-Samskara` educational tools, plus `astrology_offline` mobile app).
   - General B2B enterprise suites (`crm`, `books`, `desk`, `lms`, `admin`, `portal`) stay internal as our unified backend operations mesh (`Rule 09`) for yajamana/learner accounts, GST billing, support tickets, and future courses.
2. **Deep Authenticity Standard (No Superstition, No Imported Gimmicks):**
   - Replace commercial fear-mongering and misleading *"NASA"* copy with **Surya-Siddhanta / Drik Ganita / Brihat Parashara / Upanishad & Darshana** clarity.
   - Present Sanskrit sources accurately (exact citation + *Padachheda* + practical modern value in respectful Hindi & English).

---

## 2. Corporate Registration & Legal Compliance Frame (`Rule 20`)

Because the Company is incorporated as a **One Person Company (OPC) Private Limited** (`U62011MP2026OPC087708`) under **NIC `62011` (Computer Programming / IT Software)** and recognized by **DPIIT (`DIPP291795`)**, every online product MUST obey five non-negotiable guardrails:

1. **100% Digital Deliverables Only:** Sell software access, SaaS subscriptions, computational HTML/PDF reports, structured Vedic databases, and online skill-development modules (`navasanganakah-site/lib/legal/terms.ts §2`). Strictly no physical retail (gemstones, Rudraksha, books, puja kits) without prior MoA/GST/policy changes.
2. **Zero Charity / Donations / 80G Flows:** Under Rule 3(5) of the Companies (Incorporation) Rules, 2014, an OPC cannot operate as a Section 8 charitable or religious trust. Never add `"Donate"`, `"Daan"`, or `"80G"` checkouts — bill strictly as commercial software/consulting/digital education with INR GST invoices.
3. **No Miracle / Deterministic Claims (Razorpay & App Store Safety):** Position all offerings strictly as **Computational Astronomy, Data Modeling, Structured Indian Knowledge Systems (IKS), and Educational Self-Reflection Tools** — never deterministic fortune promises or medical/legal cures.
4. **Mandatory Legal Notices (`disclaimers.ts`):** Every public footer carries `GLOBAL_FOOTER_DISCLAIMER` + exact `COMPANY` particulars (`info@navasanganakah.com`, CIN, links to `navasanganakah.com/en/legal/*`); every chart/tool output shows `RESEARCH_OUTPUT_NOTICE`; every course module shows `EDUCATIONAL_PROGRAM_NOTICE`.
5. **CA / CS Companion Code Check:** Confirm companion NIC/SAC classifications (e.g. `58202` software publishing, `62099` IT services, `85499` digital education) with the Company's CA/CS before broad public SaaS expansion.

---

## 3. Infrastructure & Zero-Rewrite VPS Portability (`Rule 18`)

**Runtime Commitment:** Run production now on **Cloudflare Workers + OpenNext Next.js + R2 + Neon PostgreSQL (Hyperdrive)** while keeping every module portable to a **Dedicated Linux VPS** via configuration change only.

| Layer | Cloudflare + Neon Primary (Now) | Linux VPS Fallback (Zero-Rewrite Switch) | Rule / Gate |
|---|---|---|---|
| **Backend API** | Cloudflare Workers (`worker.ts`, Hono.js) | PM2 + Node.js (`server.ts`, same Hono app) | `RUNTIME=workers` vs `node-vps`, `build:worker` + `build:node` |
| **PostgreSQL** | Neon PostgreSQL via Hyperdrive | Local PostgreSQL `127.0.0.1:5432` or Neon | Standard SQL `$1`, shared migrations `0001–0056+` |
| **Scheduler** | Cron Triggers + DB Outbox (no Queues per `#271`) | `setInterval` scheduler adapter | `core/adapters/scheduler/` |
| **Object Vault** | Cloudflare R2 (`nasven-media`) | Local Disk Vault (`/var/nasven/storage`) | `core/adapters/storage/` |
| **Mail** | SMTP via Cloudflare TCP sockets | Nodemailer SMTP | `core/adapters/mail/` |
| **Web UIs** | Pure standard Next.js wrapped by `@opennextjs/cloudflare` in CI | Same Next.js code via `next build && next start` + Caddy | Zero runtime Cloudflare imports in app components |
| **Mobile App** | Flutter SQLite offline + AES-256-GCM backups + optional REST delta sync | Identical APK pointed to VPS URL | `Rule 17` (`/api/v1/mobile/sync/*`) |

---

## 4. Verified Python Workers Assessment & Report Architecture (`Rule 18 §4.1`)

- Cloudflare supports Python Workers (`python_workers` flag, Pyodide Wasm, `workers.asgi`) with a **128 MB RAM limit** and no `uvicorn`, `threading`, `multiprocessing`, persistent local disk, or native Linux C libraries (`Cairo`, `Pango`, `GdkPixbuf`).
- Existing `backend/services/heavy-worker` relies on **WeasyPrint** (`Cairo`/`Pango`), OS fonts (`/usr/share/fonts/*.ttf`), and local disk (`STORAGE_VAULT_PATH`), so it stays **optional / VPS-only** and cannot run unchanged on Cloudflare.
- **Solution:** Keep all Vedic math (`astrology`, `vedic-os`) in portable **TypeScript (`core-api`)**, share the Devanagari HTML + North Indian SVG Patrika template in TypeScript, and generate downloadable reports cleanly via client print-PDF / mobile on-device PDF today and optional headless Chromium / VPS WeasyPrint behind a PDF adapter (`Rule 10 §3`).

---

## 5. Companion Blueprint & Phased Roadmap

See [vedic-science-online-products-blueprint.md](./vedic-science-online-products-blueprint.md) for the full 5-product decoding matrix covering **Vedas, Vedangas, Upanishads & Shad-Darshana**.

### Execution Sequence (One Focused Portal Before Expanding)
- **Phase 1A — Legal, Cultural & Docs Hygiene:**
  - Fix contact/footer typos in `nasven-site/components/Footer.tsx` (`info@navasanganakah.com`), remove leftover `"NASA"` strings in `frontend/apps/astrology` & module docs, place `RESEARCH_OUTPUT_NOTICE` & legal footer across `astrology` & `yagya-ashram`, and sync root `README.md` with `Rule 18`/`Rule 20`.
- **Phase 1B — Flagship Web Portal v1 (`astrology`):**
  - Dual-mode UX: **Grihastha / General Explorer Mode** (Panchang, Dinacharya/Ritucharya, Simple Kundli, Vivaah Gun-Milan, Razorpay Consult Booking) + **Acharya / Scholar Mode** (all 21 computational tools).
  - Pure-Cloudflare TypeScript Devanagari HTML+SVG Janma Patrika & Print-PDF endpoint; verify Neon + Razorpay + Mail flows end-to-end.
- **Phase 1C — First Decoded Veda/Upanishad/Darshana Online Tools (inside the same portal):**
  - Launch **Antahkarana Panchakosha–Triguna Self-Reflection Lab** (extending `vedic-os/triguna.service.ts`) and **Daily Shruti / Upanishad Padachheda Decoder** with Acharya-verified citations.
  - Follow with **Anvikshiki (Nyaya reasoning) + Pingala Chandas/Sanskrit meter tools**.
- **Phase 1D — Offline Android Release (`astrology_offline`):**
  - Align cultural copy, Hindi/Sanskrit typography, end-to-end delta sync against Cloudflare+Neon (`/api/v1/mobile/sync/*`), and release-grade Android APK pipeline (`release-android.yml`).
- **Phase 1E — Samskara & Vastu Educational Module (`yagya-ashram` + `lms`):**
  - Convert `yagya-ashram` into a strictly compliant digital Shodasha Samskara, Muhurta & 16-zone Vastu geometry software portal (`EDUCATIONAL_PROGRAM_NOTICE` / `RESEARCH_OUTPUT_NOTICE`, zero donations/physical goods).

---

## 6. Director Sign-Off Items (Before Coding Phase 1B Features)

1. **Canonical Public Product Identity & Hostname:** Standardize naming across *"Navasanganakah Vedic Portal"*, *"NASVEN Jyotish"*, and *"Aditya Anveshan Jyotish"* under `www.navasanganakah.com` / `astrology.nasven.com`.
2. **Locale Default:** Confirm **Devanagari Hindi default** (with Sanskrit source verses + English toggle) vs English default across public Vedic pages.
3. **Curated Corpus Ownership:** Confirm first batch of Upanishads (e.g., *Isha, Kena, Katha, Taittiriya, Mandukya*) and Panchang/Samskara explanations queued for Acharya verification.
4. **Launch Cadence:** Confirm Web Portal (`1A + 1B + first 1C tool`) shipping first, immediately followed by the synced `astrology_offline` Android APK (`1D`).

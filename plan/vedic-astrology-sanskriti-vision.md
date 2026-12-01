# Vedic Astrology, Vedic Science & Sanskriti — Master Vision & Compliance Plan

**Company:** `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED` | **Brand:** `NASVEN`  
**CIN:** `U62011MP2026OPC087708` | **NIC Code:** `62011` | **DPIIT Startup:** `DIPP291795`  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Date:** 2026-12-01  
**Overall Plan Status (`Rule 06 §4.5`):** **PLANNED** (rules/plan alignment only; phased implementation tracks below)  
**Rollback for this Planning PR:** Single `git revert`; zero database migrations or runtime changes.  
**Governing Rules:** [rules/00-SAMVIDHAN.md](../rules/00-SAMVIDHAN.md), [rules/04-database-migrations.md](../rules/04-database-migrations.md), [rules/06-code-quality.md](../rules/06-code-quality.md), [rules/09-sovereign-cross-module-data-mesh.md](../rules/09-sovereign-cross-module-data-mesh.md), [rules/10-hyper-scale-performance.md](../rules/10-hyper-scale-performance.md), [rules/12-vedic-enterprise-operating-system.md](../rules/12-vedic-enterprise-operating-system.md), [rules/17-sovereign-offline-mobile-sync.md](../rules/17-sovereign-offline-mobile-sync.md), [rules/18-runtime-portability.md](../rules/18-runtime-portability.md), [rules/20-corporate-compliance-and-vedic-iks.md](../rules/20-corporate-compliance-and-vedic-iks.md)

---

## 1. Strategic North Star (Phase-1 Direction — `PLANNED`)

> **"Decode the Vedas, Vedangas, Upanishads, and Shad-Darshana into authentic, modern digital software tools & educational products — framed as Kāla-Vidhāna-Śāstra, Computational Astronomy, and Statistical Probability Models."**

1. **Exclusive Vedic & Platform Focus:**
   - Releases focus strictly on **Computational Vedic Astronomy (`Kāla-Vidhāna-Śāstra` / Jyotish)**, **Decoded Veda, Upanishad & Shad-Darshana Digital Software**, **Portal-Based Computational Vastu/Samskara Education**, and the **Offline Android Jyotish App** (`astrology_offline`).
   - **Phased Non-Vedic Removal (`Rule 20 §4.2` & `Rule 04 §7`):** Legacy enterprise SaaS modules (`crm`, `books`, `lms`, `desk`, `marketplace`, `calls`, `social`, `marketing`, `portal`, `ai-staff`) and their non-Vedic PostgreSQL tables are scheduled for controlled retirement across Phases **D1–D4** (see [non-vedic-decommissioning-plan.md](./non-vedic-decommissioning-plan.md)): first decouple `astrology`/`mobile`/`auth`/`subscriptions`/`vedic-os`, then remove frontends, backend modules, and finally drop unused tables safely after verified pre-drop backups.
2. **Cultural & Shastra Authenticity (Zero Superstition):**
   - Replace commercial fear-mongering and *"NASA"* copy with **Surya-Siddhanta / Drik Ganita / Brihat Parashara / Upanishad & Darshana** clarity.
   - Guidance never prescribes transactional remedies (*ratna* sales, paid *mantra/dana* cures, *totkas*); it emphasizes **ethical conduct (*sadachara*), self-discipline, *svadhyaya*, *seva*, and balanced daily living**.

---

## 2. Corporate Registration & Legal Compliance Frame (`IMPLEMENTED` in Rules, `PARTIAL` in Apps)

Under `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED` (`U62011MP2026OPC087708`, `NIC 62011`, `DPIIT DIPP291795`):

1. **100% Digital Deliverables Only (`Terms §2`):** Software access, SaaS subscriptions, computational HTML/PDF reports, structured Vedic databases, analytical consultations, and online educational modules (`INR` GST invoices). Strictly no physical goods retail.
2. **Zero Charity / Donations / 80G Flows (Company Governance Policy & `Rule 20 §2.2`; cf. `Companies (Incorporation) Rules 2014, Rule 3(5)`):** `Rule 3(5)` bars OPCs from incorporating/converting as Section 8 companies, and internal OPC corporate/MoA (`NIC 62011`) & payment-gateway policy prohibits public charitable/religious donation (`दान`) or `80G` collection flows on commercial portals. This requires immediate remediation in `frontend/apps/yagya-ashram` and `backend/services/core-api/src/modules/yagya`.
3. **No Miracles / Deterministic Claims (Razorpay & App Store Compliance):** Every astrology, Prashna, Nashta Jataka, Upanishad, and Samkhya/Vastu tool frames output strictly as **Kāla-Vidhāna-Śāstra computation and statistical probability**, never deterministic fortune guarantees or medical/legal advice.
4. **Mandatory Legal Notices (`Handbook §5.1–§5.4` / `disclaimers.ts`):**
   - `GLOBAL_FOOTER_DISCLAIMER` + canonical `info@navasanganakah.com` + `CIN` on every public footer (currently missing on `astrology` and `yagya-ashram` footers; email typos exist in `nasven-site/components/Footer.tsx`).
   - `RESEARCH_OUTPUT_NOTICE` directly below every chart, calculator (*Prashna, Nashta Jataka, Muhurta*, Panchakosha/Triguna, Vastu), and report output.
   - `EDUCATIONAL_PROGRAM_NOTICE` on every learning course page/checkout.

---

## 3. Infrastructure & Portability Status (`Rule 18` — Current Status: `PARTIAL`)

| Layer | Cloudflare + Neon Primary | VPS Fallback (`node-vps`) | Actual Current Status |
|---|---|---|---|
| **Backend Entry & Adapters** | `worker.ts` (Hono.js, no Queues per `#271`) | `server.ts` (PM2 + Hono) | **PARTIAL** (`worker.ts` + 4 adapters `db`, `mail`, `scheduler`, `storage` exist; `secrets` adapter & unified `core/runtime/index.ts` selector are **PLANNED**) |
| **PostgreSQL Database** | Neon PostgreSQL via Hyperdrive *(live provisioning pending)* | Local `127.0.0.1:5432` or Neon | **PARTIAL** (SQL schemas, `$1` queries & migrations `0001–0056` are **IMPLEMENTED**; live Neon + Hyperdrive binding provisioning/cutover and Declarative Partitioning per `Rule 10 §2.3` remain **PLANNED**) |
| **Mail Adapter** | Public SMTP over Cloudflare sockets (`mail.workers.ts`) | Nodemailer (`mail.node.ts`) | **IMPLEMENTED** (`mail.workers.ts` + `mail.node.ts` exist; production Neon/Workers SMTP delivery to be verified end-to-end) |
| **Web Frontends** | Standard Next.js via `@opennextjs/cloudflare` (`deploy-frontend.yml`) | `next build && next start` + Caddy | **PARTIAL** (deploy workflow exists; pure portability across every Phase-1 app & domain route to be verified) |
| **Offline Mobile** | Flutter SQLite + AES-256-GCM backups + REST sync | Same APK pointed to VPS URL | **PARTIAL** (offline screens & sync client implemented; live sync with Cloudflare Worker + Play Store privacy alignment **PLANNED**) |

---

## 4. Verified Python Workers Reality & Rule-10-Compliant PDF Plan (`PARTIAL` / `PLANNED`)

- **Cloudflare Python Workers Assessment:** Official `python_workers` (Pyodide Wasm, `workers.asgi`) enforces a **128 MB RAM** cap without `uvicorn`, `threading`, persistent disk, or native C libraries (`Cairo`, `Pango`, `GdkPixbuf`). `backend/services/heavy-worker` uses `WeasyPrint`, Linux fonts, and `STORAGE_VAULT_PATH`, so it remains **VPS-only (optional)**.
- **Astrology Math & Reports (`to be verified` on Workers):** Core ephemeris & chart engines (`modules/astrology/engine/*`) are TypeScript modules compiled into `core-api` (end-to-end execution parity across Cloudflare Workers + Neon still **to be verified** in live staging).
- **Rule 10 Non-Blocking PDF Architecture (`PLANNED`):**
  - Synchronous request paths **only** return fast Vedic JSON or lightweight Devanagari HTML+SVG (sub-200ms latency ceiling).
  - Any server-side heavy PDF rendering (Headless Chromium on Cloudflare, or `WeasyPrint`/Chromium on VPS via adapter) **MUST** run asynchronously: API writes `system_jobs` (`status = 'PENDING'`), returns **`HTTP 202 Accepted`** immediately, and delivers completed PDFs through R2 / signed retrieval / email (`Rule 10 §3`).
  - Client/mobile print-to-PDF and `astrology_offline` on-device PDF render locally with zero server CPU bottleneck.

---

## 5. Performance & Scale Constraints for New Phase-1 Tables (`Rule 10` — `PLANNED`)

Every new curated Vedic/Upanishad/Samskara database table and public endpoint in Phases 1B–1E MUST enforce:
1. `org_id UUID NOT NULL` + composite B-Tree index `INDEX (org_id, created_at DESC)` (`Rule 10 §1.1`).
2. Bounded pagination (`LIMIT <= 100`) on all listing endpoints (`/tools/*`, `/consult`, scriptures, notifications) (`Rule 10 §1.3`).
3. No table is partitioned today (`Rule 10 §2.3`: Declarative Partitioning remains **PLANNED** until an explicit additive maintenance migration lands).

---

## 6. Phased Execution Roadmap (`PLANNED`)

See [vedic-science-online-products-blueprint.md](./vedic-science-online-products-blueprint.md) for detailed decoding of **Vedas, Vedangas, Upanishads & Shad-Darshana**, and [non-vedic-decommissioning-plan.md](./non-vedic-decommissioning-plan.md) for non-Vedic cleanup.

- **Phase 1A — Legal, Brand & Compliance Hygiene (`IMPLEMENTED` for site/astrology/yagya-ashram/Worker-secrets; `Rule 18` unification remaining):**
  1. Fix `nasven-site/components/Footer.tsx` emails (`info@nusven.com` / `info@navasanganaka.com` -> `info@navasanganakah.com`). *(Merged `#294`)*
  2. Remove `"NASA"` copy and `"ratna/remedy"` phrasing across `frontend/apps/astrology` & PDF renderer; add verbatim `GLOBAL_FOOTER_DISCLAIMER` & `RESEARCH_OUTPUT_NOTICE`. *(Merged `#295`)*
  3. Neutralize OPC `#donation` / *annadanam* / *vidyadan* payment UI and add `HTTP 410` cutoff + `0057` sync in `yagya-ashram`. *(Merged `#296`)*
  4. Consolidate `Rule 18` runtime selection (`secrets` adapter + `core/runtime/index.ts`) across the backend (Worker plaintext `config.vars` & random secret fallback removed per `Rule 05 §2.1` in `#297`).
- **Track D1–D4 — Gradual Non-Vedic Module & DB Retirement (`PLANNED`):**
  - Execute **D1** Decoupling -> **D2** Frontend/Infra removal -> **D3** Backend modules/tests removal -> **D4** Controlled DB cleanup (`Rule 04 §7`).
- **Phase 1B — Flagship Web Portal (`astrology` on Cloudflare + Neon):**
  - Dual UX (*Grihastha Mode* + *Scholar/Acharya 21-Tool Mode*), async `202` Devanagari HTML+SVG report PDF pipeline, Razorpay checkout + Neon + email verification.
- **Phase 1C — Decoded Veda / Upanishad / Darshana Digital Products:**
  - *Antahkarana Panchakosha–Triguna Self-Reflection Lab*, *Shruti & Upanishad Padachheda Decoder*, and *Anvikshiki + Pingala Chandas Workbench* inside the unified portal.
- **Phase 1D — Offline Android App (`astrology_offline`):**
  - Cultural & legal copy alignment, live Cloudflare+Neon delta sync verification (`Rule 17`), signed APK release workflow.
- **Phase 1E — Vastu Geometry & Shodasha Samskara Educational Portal (`yagya-ashram` + `lms`):**
  - Strictly portal-based computational educational advisory & interactive geometry software (`MOA 3(a)` / `NIC 62011`).

---

## 7. Open Director Decisions Before Phase 1B Coding

1. Canonical public brand name & hostname (`www.navasanganakah.com` / `astrology.nasven.com` — reconciling *Navasanganakah*, *NASVEN Jyotish*, and *Aditya Anveshan*).
2. Default public locale (Devanagari Hindi default + English toggle vs bilingual side-by-side).
3. First Acharya-verified scriptural corpus batch (e.g., *Isha, Kena, Katha, Taittiriya, Mandukya* Upanishads).
4. Coordinated launch sequence (Web Portal `1A–1C` first, followed immediately by `astrology_offline` APK `1D`).

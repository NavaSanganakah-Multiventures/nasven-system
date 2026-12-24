# Rule 20 — Corporate Compliance, AI & Deep Technology Research, Vedic IKS and Legacy SaaS Decommissioning

**Company:** `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED`  
**Brand:** `NASVEN` | **CIN:** `U62011MP2026OPC087708` | **NIC:** `62011` | **DPIIT:** `DIPP291795`  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Single Source of Legal Truth:** `frontend/apps/navasanganakah-site/lib/legal/types.ts` & `frontend/apps/nasven-site/lib/disclaimers.ts`

> Every product, feature, pricing page, marketing copy, payment integration,
> and AI-generated UI/doc MUST strictly respect how the Company is legally
> incorporated and regulated in India.

---

## 1. Registered Corporate Identity (Never Drift)

1. **Legal Structure:** **One Person Company (OPC) Private Limited** incorporated
   under the **Companies Act, 2013** (for-profit commercial IT entity — **NOT**
   a Section 8 non-profit, religious trust, or society).
2. **Primary Activity (`NIC 62011` + `DPIIT DIPP291795`):** Computer
   programming, custom software engineering, computational astronomy engines,
   structured digital Indian Knowledge Systems (IKS) databases, web/mobile
   platforms, and online skill-development modules.
3. **Canonical Registered Contact Particulars:**
   - Registered Office: `C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh, Madhya Pradesh 465677, India`
   - Official Email: `info@navasanganakah.com` (never publish typos like `info@nusven.com` or `info@navasanganaka.com`)
   - Legal Pages Hub: `https://www.navasanganakah.com/en/legal/` (`terms`, `privacy`, `app-privacy`, `refund`, `shipping`, `contact`)

---

## 2. Hard Legal & Payment-Gateway Boundaries

1. **100% Digital Deliverables Only (Unless MoA & Policies Amended):**
   - Per `Terms of Use §2`, every paid product or subscription on our portals
     is a **digital deliverable** (software access, computational PDF/web reports,
     structured Vedic/Darshana databases, API quotas, analytical consultations,
     and online educational modules) billed in INR with GST invoices.
   - Do **NOT** add e-commerce checkout for physical goods (gemstones,
     Rudraksha, printed books, havan kits, idol/merchandise shipping) unless
     Director + CS/CA explicitly amend the Company MoA, GST/HSN setup, and
     published shipping policies.
2. **No Charity, Religious Donations, or 80G Flows (Internal Corporate Governance & MoA Boundary; cf. `Companies (Incorporation) Rules 2014, Rule 3(5)`):**
   - `Companies (Incorporation) Rules 2014, Rule 3(5)` bars an OPC from being incorporated or converted into a Section 8 charitable company, and `Rule 3(6)` restricts non-banking financial investment activities. Because `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED` is chartered as a for-profit commercial IT entity (`MoA / NIC 62011`) rather than a Section 8 company or Section 12AB/80G charitable trust, soliciting public charity or tax-exempt donations conflicts with our corporate charter, Income Tax `80G` compliance, and payment-gateway onboarding rules.
   - Accordingly, internal Company policy strictly forbids **"Donate"**, **"Daan"**, **"Charity"**, **"Chanda"**, or **"80G"** buttons/flows anywhere in the codebase or Razorpay checkouts unless routed through a separately incorporated and registered charitable entity.
3. **No Miracles, Deterministic Predictions, or Medical/Legal Advice (Razorpay / RBI / App Store Compliance):**
   - Never claim guaranteed life outcomes, cures, black magic, *"100% pakka bhavishyavani"*, or supernatural remedies.
   - Present every astrology, Upanishad, Samkhya/Yoga, and Vastu feature as
     **Computational Astronomy, Data Modeling, Structured IKS Education, and
     Self-Reflective Analytical Software**.
4. **yagya-ashram Module Guardrail (`MOA / NIC 62011`):**
   - While operating under the OPC `NIC 62011` corporate shell, `yagya-ashram`
     is strictly scoped to **software portal workflows, computational Vedic
     advisories, Shodasha Samskara educational knowledge, and learning modules** —
     never religious-charity services, direct ritual brokerage, physical ritual
     kits, or `#donation` / `दान` / `80G` UPI collection without prior Director +
     CA/CS MoA alignment or a separate charitable entity.
5. **NIC & Tax Hygiene Checklist (Non-Legal Engineering Flag):**
   - Before scaling broad consumer SaaS subscriptions, digital publishing, or
     educational courses globally, confirm appropriate companion NIC/SAC
     mappings (e.g., `58202`, `62099`, `85499`) with the Company's CS/CA.

---

## 3. Mandatory Verbatim Notices & Footer Compliance

Every public frontend app (`astrology`, `navasanganakah-site`, `nasven-site`,
`yagya-ashram`, mobile apps where applicable) MUST adhere to `disclaimers.ts`:

1. **`GLOBAL_FOOTER_DISCLAIMER`:** Appears verbatim on every public website
   footer together with exact `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED`,
   `CIN: U62011MP2026OPC087708`, `info@navasanganakah.com`, and working links to
   Terms, Privacy, Refund & Cancellation, and Contact pages.
2. **`RESEARCH_OUTPUT_NOTICE`:** Placed directly below every Kundli chart,
   matchmaking, Panchang, Ashtakavarga, Panchakosha/Triguna, Vastu, or PDF/web
   calculation output.
3. **`EDUCATIONAL_PROGRAM_NOTICE`:** Placed on every learning course page and
   educational checkout screen, explicitly clarifying completion certificates
   (not statutory university degrees).

*(Never paraphrase or remove approved legal disclaimers without written Director
consent updating the legal registry first.)*

---

## 4. Retained Vedic & Platform Core and Legacy SaaS Decommissioning Law

1. **Primary Retained Stack (`Vedic + Essential Platform Core`):**
   - **Vedic / IKS Products (`KEEP`):** `frontend/apps/astrology`, `frontend/apps/yagya-ashram`, `nasven-astrology-offline` (separate repo), and `backend/services/core-api/src/modules/{astrology,vedic-os,yagya,mobile}`.
   - **Corporate & Platform Core (`KEEP`):** `frontend/apps/{navasanganakah-site,nasven-site,admin,account}`, and `backend/services/core-api/src/modules/{auth,storage,payments,subscriptions,hosting,public,settings,system,jobs,integrations,ai}`.
2. **Mandated Gradual Removal of Non-Vedic Modules (`COMPLETE IN CODE`: Phases D1–D4; live D4 apply gated on pre-drop backup):**
   - **Naming note (`2026-12-01`):** `D1–D4` are NASVEN decommissioning-phase labels only. They are **not** Cloudflare D1. The database is Neon PostgreSQL exclusively (`DATABASE_URL` from the VPS Docker API); the Workers/Hyperdrive path is retired and local VPS PostgreSQL is not used. Cloudflare D1 is forbidden under `Rule 18`.
   - Per Director mandate (`2026-12-01`), legacy non-Vedic enterprise SaaS apps and modules MUST be retired cleanly in controlled PR phases to protect the retained Vedic/IKS and essential platform core. This historic retirement mandate remains binding; it does not prohibit newly approved general AI or deep-technology R&D under §5:
     - **Retire Frontend Apps:** `crm`, `books`, `lms`, `desk`, `marketplace`, `portal` (plus legacy `portal` and `ai-staff` views inside `admin`).
     - **Retire Backend Modules:** `crm`, `books`, `lms`, `desk`, `marketplace`, `calls`, `social`, `marketing`, `portal`, `ai-staff`.
     - **Retire Non-Vedic Rules & Tables:** Rules `13`, `14`, `16` were archived to `rules/archive/` in Phase D4; `rules/17-sovereign-offline-mobile-sync.md` (`§1, §5`) now records the legacy `crm_*` / `books_*` sync targets in past tense; non-Vedic tables are dropped only via `Rule 04 §7` (migration `0060`).
   - **Mandatory Gradual Sequence (Zero Broken Builds):**
     - **D1 (`Decouple`):** Remove `crm_*`, `books_*`, `lms_*`, `desk_*`, and `ai-staff` dependencies from `auth`, `astrology`, `subscriptions`, `mobile`, `vedic-os`, `mock-store`, `astrology_offline`, and `admin`.
     - **D2 (`Frontend & Infra`):** Remove retired frontend apps plus their `package.json`, `ecosystem.config.js`, `Caddyfile`, and CI build entries.
     - **D3 (`Backend & Tests`):** Unmount and delete retired backend modules and their isolated legacy tests.
     - **D4 (`Database Cleanup`):** Artifacts landed as `0060_retire_non_vedic_tables.sql` with synchronized `schema.sql`, `indexes.sql`, `verify-database-schema.ts` and archived rules; taking the pre-drop backup snapshot and applying the migration to a live database remain gated operational steps (`Rule 04 §7`).
   - Do **NOT** delete code blindly or execute raw `DROP TABLE` manually before D1 decoupling completes.

---

## 5. AI & Deep Technology Research and Product Development (Director direction: 2026-12-23)

1. **Primary identity:** NASVEN is to be developed and positioned as an AI and Deep Technology Research & Innovation Company, within the Company's registered activities and applicable policies. Research and product engineering are the substance of the identity, not merely branding.
2. **Research pillars (authorised scope, not a shipped-product claim):**
   - General AI, intelligent systems, model development and evaluation, knowledge representation, computational science and human-AI collaboration.
   - Vedic and Indian Knowledge Systems (IKS) remain a central research and product pillar: Vedas, Upanishads, Shad-Darshana, Niti Shastra, Sanskrit computational linguistics, Jyotish mathematics/astronomy and related structured knowledge research. Preserve source provenance and cultural integrity under Rule 12.
   - Product development converts validated research into useful software, APIs, tools, models or platforms. Any new module must follow module isolation, lifecycle, test, documentation and architecture governance.
3. **Natural Intelligence + Artificial Intelligence:** Human expertise, judgement, verified knowledge and ethical reasoning collaborate with computational methods and AI; design for human review and accountable decisions. Distinguish traditional text, interpretation, research hypothesis and empirically validated result. Never claim scientific or medical validation solely because a source is traditional, or guarantee outcomes.
4. **Legacy boundary:** Section 4 remains in force; general AI/deep-tech scope does not reactivate retired CRM, Books, LMS, Desk, Marketplace, Portal or AI Staff products. Existing legal notices, payment limits, portability, security and human approval requirements remain unchanged. New activities or products requiring changes to the MoA, registrations or applicable terms must obtain the necessary approvals before launch.
5. **Evidence-based startup presentation:** Corporate site, brand site, README, research pages, API docs, pitch materials and credit/grant applications must use a consistent factual identity. Maintain an evidence register for each claim: problem, technical contribution, product/research status, implementation references, evaluation evidence, limitations, roadmap and dated owner review. Mark hypotheses and unverified capabilities as research/PLANNED/PARTIAL; IMPLEMENTED claims require code and tests (Rule 06). Do not invent proprietary models, patents, customers, benchmarks, funding, partnerships or eligibility. Treat AWS Activate, government seed grants and other incentives as independent eligibility checks; never guarantee acceptance, conceal material facts or represent grants as automatically available.
6. **Documentation alignment:** Audit existing active docs against the constitution and code before rewriting. Keep historical records labelled; use deterministic checks for broken references, lifecycle/manifest drift and documented evidence links, with human review for semantic claims. Report gaps and proposed fixes through small, reviewable PRs; never auto-approve or rewrite source evidence merely to make a checker pass.

# Decoding Vedas, Upanishads & Shad-Darshana — Online Digital Products Blueprint

**Company:** `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED` | **CIN:** `U62011MP2026OPC087708`  
**Brand:** `NASVEN` | **Director:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Parent Plan:** [vedic-astrology-sanskriti-vision.md](./vedic-astrology-sanskriti-vision.md)  
**Constitutional Alignment:** [rules/12-vedic-enterprise-operating-system.md](../rules/12-vedic-enterprise-operating-system.md), [rules/20-corporate-compliance-and-vedic-iks.md](../rules/20-corporate-compliance-and-vedic-iks.md)

---

## 1. Strategic Gap Identified (Market & Cultural Positioning)

1. **Astrology apps (`AstroSage`, `DrikPanchang`):** Compute charts and calendars well, but disconnect them from Vedas, Upanishads, and Darshanas, pushing fear-based remedies or commercial predictions.
2. **Scriptural archives (`IITK Gita Supersite`, `VedaWeb`, `GRETIL`, `Ashtadhyayi.com`):** Provide academic verse repositories and specialist grammar lookup, but do **not** translate Vedic algorithms into simple, interactive Hindi-first daily utility software for seekers, youth, families, and researchers.
3. **Our Opportunity (100% Compliant with `NIC 62011` + `DPIIT IKS`):**
   Build **interactive Indian Knowledge Systems (IKS) software tools, structured databases, computational astronomy reports, and self-reflection workspaces** rooted strictly in classical texts and verified by Acharya scholarship.

---

## 2. Five Concrete Online Digital Products (Decoded Scriptural Systems)

### Product 1 — Vedic Kaal-Vigyan & Jyotish Suite (`वेदांग ज्योतिष + सूर्य-सिद्धांत + दिनचर्या`)
- **Existing Foundation:** `backend/services/core-api/src/modules/astrology/` (21 engines, consultations, Razorpay plans), `vedic-os/kal-muhurta.service.ts`, `frontend/apps/astrology`, `mobile/apps/astrology_offline`.
- **Upgrades Planned:**
  - **Two-Mode UX:** *Grihastha Mode* (daily Panchang + Tithi/Ritu biological rhythm *Dinacharya/Ritucharya*, simple Kundli overview, Vivaah Gun-Milan, Consultation checkout) + *Scholar/Acharya Mode* (D1–D60 Shodashvarga, Ashtakavarga, Shadbala, KP, Jaimini, Tajika Varshphal, BNN, Prashna, Nashta Jataka).
  - **Portable Devanagari Janma Patrika:** TypeScript HTML + North Indian SVG renderer (`astrology_pdf_renderer` parity) usable cleanly on Cloudflare Workers & Mobile without VPS dependencies.
  - **Compliance Framing:** Display `RESEARCH_OUTPUT_NOTICE` directly under every calculation/report; remove *"NASA"* phrasing cleanly.

### Product 2 — Antahkarana Lab (`तैत्तिरीय उपनिषद पंचकोश + सांख्य त्रिगुण + पतंजलि योगसूत्र`)
- **Existing Foundation:** `backend/services/core-api/src/modules/vedic-os/triguna.service.ts` (`user_triguna_profiles` telemetry model).
- **Online Product Features:**
  - 5-minute interactive **Panchakosha–Triguna Self-Reflection Assessment** (*Annamaya, Pranamaya, Manomaya, Vijnanamaya, Anandamaya* + *Sattva, Rajas, Tamas* distribution).
  - Visual balance wheel + optional correlation with natal Moon/Lagna temperament (analytical self-study only — zero medical/psychological claims per `Rule 20`).
  - Daily **Sadhana & Mindful Routine Tracker** grounded in Yoga Sutras (*Yama, Niyama, Pranayama, Svadhyaya*).

### Product 3 — Shruti & Upanishad Padachheda Decoder (`वेद + उपनिषद + निरुक्त-व्याकरण`)
- **Problem Solved:** Readers struggle with unbroken Sanskrit *Sandhi* and distorted translations.
- **4-Layer Interactive Experience per Mantra/Shloka:**
  1. Canonical Devanagari text + Vedic *Swara* accent markers (*Udatta, Anudatta, Svarita*) and optional audio chanting slots.
  2. **Interactive Padachheda & Word Roots:** Tap any split word (`पद-विच्छेद`) to inspect Nirukta/Paninian root meaning cleanly.
  3. **Darshana Insight:** How the mantra connects to *Samkhya, Vedanta, Yoga*, or cosmic order (*Rta*).
  4. **Practical Reflection:** Concise takeaway for students, householders, or leaders in respectful Hindi & English.
- **Initial Curated Priority Corpus:** *Isha, Kena, Katha, Mundaka, Mandukya, Taittiriya* Upanishads + core Vedic *Suktas* (*Purusha, Nasadiya, Gayatri, Shanti Mantras*).

### Product 4 — Anvikshiki & Chandas Workbench (`न्याय-वैशेषिक तर्कशास्त्र + पिंगल छन्दशास्त्र + पाणिनि`)
- **Existing Foundation:** Deterministic state-machine approach started in `vedic-os/paninian-parser.ts`.
- **Online Utilities:**
  - **Pingala Chandas & Prosody Scanner:** Paste any Sanskrit shloka → deterministic linear scanner identifies *Laghu–Guru* weights, binary *Prastara* signature, and Vedic/classical meter (*Gayatri, Anushtup, Trishtup, Indravajra*, etc.).
  - **Nyaya 4-Pramana Structured Decision Matrix (`आन्वीक्षिकी`):** Guided analytical worksheet helping users test life/career choices using *Pratyaksha* (observed facts), *Anumana* (inference), *Upamana* (analogy), *Shabda* (verified authority), and common reasoning fallacies (*Hetvabhasa*).

### Product 5 — Vastu Geometry & Shodasha Samskara Educational Portal (`कल्प + मीमांसा + वास्तु`)
- **Existing Foundation:** `backend/services/core-api/src/modules/vedic-os/vastu.service.ts` (`organization_vastu_zones`), `frontend/apps/yagya-ashram/`.
- **Compliance-Safe Refactoring (`Rule 20`):**
  - Position strictly as **Digital Spatial Geometry & Cultural Education Software** (no physical ritual kits, no donations/80G, no paid supernatural promises).
  - **Interactive 16-Zone Panchamahabhuta Workspace:** Users map directional sunlight, airflow, water, and activity zones for homes/study spaces without structural demolition myths.
  - **Shodasha Samskara Digital Guide:** Authentic Sanskrit mantras, Hindi meanings, cultural significance, and Shubh Muhurta finder for all 16 life Samskaras (*Namakarana, Annaprashana, Vidyarambha, Vivaha, Griha Pravesha*).

---

## 3. Scriptural Provenance & Zero-Hallucination Data Rule (`PLANNED` Schema Standards)

Before launching any curated Vedic/Upanishad/Darshana dataset on Neon PostgreSQL:
- Every record in future curated tables (`vedic_scripture_sources`, `vedic_mantras`) MUST store:
  - `corpus` (`RIGVEDA` | `YAJURVEDA` | `SAMAVEDA` | `ATHARVAVEDA` | `UPANISHAD` | `DARSHANA`)
  - `text_name`, `section_ref` (e.g., `Adhyaya 1, Valli 2, Mantra 14`)
  - `sanskrit_devanagari`, `padachheda_json`, `hindi_bhavarth`, `english_summary`
  - `verified_by_acharya BOOLEAN DEFAULT FALSE` (only verified rows appear in production APIs).
- AI assistants (`backend/modules/ai`) may **only retrieve and summarize** verified database rows (`Rule 08 §8`) — never invent fake Sanskrit verses or attribute fabricated quotes to scriptures.

---

## 4. Monetization Model Mapped 1-to-1 to Legal Registration (`OPC + NIC 62011`)

| Tier / Item | Offering Type | Legal Classification (`Terms §2` / `NIC 62011`) | Delivery |
|---|---|---|---|
| **Free Public Tier** | Daily Panchang, Panchakosha/Triguna assessment preview, Chandas scanner, 1 Daily Upanishad Mantra | Public Educational & IKS Research Access | Instant Web / Offline App |
| **Single Digital Reports** | Full Vedic Patrika HTML/PDF, Deep Kundli Analysis, Matchmaking Analysis | Automated Computational Report Software | Instant Portal + Email + R2 |
| **Pro / Scholar Subscription** | Unlimited Chart Workspace, 21 Scholar Tools, Mobile-Cloud Sync (`Rule 17`), Deep Upanishad/Darshana Database | Multi-Tenant SaaS / Software Access + DB Subscription | Monthly/Annual Razorpay + GST Invoice |
| **Analytical Consultation & IKS Learning** | 1-to-1 Video/Audio Computational Consultation + Structured Vedic/Sanskrit Courses (`EDUCATIONAL_PROGRAM_NOTICE`) | IT-Enabled Analytical Consulting & Online Skill Courses | Booked Portal Session / LMS Modules |

*(All revenue settles directly in INR under `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED` via Razorpay with automated GST invoices in `books_invoices` per Rule 09.)*

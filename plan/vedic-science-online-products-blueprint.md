# Decoding Vedas, Upanishads & Shad-Darshana — Online Digital Products Blueprint

**Company:** `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED` | **CIN:** `U62011MP2026OPC087708`  
**Brand:** `NASVEN` | **Director:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Parent Plan:** [vedic-astrology-sanskriti-vision.md](./vedic-astrology-sanskriti-vision.md)  
**Blueprint Status (`Rule 06 §4.5`):** **PLANNED** (product specification; builds atop existing **IMPLEMENTED/PARTIAL** `astrology` and `vedic-os` scaffolding, with full Cloudflare parity **to be verified**)  
**Governing Rules:** [rules/10-hyper-scale-performance.md](../rules/10-hyper-scale-performance.md), [rules/12-vedic-enterprise-operating-system.md](../rules/12-vedic-enterprise-operating-system.md), [rules/20-corporate-compliance-and-vedic-iks.md](../rules/20-corporate-compliance-and-vedic-iks.md)

---

## 1. Strategic Gap & Legal Framing

1. **Mass Horoscope Sites:** Compute Panchang/Kundli mechanically while ignoring Vedas, Upanishads, and Darshanas, leaning on commercial fear or remedial sales.
2. **Academic Repositories (`VedaWeb`, `GRETIL`, `IITK Gita Supersite`, `Ashtadhyayi.com`):** Provide scholarly archives without interactive, Hindi-first daily utility workflows for families, youth, and learners.
3. **Our Legal & Cultural Position (`NIC 62011` / `MOA 3(a)` / `DPIIT DIPP291795`):** Every tool is delivered as **100% digital IKS software, structured databases, computational astronomy (*Kāla-Vidhāna-Śāstra* & statistical probability), and online skill education** — never supernatural remedies, donations, or physical retail (`Rule 20`).

---

## 2. Five Online Digital Products (`PLANNED` Expansions atop `PARTIAL` Foundations)

### Product 1 — Vedic Kaal-Vigyan & Jyotish Suite (`Kāla-Vidhāna-Śāstra` + `Dinacharya`)
- **Existing Assets (`PARTIAL` — Workers/PDF parity to be verified):** `modules/astrology/` (calculation controllers, consultations, Razorpay billing), `vedic-os/kal-muhurta.service.ts`, `frontend/apps/astrology`, `mobile/apps/astrology_offline`.
- **Planned Deliverables:**
  - *Grihastha Mode* (daily Panchang, Tithi/Ritu *Dinacharya/Ritucharya*, simple Kundli overview, Vivaah Gun-Milan, analytical consultation checkout) + *Scholar/Acharya Mode* (D1–D60, Ashtakavarga, Shadbala, KP, Jaimini, Tajika, BNN, *Prashna*, *Nashta Jataka*).
  - Async `202 Accepted` + `system_jobs` server PDF report adapter paired with instant client/mobile Devanagari HTML+SVG print view (`Rule 10 §3`, `Rule 18 §4.1`).
  - Mandatory `RESEARCH_OUTPUT_NOTICE` directly below **every** chart and tool output (including *Prashna* and *Nashta Jataka*) + `GLOBAL_FOOTER_DISCLAIMER` in footer (`Handbook §5.1–§5.2`).

### Product 2 — Antahkarana Lab (`Upanishad Panchakosha + Samkhya Triguna + Yoga Sutra`)
- **Existing Assets (`PARTIAL`):** `backend/services/core-api/src/modules/vedic-os/triguna.service.ts` (`user_triguna_profiles`).
- **Planned Deliverables (`PLANNED`):**
  - 5-minute interactive self-reflection assessment across Taittiriya *Panchakosha* (*Annamaya, Pranamaya, Manomaya, Vijnanamaya, Anandamaya*) and Samkhya *Triguna* (*Sattva, Rajas, Tamas*).
  - Daily *Sadhana*, *Svadhyaya*, and ethical lifestyle (*Yama/Niyama*) habit reflection tracker framed purely as educational self-inquiry (`RESEARCH_OUTPUT_NOTICE`; zero medical/psychological diagnostic claims).

### Product 3 — Shruti & Upanishad Padachheda Decoder (`Veda + Upanishad + Vyakarana-Nirukta`)
- **Planned Deliverables (`PLANNED`):**
  - 4-layer interactive web/mobile reader for curated Upanishads (*Isha, Kena, Katha, Mundaka, Mandukya, Taittiriya*) and classical *Suktas*:
    1. Canonical Devanagari text + Vedic *Swara* accents (*Udatta, Anudatta, Svarita*).
    2. Interactive *Padachheda* word split + Paninian/Nirukta root meanings.
    3. Darshana context (*Samkhya, Yoga, Vedanta*).
    4. Dignified modern Hindi/English life takeaway focusing on **ethical conduct, self-discipline, *svadhyaya*, and *seva*** (never remedial prescriptions).

### Product 4 — Anvikshiki & Chandas Workbench (`Nyaya Logic + Pingala Chandas + Panini`)
- **Existing Assets (`PARTIAL`):** Deterministic parser pattern in `vedic-os/paninian-parser.ts`.
- **Planned Deliverables (`PLANNED`):**
  - **Pingala *Chandas* & Prosody Scanner:** Deterministic linear scanner identifying *Laghu–Guru* weights and Vedic/classical verse meters (*Gayatri, Anushtup, Trishtup*, etc.).
  - ***Anvikshiki* 4-*Pramana* Decision Matrix:** Guided analytical worksheet applying Gautama *Nyaya* (*Pratyaksha, Anumana, Upamana, Shabda*) and fallacy (*Hetvabhasa*) checks.

### Product 5 — Vastu Geometry & Shodasha Samskara Knowledge Portal (`Vastu + Kalpa-Mimamsa`)
- **Existing Assets (`PARTIAL`):** `vedic-os/vastu.service.ts`, `frontend/apps/yagya-ashram/`.
- **Planned Deliverables (`PLANNED` after Phase 1A `#donation` cleanup):**
  - Strictly refactored into **portal-based computational directional geometry (`Panchamahabhuta` light/air/zone analyzer) and Shodasha Samskara educational knowledge** (`MOA 3(a)` / `NIC 62011` compliant: zero `#donation` / `दान` buttons, zero physical kits, zero religious charity).

---

## 3. Data Provenance & Rule 10 Constraints (`PLANNED` Schema Guardrails)

- Any future curated table (`vedic_scripture_sources`, `vedic_mantras`, assessment logs) MUST obey:
  - `org_id UUID NOT NULL` + `INDEX (org_id, created_at DESC)` (`Rule 10 §1.1`).
  - Bounded pagination `LIMIT <= 100` on all list endpoints (`Rule 10 §1.3`).
  - Partitioning stays `PLANNED` until a dedicated maintenance migration adds `PARTITION BY` (`Rule 10 §2.3`).
- Every scriptural verse record requires exact `corpus`, `text_name`, `section_ref`, and `verified_by_acharya BOOLEAN DEFAULT FALSE` (only verified entries served publicly; AI assistants never hallucinate verses per `Rule 08 §8` and `Rule 12 §4.3`).

---

## 4. Monetization Mapped to Registered Legal Scope (`OPC + NIC 62011`)

| Tier / Offering | Legal Framing (`Terms §2` / `MOA 3(a)`) | Required Compliance Notice |
|---|---|---|
| **Free Public Access** | Public IKS Research & Educational Utilities | `GLOBAL_FOOTER_DISCLAIMER` + `RESEARCH_OUTPUT_NOTICE` |
| **Digital Computational Reports** | Automated `Kāla-Vidhāna-Śāstra` & Statistical PDF/Web Deliverables | `RESEARCH_OUTPUT_NOTICE` below output; GST invoice |
| **Pro / Scholar Workspace** | SaaS Workspace, Extended Calculations & Encrypted Mobile Sync | `GLOBAL_FOOTER_DISCLAIMER` + Terms/Refund links |
| **Analytical Portal Advisory & Courses** | Software Portal Booking / Analytical Consultation & Online Skill Courses | `RESEARCH_OUTPUT_NOTICE` + `EDUCATIONAL_PROGRAM_NOTICE` |

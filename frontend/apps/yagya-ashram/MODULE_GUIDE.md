# Yagya Ashram Module Guide

## 1. Module Identity
- **Name:** `yagya-ashram` (`@nasven/yagya-ashram`)
- **Type:** Next.js 15 Frontend Application (App Router)
- **Deployment target:** Cloudflare Worker via shared OpenNext configuration (Rule 18).
- **Public Domain:** `www.yagyaashram.com` (configured domain mapping; live routing not verified here)
- **Language:** Hindi (User Interface), English (Code/Commits)
- **Brand:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED / NASVEN

## 2. Technical Scope
- **Framework:** Next.js 15 (App Router)
- **Styling:** Tailwind CSS + PostCSS
- **State/Data:** Pure React (No third-party state managers unless shared)
- **API Communication:** Communicates with the core backend (`backend/services/core-api`)

## 3. Strict Rules (As per Samvidhan — `rules/00-SAMVIDHAN.md`)
1. **Zero External Lock-in:** Do not add Firebase, Vercel, Supabase, or AWS SDKs.
2. **Hindi Only UI:** The entire user interface, including metadata, tags, text,
   and placeholders, MUST be in strict, formal Hindi.
3. **No Secrets:** Do not include any database URLs or backend secrets in code.
4. **Line Limit (Rule 12):** No file should exceed 250 lines.
5. **Branch Rule:** All work on a feature branch; merge to main via pull
   request only (`rules/01-branching-and-git.md`).

## 4. Development Workflow
```bash
npm install --legacy-peer-deps
npm run dev     # local development
npm run build   # production build
npm run lint
```

## 5. Deployment evidence
- **IMPLEMENTED:** shared frontend workflow `.github/workflows/deploy-frontend.yml` builds Next standalone output with shared OpenNext/Worker configuration from `frontend/cloudflare/`.
- The older PM2/VPS frontend steps are historical, not the current deployment guide. Actual live routing and deployment health require separate evidence.
- Build, review and preview through a PR; production changes remain subject to Director approval.

## 6. Component Architecture
- `lib/panchang-calc.ts`: **PARTIAL** local educational model: approximate solar/lunar longitudes, fixed 24.16° sidereal adjustment, approximate sunrise/sunset for fixed Suthaliya coordinates (23.83° N, 77.5° E), and traditional Agni-Vaas classification. Vikram Samvat is not displayed numerically because the earlier Gregorian-year offset did not establish the Chaitradi year boundary; this is not a verified local ephemeris, regional calendar or Grah Laghav engine.
- `DailyPanchangWidget.tsx`: **IMPLEMENTED** date-shifting and display with approximation and fixed-location labels; preserves the research output notice. Numerical accuracy against original texts, location/time-zone generalization and boundary validation are **PLANNED**, not established by build success.
- `AgnihotraVidhi.tsx`: Step-by-step Agnihotra manual, 4 sacred ingredients, and Pratah/Sayam Vedic mantras.
- `YagyaServices.tsx`: 8 flagship Vedic Mahayagyas categorized into daily, health, graha-shanti, and wealth-prosperity tabs.
- `AshramDarshan.tsx`: Digital presentation of Yagyashala, Goshala, Gurukul and related study spaces; physical facilities, counts and current operation are not verified by the component.
- `AshramSchedule.tsx`: Displayed Vedic daily routine; schedule provenance and actual operation require separate verification.
- `AshramProjects.tsx`: Digital presentation of social-spiritual projects; the UI alone does not establish their operational status.
- `YajmanTestimonials.tsx`: Displays published testimonials and valid returned ratings without fabricated fallback; empty and unavailable results are distinct, with retry for unavailable data and user-initiated WhatsApp sharing. Authorship, consent and quoted experiences require independent provenance review; testimonials are not evidence of outcomes.
- `YagyaFaq.tsx`: Shastriya FAQ addressing scriptural authentications, proxy sankalp (प्रतिनिधि विधान), and Agni-Vaas rules.
- `lib/disclaimers.ts` & `ResearchOutputNotice.tsx`: Verbatim `GLOBAL_FOOTER_DISCLAIMER` & `RESEARCH_OUTPUT_NOTICE` compliance registry (`Handbook §5.1–§5.2`, `Rule 20`).
- `VedicShikshaSection.tsx`: Digital Vedic Samskara, Vastu geometry, Panchang mathematics, and Shad-Darshana IKS study showcase (`OPC NIC 62011` compliant — zero donations or UPI collection).
- `MobileQuickBar.tsx`: Responsive bottom navigation bar for mobile devices.
- `YagyaBookingModal.tsx`: Digital Sankalp & advisory registration with printable certificate preview and WhatsApp share support.

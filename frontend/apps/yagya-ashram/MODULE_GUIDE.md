# Yagya Ashram Module Guide

## 1. Module Identity
- **Name:** `yagya-ashram` (`@nasven/yagya-ashram`)
- **Type:** Next.js 15 Frontend Application (App Router)
- **Port:** 3105 (internal loopback only — see `rules/03-infrastructure-vps.md`)
- **PM2 Process:** `nasven-app-yagya-ashram` (see `infrastructure/pm2/ecosystem.config.js`)
- **Public Domain:** `www.yagyaashram.com` (`yagyaashram.com` redirects to www —
  both managed via the hosting panel)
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

## 5. Deploy Flow (production)
1. `git pull --ff-only origin main` on the VPS (repo: nasven-system)
2. `npm --prefix frontend/apps/yagya-ashram install --legacy-peer-deps`
3. `npm --prefix frontend/apps/yagya-ashram run build`
4. `pm2 restart nasven-app-yagya-ashram` (or start via ecosystem config)
5. Domains managed via the hosting panel (`www.yagyaashram.com` -> 3105,
   `yagyaashram.com` -> redirect to www, with the domain's Origin CA
   certificate — same flow as nasven.com/navasanganakah.com).

## 6. Integration
- Ensure all API endpoints match the documented specs in `backend/docs/*.md`.
- Shared UI components should be sourced from `frontend/packages/ui` if available.

## 7. Component Architecture
- `lib/panchang-calc.ts`: Sovereign zero-dependency astronomical Panchang & Agni-Vaas engine. Computes Tithi, Paksha, Nakshatra, Yoga, Karana, and auspicious Agni-Vaas determination.
- `DailyPanchangWidget.tsx`: Interactive Panchang viewer with date-shifting and Agni-Vaas status indicators.
- `YagyaServices.tsx`: 8 flagship Vedic Mahayagyas categorized into daily, health, graha-shanti, and wealth-prosperity tabs.
- `YagyaBookingModal.tsx`: Digital Sankalp booking with formal certificate preview, WhatsApp share link, and print support.
- `YagyaFaq.tsx`: Shastriya FAQ addressing scriptural authentications, proxy sankalp (प्रतिनिधि विधान), and Agni-Vaas rules.
- `DonationSection.tsx`: Transparent donation tiers with instant UPI app integration (`upi://pay?pa=info@navasanganakah.com...`) and corporate trust verification.

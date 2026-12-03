# NASVEN Astrology — Appointment-Based Consultancy Platform Plan

## 1. Core Product Vision (Differentiator vs AstroTalk / AstroSage)
- **Traditional Apps:** Charge users per-minute (creates rush and anxiety).
- **NASVEN Astrology:** **Appointment-Based & Service-Driven Marketplace**.
  - Each verified Astrologer creates their own **Service Catalog** (e.g., *30-min Kundli Analysis — ₹500*, *45-min Marriage Matching — ₹800*, *Vastu Consultation — ₹1,500*).
  - Astrologers set their own **Availability Slots** (days, time windows, buffer time).
  - Users browse **public astrologer profiles** (experience, specialties, ratings), pick a service & time slot, pay upfront, and join via **Voice or Video Call (Jitsi Meet)** or **In-App Chat** at the scheduled time.

---

## 2. Key User Roles & Flows

### A. Astrologer Portal (`frontend/apps/astrology` — Astrologer Dashboard)
1. **Onboarding & Verification:** Profile, experience, specialties (Vedic, KP, Vastu, Numerology), KYC/certificates verified by Admin.
2. **Service Management:** Create/edit services (Title, Description, Duration in mins, Price, Delivery mode: Video/Audio/Chat/Report).
3. **Slot & Calendar Management:** Weekly recurring availability + date-specific overrides.
4. **Session & Earnings:** View upcoming appointments, join **Jitsi Meet** voice/video room, **auto-loaded Kundli & Dasha dashboard** (generated from user's pre-submitted birth details as soon as the call/appointment opens), upload post-session remedies/notes, and track payouts.

### B. User (Client) Flow (`frontend/apps/astrology`)
1. **Discovery:** Filter astrologers by specialty, language, price, rating, and next available slot.
2. **Booking & Payment:** Select service -> Choose available slot -> Enter birth details (DOB, Time, Place) -> Pay via Payment Gateway.
3. **Consultation:** Automatic reminder -> Join **Jitsi Meet** voice/video call or in-app chat (with anti-contact-sharing moderation) -> Receive Kundli PDF (`heavy-worker`) & remedies.

### C. Admin Console (`frontend/apps/admin`)
- Approve/verify astrologers, manage platform commission %, handle disputes/refunds, and view GST-ready transaction logs.

---

## 3. Technical Architecture (Existing `nasven-system` Stack)
- **Frontend Separation:**
  - **Existing `frontend/apps/astrology`:** Remains dedicated to **Astrology Calculations** (Kundli generation, Dasha/Antardasha, Ephemeris, Panchang).
  - **New Consultancy Frontend (e.g. `frontend/apps/astrology-consultancy`):** Dedicated frontend on **Cloudflare Workers** for the 3 panels (User, Astrologer, Admin).
- **Automated Kundli on Call (Shared API):** When a user books an appointment, they submit birth details upfront; as soon as the Jitsi call/session opens, the Astrologer's dashboard automatically fetches and displays the user's Kundli & Dasha chart using the **exact same Kundli/Astrology API** (`core-api`) that powers `frontend/apps/astrology` (zero duplicate calculation logic).
- **Core API:** `backend/services/core-api` (Hono.js on **Google Cloud Run**):
  - Astrologer profiles, services, slot-locking (atomic PostgreSQL transactions to prevent double-booking), bookings, payments, and payouts.
- **Heavy Worker:** `backend/services/heavy-worker` (Python FastAPI on **Google Cloud Run**, private):
  - Ephemeris calculations & automated Kundli/Horoscope PDF generation (`reportlab` / `weasyprint`).
- **Real-time Voice & Video:** **Jitsi Meet** (auto-generated unique room links per appointment, supporting both voice and video calling, with optional custom domain branding and zero per-user licensing limits).
- **Platform Trust & Anti-Leak Controls:** Public astrologer profiles for user trust, while all bookings, payments, and in-app chat/calls stay inside the platform with automated phone-number/contact-sharing detection.
- **Database:** PostgreSQL (`org_id` multi-tenant tables: `astrologers`, `astrology_services`, `astrologer_slots`, `appointments`, `birth_charts`).

---

## 4. Phased Execution Roadmap
- **Phase 1 (MVP):** Astrologer onboarding, service & slot creation, user booking + payment, basic Kundli PDF generation.
- **Phase 2 (Live Sessions):** Jitsi Meet voice/video room automation per booking + in-app chat moderation + automated WhatsApp/Email reminders.
- **Phase 3 (Scale & Payouts):** Automated astrologer payout splits, reviews/ratings, and GST invoice export.

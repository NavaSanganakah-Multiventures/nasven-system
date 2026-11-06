# Aditya Anveshan Swadhyay Vedika (आदित्य अन्वेषण स्वाध्याय वेदिका) - AI Module Guide

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Scope:** `frontend/apps/lms`  
**Package:** `@nasven/lms`  
**Backend API Specification:** `backend/docs/lms.md` (`/api/v1/lms/*`)  

---

## 1. Module Overview & UI Capabilities
Aditya Anveshan Swadhyay Vedika is our sovereign LMS portal designed for Gurukuls, Schools, Colleges, and Self-Study Education Centers:
- **3D Aditya Mandala:** Three.js sacred geometric 3D visualization (`components/AdityaMandala3D.tsx`).
- **Live Vedika (लाइव वेदिका):** Sovereign real-time video classroom and collaborative whiteboard over LiveKit WebRTC (`components/LiveVedikaView.tsx`).
- **Course Marketplace & Curriculum:** Modular course viewer with chapters, lessons, video streaming, and completion tracking (`components/CourseViewerModal.tsx`, `components/CourseCard.tsx`).
- **AI Doubt Solver (जिज्ञासा समाधान):** Real-time student doubt resolver with cognitive explanations (`components/DoubtSolverView.tsx`).
- **Gamification & Learning Path:** Karma points, badges, milestones, and achievements (`components/GamificationView.tsx`, `components/LearningPathView.tsx`).
- **Interactive Quiz Engine & Notes Vault:** Formative assessments with instant feedback, notes repository (`components/QuizEngineView.tsx`, `components/NotesVaultView.tsx`).

---

## 2. In-Repo AI Guardrails (Strict Isolation)
1. **Directory Boundary:** When working on LMS, the AI must STRICTLY operate inside `frontend/apps/lms/`. Never modify files in adjacent applications (`crm/`, `books/`, `astrology/`, etc.) or `backend/`.
2. **API Alignment:** Always align frontend requests and responses with `backend/docs/lms.md`.
3. **Authentication:** Bearer JWT Access Token from `localStorage.getItem('nasven_access_token')` with `org_id` context.

## 3. Multi-Org SaaS (Phase 1+2)
- **Register page:** 2 tabs — "साधक बनें" (student) + "संस्था बनाएँ" (self-service org + OWNER, `POST /auth/register-org`). `?mode=org` direct org tab kholta hai.
- **Org switcher:** Navbar me `OrgSwitcher` dropdown — ek user multiple orgs ka member ho sakta hai; `POST /auth/switch-org` se active org badalta hai (naya token + page reload). Memberships `nasven_memberships` localStorage key me cache hoti hain.
- **"मेरी संस्थाएँ" page:** `/organizations` — saari memberships, role, verification status (PENDING/VERIFIED/REJECTED), active org switch.
- **Org-scoped data:** Dashboard `GET /lms/courses` (org-scoped) use karta hai; cross-org catalog `GET /lms/marketplace` se alag hai.

## 4. School ERP Mode (Phase 3)
- **School-type orgs** (`SCHOOL`/`COLLEGE`/`UNIVERSITY`) ke dashboard me "विद्यालय प्रबंधन" tab dikhta hai — `SchoolErpView` with sub-tabs:
  - कक्षाएँ (`SchoolBatchesView`) — batch create/list + student enrollment
  - दाखिल-खारिज पंजी (`ScholarRegisterPanel`) — statutory student register, UDISE+, Samagra ID, admission records & cryptographic Transfer Certificate (TC) issuance
  - उपस्थिति (`AttendancePanel`) — daily marking (PRESENT/ABSENT/LATE) + own history
  - समय-सारणी (`TimetablePanel`) — period slots per batch
  - अंक/रिपोर्ट (`GradesPanel`) — exam grades + student report card
  - सूचना-पट्ट (`NoticesPanel`) — school announcements
- **Live Vedika (लाइव वेदिका):**
  - WebRTC live classroom powered by sovereign LiveKit server
  - S-Class Low-RAM Collaborative Vector Whiteboard (`WhiteboardCanvas.tsx`) streaming lightweight JSON vector coordinates (< 2 KB/sec)
- APIs in `lib/api-school.ts` (`/lms/school/*`) — sab org-scoped backend par.

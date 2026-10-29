# ADITYANVESHAN SWADHYAYA VEDIKA (आदित्यान्वेषण स्वाध्याय वेदिका)
## Enterprise Microservices Architecture & Scalability Blueprint
**Organization:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED (NASVEN)  
**Target Backend:** `nasven-backend` (Hono.js / Node.js 20/22 on Zoho Catalyst AppSail & Linux VPS)  
**Database:** Centralized PostgreSQL / Zoho Catalyst Datastore (ZCQL) in India Data Center (.in)  
**Security & Compliance:** DPDP Act 2023, Strict Multi-Tenancy (`org_id`, `workspace_id`)

---

## 1. System Topology Overview

```
                                  [ Client Apps ]
                    (Web App on Catalyst AppSail / VPS, Mobile Apps)
                                         |
                                         v
                +-------------------------------------------------+
                |      AppSail & Linux VPS API Gateway (Hono.js)  |
                |  - SSL Termination & Strict Origin Security     |
                |  - Dynamic Port Binding (X_ZOHO_CATALYST_PORT)  |
                |  - JWT Verification & Header Context Injection  |
                +-------------------------------------------------+
                                         |
     +-----------------+-----------------+-----------------+-----------------+
     |                 |                 |                 |                 |
     v                 v                 v                 v                 v
+----------+     +------------+    +-----------+     +------------+    +------------+
|  Auth &  |     |  Course &  |    | Progress  |     |    Live    |    | Assessment |
| Identity |     |  Content   |    | Tracking  |     |   Vedika   |    |   & Quiz   |
| Service  |     |  Service   |    |  Service  |     |  Service   |    |  Service   |
+----------+     +------------+    +-----------+     +------------+    +------------+
     |                 |                 |                 |                 |
     |                 |                 |                 |                 |
     +-----------------+--------+--------+-----------------+-----------------+
                                |
                                v
               +----------------------------------+
               |  Asynchronous Event Bus / Queue  |
               |  (Zoho Catalyst Event Streams)   |
               +----------------------------------+
                                |
                                v
               +----------------------------------+
               |    Gamification & Sadhana Engine |
               |  - Gyan Points (XP) Calculation  |
               |  - Tapasya Streaks (14-day)      |
               |  - Badges & Leaderboards         |
               +----------------------------------+
                                |
                                v
     +-----------------------------------------------------------------------+
     |           Database Tier (PgBouncer Connection Pooling)                |
     |  - Primary Write Instance (India DC - Zoho Catalyst Datastore ZCQL)   |
     |  - Read Replicas for Course Catalog & Leaderboards                    |
     +-----------------------------------------------------------------------+
```

---

## 2. Core Microservices Breakdown

### Service 1: API Gateway (Zoho Catalyst AppSail / Linux VPS)
- **Role:** Central entry point for all traffic.
- **Responsibilities:**
  - Enforces CORS domain allowlist (`*.nasven.com`, `*.navasanganakah.com`, `*.onslate.com`).
  - Validates JWT session tokens and strips untrusted client headers.
  - Injects verified context headers: `x-user-id`, `x-org-id`, `x-workspace-id`, `x-user-role`.
  - Rate-limiting (token bucket algorithm) to protect downstream microservices.

### Service 2: Identity & Student Profile Service (`/api/auth/*`)
- **Role:** Student identity, authentication, profile metadata, and RBAC.
- **Database Scope:** Owns `lms_student_profiles`.
- **Interaction:**
  - Generates signed JWTs upon authentication.
  - Exposes `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`.

### Service 3: Course & Content Catalog Service (`/api/lms/courses/*`)
- **Role:** Course metadata, syllabus tree, modules, lessons, and video/audio stream URLs.
- **Traffic Profile:** Heavy READ (98% reads, 2% writes).
- **Database Scope:** Owns `lms_courses`, `lms_modules`, `lms_lessons`.
- **Scalability Strategy:**
  - Static syllabus cached with in-memory caching and Redis/Zet cache.
  - Read-queries directed to Database Read Replicas.

### Service 4: Progress Tracking Service (`/api/lms/progress/*`)
- **Role:** Records real-time student playback progress, lesson completion, and overall course percentages.
- **Traffic Profile:** High-frequency write traffic.
- **Database Scope:** Owns `lms_enrollments`, `lms_lesson_progress`.
- **Scalability Strategy:**
  - Client sends batched heartbeat pings rather than per-second updates.
  - When `is_completed: true` is triggered, emits an asynchronous event to the Event Bus.

### Service 5: Gamification & Sadhana Service (`/api/lms/gamification/*`)
- **Role:** Computes Gyan Points (XP), maintains Tapasya daily streaks, awards badges, and calculates live leaderboards.
- **Traffic Profile:** Event-driven consumer + Read-heavy leaderboard queries.
- **Database Scope:** Owns `lms_gamification_profiles`, `lms_xp_transactions`, `lms_badges`, `lms_student_badges`.
- **Scalability Strategy:**
  - Decoupled from the critical path of video playback.
  - In-memory cache for instantaneous Top 50 leaderboard rankings.

### Service 6: Live Vedika & Real-Time WebRTC Service (`/api/calls/*` & `/api/lms/live/*`)
- **Role:** Orchestrates live classroom sessions, WebRTC token generation, live polling, and hand-raising queues.
- **Database Scope:** Owns `lms_live_sessions`, `lms_live_attendees`, `lms_live_polls`, `lms_live_poll_votes`.
- **Scalability Strategy:**
  - WebRTC media routing handled via SFU on AppSail and VPS media relays.
  - Ephemeral chat and polling live in WebSockets (Pub/Sub).

### Service 7: Assessment & Quiz Service (`/api/lms/quizzes/*`)
- **Role:** Serves timed assessments, validates answers server-side, and generates scorecards.
- **Database Scope:** Owns `lms_quizzes`, `lms_quiz_questions`, `lms_quiz_attempts`.

---

## 3. Communication Patterns

| Interaction | Protocol | Example Flow | Rationale |
|---|---|---|---|
| **Client to Gateway** | HTTPS / WSS | Frontend -> AppSail / VPS Gateway | Unified secure ingress |
| **Gateway to Microservice** | HTTP/2 (Hono.js) | Gateway -> Progress Tracking Service | Ultra-low latency (<10ms) |
| **Progress to Gamification** | Async Pub/Sub | `LESSON_COMPLETED` Event -> Queue -> Gamification Worker | Non-blocking background compute |
| **Live Vedika Media** | WebRTC (UDP) | Student Client <-> AppSail / VPS SFU | Sub-50ms low latency video |
| **Real-Time Polls & Chat** | WebSockets | Student Client <-> Catalyst Pub/Sub | Instant bidirectional push |

---

## 4. Zero-Code-Change VPS & AppSail Portability Protocol

1. **Port Binding:**
   - Zoho Catalyst AppSail binds dynamically via `X_ZOHO_CATALYST_LISTEN_PORT`.
   - Dedicated Linux VPS binds via `PORT`.
   - Unified `server.js` resolves: `process.env.X_ZOHO_CATALYST_LISTEN_PORT || process.env.PORT || 3000`.

2. **Database Portability:**
   - Central PostgreSQL / Zoho Catalyst Datastore connected via connection pooling string in `DATABASE_URL`.

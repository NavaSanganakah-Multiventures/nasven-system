# NASVEN Multi-Org SaaS Platform — Design Document (Zoho One-Class, Superior)

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN
**Status:** DRAFT — Sir ke approval ke liye
**Scope:** Multi-tenant self-service SaaS — School / Gurukul / University / Business orgs on the LMS platform

---

## 1. Vision (Sir ka aadesh)

Ek SaaS platform jisme:
1. **Koi bhi vyakti apna School / Gurukul / University / Institution khud create kar sake** (self-service signup, bina superadmin ki madad ke).
2. **Org verification** ho — superadmin verify kare, phir org full power se chale.
3. **Subscription-based operation** — free plan se shuru, paid plans upgrade karke zyada students/courses.
4. **Org apne students/teachers jode** — teacher-director-staff accounts org ke andar banein.
5. **Student bhi khud login kare** — ek hi user account se.
6. **Ek user account = multiple orgs ki membership** — jaise ek teacher do schools me padhata hai.
7. **Active org concept** — user ek waqt me sirf EK org ke context me kaam kare; switch kar sake. Org ko pata rahe ki uska member aur kahan-kahan juda hai.
8. **School-type org ko school ERP mode** — batches, students, attendance, timetable, grades, TC — sab records ek hi jagah.

---

## 2. Current State (jo already ready hai)

| Component | Status |
| :-- | :-- |
| `organizations` table (id, name, slug, org_type, terminology_config, is_active) | ✅ Ready |
| `organization_members` (org_id, user_id, role, permissions) — multi-membership possible | ✅ Ready |
| `subscription_plans` — 4 plans (Community Free ₹0, Gurukul Pro ₹1999, School ERP Enterprise ₹4999, Universal Master ₹9999) with quotas (max_users, max_students, max_courses) | ✅ Ready |
| `organization_subscriptions` (status, billing_cycle, current_period_end) | ✅ Ready |
| `GET /subscriptions/plans`, `GET /subscriptions/entitlements`, `POST /subscriptions/subscribe` | ✅ Ready |
| School ERP backend (batches, scholar register, attendance, timetable, grades, announcements, TC) | ✅ Backend ready |
| Superadmin tenant creation (`POST /system/tenants`) | ✅ Ready (PR #13) |
| Member management (`POST /auth/users` with password, role validation) | ✅ Ready (PR #13) |
| LMS org-scoped courses (`GET /lms/courses`) | ✅ Ready (PR #13) |
| Marketplace (cross-org public catalog) | ✅ Ready |

**Jo missing hai (is document ka core):**
- ❌ Public self-service org registration (abhi sirf superadmin se banta hai)
- ❌ Org verification status (PENDING / VERIFIED / REJECTED)
- ❌ Active-org switching (JWT me single orgId hai, switch ka koi rasta nahi)
- ❌ `GET /auth/my-orgs` (user ki saari memberships dekhne ka API)
- ❌ `x-org-id` header security gap (koi bhi OWNER dusre org ka data dekh sakta hai)
- ❌ Quota enforcement (plan limits cross karne par rok nahi hai)
- ❌ LMS frontend me multi-org UI (org switcher, "Meri Sansthayen" page, school-mode tabs)

---

## 2b. Enterprise Identity Model (Sir ka nirdesh — IMMUTABLE PRINCIPLE)

**"Pehle hamesha user account banna chahiye; organization create karne ke liye user ka account pehle se hona zaroori hai."**

```
User Account (identity)  ← hamesha pehle banta hai (email + password)
      │
      ├── Organization A (OWNER — khud banayi)
      ├── Organization B (TEACHER — kisi school ne joda)
      └── Organization C (STUDENT — admission liya)
```

| Rule | Detail |
| :-- | :-- |
| R1 | **Account first:** koi bhi org create karne se pehle user ka email+password account hona chahiye |
| R2 | **Org creation authenticated:** `POST /auth/create-org` sirf logged-in user ke liye — org banate hi wo us org ka OWNER ban jata hai |
| R3 | **Org delete ≠ account delete:** org hatne par sirf membership hat-ti hai, user account zinda rehta hai (identity alag, membership alag) |
| R4 | **Ek account = N orgs:** ek hi email se kai orgs me OWNER/TEACHER/STUDENT roles |
| R5 | **Naya user school kholna chahe:** (1) account banaye (student register hi kaafi hai), (2) login karke "नई संस्था बनाएँ" kare |

**Legacy cleanup:** `POST /auth/register-org` (account+org ek saath) ko 2-step me badal diya jayega — frontend ab pehle account banayega, phir `create-org` call karega. `signup` with `orgName` bhi deprecated hoga (org create ab sirf authenticated path se).

---

## 3. Data Model Changes (Additive Migration 0011)

### 3.1 `organizations` — new columns
```sql
ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING';
  -- PENDING | VERIFIED | REJECTED

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS verified_by UUID;  -- superadmin user id

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS contact_email VARCHAR(255);

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(30);

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS rejection_reason VARCHAR(500);
```

### 3.2 `users` — new column (multi-org support)
```sql
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS last_active_org_id UUID;
  -- Yaad rakhta hai ki user ne aakhri baar kaunsa org active rakha tha
```

### 3.3 Indexes (Rule 02/04 ke mutabik composite B-Tree)
```sql
CREATE INDEX IF NOT EXISTS idx_orgs_verification_status
  ON organizations (verification_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_org_members_user_role
  ON organization_members (user_id, is_active, role);
```

---

## 4. Org Lifecycle (जीवन-चक्र)

```text
[1] USER self-signup "Apna School/Gurukul banayein"
        │  (name, org_type, contact email/phone, owner details)
        ▼
[2] ORG CREATED  (verification_status = PENDING)
        │  Owner turant login kar sakta hai
        │  Limited mode: apne org me courses/members manage ✅
        │  Public marketplace listing ❌ (jab tak VERIFIED nahi)
        │  Paid plan subscribe ❌ (sirf verification ke baad)
        ▼
[3] SUPERADMIN VERIFIES (admin.nasven.com → Tenants → Verify/Reject)
        │  VERIFIED: org full power (public courses, paid plans, school ERP)
        │  REJECTED : rejection_reason + email; org edit karke re-submit
        ▼
[4] SUBSCRIBE (free by default → Pro/Enterprise/Universal)
        │  Quotas enforce: max_users / max_students / max_courses
        ▼
[5] OPERATE — school ERP mode (SCHOOL type) ya learning mode (GURUKUL)
```

**Important:** PENDING org ke OWNER ka apne org me poora control rahega (courses, members) — sirf bahar ki duniya (marketplace, paid upgrade) restricted hai. Isse spam/fake orgs public catalog me nahi aate, lekin genuine users ka kaam nahi rukta.

---

## 5. Auth & Multi-Org Membership Model

### 5.1 Login Response (naya shape)
```json
{
  "success": true,
  "data": {
    "user": { "id": "...", "email": "...", "fullName": "..." },
    "memberships": [
      { "orgId": "org-a", "orgName": "Adarsh Gurukul", "orgType": "SCHOOL",
        "role": "OWNER", "verificationStatus": "VERIFIED", "isActive": true },
      { "orgId": "org-b", "orgName": "Nasven Academy", "orgType": "GURUKUL",
        "role": "STAFF", "verificationStatus": "VERIFIED", "isActive": false }
    ],
    "activeOrgId": "org-a",
    "tokens": { "accessToken": "...", "refreshToken": "..." }
  }
}
```
- JWT me `orgId = activeOrgId` hamesha rahega — backend ke saare queries isi se isolate hote hain.
- `memberships` se user ko pata rahta hai ki wo aur kaunse orgs me hai (Sir ki requirement #7).

### 5.2 Naye Endpoints

| Endpoint | Method | RBAC | Purpose |
| :-- | :-- | :-- | :-- |
| `POST /auth/register-org` | POST | Public | Self-service org + OWNER creation (PENDING) |
| `GET /auth/my-orgs` | GET | Authenticated | User ki saari memberships + active org |
| `POST /auth/switch-org` | POST | Authenticated | `{ orgId }` — membership verify karke naya token (15m) jisme naya active orgId |
| `GET /system/tenants/pending` | GET | Superadmin | Verification queue |
| `POST /system/tenants/:id/verify` | POST | Superadmin | VERIFIED |
| `POST /system/tenants/:id/reject` | POST | Superadmin | REJECTED + reason |
| `POST /system/tenants/:id/suspend` | POST | Superadmin | is_active=false (payment/abuse) |

### 5.3 Security — `x-org-id` gap ka ilaaj
**Aaj ki problem:** rbacMiddleware `x-org-id` header ko bina membership check ke maan leta hai — koi bhi OWNER dusre org ka data access kar sakta hai.

**Naya rule (is plan me):**
1. `x-org-id` header **poori tarah ignore** hoga (normal users ke liye). Active org sirf JWT ke `orgId` se aata hai.
2. Org switch karne ka **ek hi rasta** hoga: `POST /auth/switch-org` — jo database me `organization_members` row verify karta hai, tabhi naya token deta hai.
3. Superadmin (isSuperAdmin claim) kisi bhi org ka data dekh sakta hai — platform administration ke liye.
4. Har write endpoint (`createCourse`, `addOrgMember`, etc.) pehle membership check karega: `SELECT 1 FROM organization_members WHERE org_id=$1 AND user_id=$2 AND is_active=TRUE`.

**Result:** Org A ka OWNER ab Org B ka data kabhi nahi dekh sakta, jab tak Org B ka owner usse apne org me member na banaye.

---

## 6. Roles & Permission Matrix

| Role | Apne org me kya kar sakta hai | Kisse banta hai |
| :-- | :-- | :-- |
| OWNER | Sab kuch: courses, members, batches, grades, subscription, org settings | Self-signup (PENDING) ya superadmin |
| ADMIN (निदेशक) | Courses, members (OWNER nahi), school ERP — subscription nahi | OWNER banata hai |
| MANAGER (प्रबंधक) | Courses, batches, grades | OWNER/ADMIN |
| STAFF (आचार्य/शिक्षक) | Apne batches, attendance, grades | OWNER/ADMIN |
| STUDENT (साधक) | Courses dekhna/enroll, quizzes, notes, doubts | Self-register ya owner add kare |

---

## 7. Subscription & Quota Enforcement

### 7.1 Plan Quotas (existing table se)
| Plan | max_users | max_students | max_courses | Price |
| :-- | :-- | :-- | :-- | :-- |
| Community Gurukul (Free) | 2 | 50 | 2 | ₹0 |
| Gurukul Digital Pro | 10 | 500 | unlimited (-1) | ₹1999/माह |
| School ERP Enterprise | 50 | unlimited | unlimited | ₹4999/माह |
| Universal Master | unlimited | unlimited | unlimited | ₹9999/माह |

### 7.2 Enforcement points
- **Course create:** `COUNT(lms_courses WHERE org_id)` >= max_courses aur max != -1 → 402 error: "Plan ki seema poori — upgrade karein"
- **Member add:** `COUNT(organization_members)` >= max_users → same error
- **Student enroll:** `COUNT(lms_scholar_register WHERE status='STUDYING')` >= max_students → same error
- Entitlements API pehle se `used/max` calculate karta hai ✅ — frontend isi se "X of Y used" dikhayega.

### 7.3 Subscription flow
1. Org VERIFIED hone ke baad hi paid subscribe allowed (PENDING me nahi).
2. `POST /subscriptions/subscribe` (existing) — plan select, receipt email (existing MailerService).
3. Payment gateway baad me joda jayega (abhi self-service activation + invoice record).

---

## 8. School ERP Mode (org_type = SCHOOL)

School org ke LMS dashboard me alag tabs (backend endpoints pehle se ready):
- **Batches** — create/list, students enroll (`/lms/school/batches`)
- **Scholar Register (दाखिल-खारिज पंजी)** — scholar add/update, TC issue (`/lms/school/scholars`)
- **Attendance** — daily record (`/lms/school/attendance`)
- **Timetable** — slots (`/lms/school/timetable`)
- **Grades** — exam grades (`/lms/school/grades`)
- **Announcements** — school notices (`/lms/school/announcements`)
- **Certificates & TC** — issue/verify (`/lms/school/tc`, `/lms/school/certificates`)

Sab tables me `org_id` hai — records ek hi jagah, org ke andar. GURUKUL/UNIVERSITY types ko same tabs, terminology_config se naam change (उदा. "Batch" → "शाखा").

---

## 9. Frontend Screens (LMS)

| Screen | Content |
| :-- | :-- |
| Register page | 2 tabs: "साधक बनें" (student) + "संस्था बनाएँ" (org+OWNER) |
| Navbar | Org switcher dropdown (memberships list, switch, "नई संस्था") |
| "मेरी संस्थाएँ" page | Har org: name, role, verification status badge, plan, quota usage bar, upgrade button |
| Dashboard (SCHOOL org) | School ERP tabs (batches/students/attendance/timetable/grades/TC) |
| Dashboard (GURUKUL org) | Current learning tabs + member management |
| Plans page | 4 plans cards, compare, "Upgrade" button (subscribe API) |
| Admin portal (Tenants) | Pending queue, Verify/Reject buttons, verification details |

---

## 10. Phase-wise Execution Plan

| Phase | Content | Branch |
| :-- | :-- | :-- |
| **P1** | Migration 0011 + register-org + my-orgs + switch-org + verify/reject/suspend + x-org-id lock + membership check middleware | `feat/multi-org-core` |
| **P2** | LMS frontend: org switcher, "मेरी संस्थाएँ", register-org tab, verification status UI | `feat/multi-org-frontend` |
| **P3** | School ERP tabs in LMS dashboard + terminology_config se labels | `feat/school-erp-ui` |
| **P4** | Quota enforcement + plans page + upgrade flow | `feat/subscription-enforcement` |

Har phase: branch → PR → CI → merge → VPS deploy (Rule 01/05). Backend docs (`backend/docs/*.md`) same turn me update.

---

## 11. Risks & Mitigations

| Risk | Mitigation |
| :-- | :-- |
| Fake/spam orgs | PENDING state + marketplace block + superadmin verification |
| Cross-org data leak | x-org-id lock + membership check on every write + org_id filter (already) |
| Free plan abuse | Quota enforcement (P4) + suspend endpoint |
| Migration risk | Additive only (ADD COLUMN IF NOT EXISTS), atomic transactions |
| Existing users break | Login response me `memberships` + `activeOrgId` ADD kar rahe hain (backward compatible — purane fields bhi rahenge) |
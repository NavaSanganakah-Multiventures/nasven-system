# Moodle + School System Plan (PLANNED)

**Status:** PLANNED — design only. No code, no install in this PR.
**Branch:** `docs/moodle-school-plan` (from `origin/main`, Rule 01)

## Decision (Director instruction)

दोनों काम चाहिए: **(1)** Moodle-जैसी गहरी learning (quiz, assignment, grading,
certificate), **(2)** schools के लिए system (scholar register, TC, attendance,
fees record)। Login/auth एक ही रहेगा और core एक ही रहेगा — सारे access और
सारे calls core-api से ही handle होंगे।

## Research summary (2026-12, open source checked)

| Option | Learning depth | School side | Database | हमारे नियमों पर |
|---|---|---|---|---|
| **Moodle 5.3 LTS** | सबसे गहरी (quiz types, assignment, gradebook, SCORM/H5P, plugins) | नहीं (course attendance तक सीमित) | PostgreSQL 17+ ✅ | ✅ free OIDC (`auth_oidc`) — एक ही login संभव |
| OpenEduCat (Odoo) | दोनों एक system में होने का दावा | ✅ पूरा ERP | Python + PostgreSQL ✅ | ⚠️ पूरा Odoo ERP उठाना पड़ेगा; OIDC/community-vs-enterprise pilot में verify होगा |
| Frappe Education + LMS | LMS अलग app | ✅ fees/admission/attendance/timetable | MariaDB ❌ (PG experimental) | ❌ Rule 02 §7 fail |
| Gibbon | उथली; गहराई के लिए इसका Moodle module | ✅ school MIS मज़बूत | PHP + MySQL ❌ | ❌ दोनों नियम fail |
| ClassroomIO / LearnHouse | Corporate training focus | ❌ school नहीं | PostgreSQL ✅ | ❌ OIDC/SSO paid enterprise में; ClassroomIO 7 services, 8 GB RAM recommended |

**निष्कर्ष:** कोई एक ready-made system हमारी शर्तें (PostgreSQL + free OIDC +
कम RAM + एक core) पूरी नहीं करता। इसलिए दो हिस्से, एक core:

## Architecture (Slice A + B)

```
                         ┌──────────────────────────────┐
Student/Teacher ──OIDC──▶│ account.nasven.com (core-api)│  ← एक ही login (Rule 02 §5)
                         │  users · payments · fees     │
                         └──────┬───────────────┬───────┘
              enrollment API    │               │  school records
                                ▼               ▼
                        ┌────────────┐  ┌──────────────────┐
                        │  Moodle    │  │ School module    │
                        │ (learning) │  │ (core-api के अंदर)│
                        └────────────┘  └──────────────────┘
```

- **Database:** उसी Neon PostgreSQL server पर अलग `moodle_db` (Moodle की
  अपनी tables); school data `nasven_db` में (additive migration)।
  दोनों में कोई cross-table access नहीं — सिर्फ़ API/webhook।
- **Moodle PHP में रहेगा** — अलग container, core-api (Node) को छुएगा नहीं।
  PHP-FPM worker limits + OPcache + container RAM/CPU सीमा के साथ
  (धीमापन भाषा से नहीं, sizing से आता है — pilot में load test होगा)।

## Slice A — Moodle pilot (learning)

1. **Install:** `docker-compose.yml` में profile `learning` के साथ Moodle
   service (loopback port, Caddy ही public gateway — Rule 02 §3)।
   PHP 8.3/8.4, cron CLI से हर मिनट, `moodledata` अलग volume।
   Moodle 5.3 LTS (PostgreSQL 17 minimum — Neon version pilot में verify)।
2. **Login:** `auth_oidc` plugin → issuer `https://api.nasven.com`
   (हमारा OIDC provider, migration 0066), manual login बंद।
   Moodle में shadow user बनेगा; password कभी Moodle में store नहीं।
3. **Enrollment:** core-api ही करेगा — subscription/fee active होते ही
   Moodle web-service API से enrollment; token केवल VPS `.env` में।
   Moodle में कोई payment plugin नहीं लगेगा।
4. **Domain:** hosting panel से `learn.nasven.com` → Moodle port,
   Cloudflare Origin CA cert (Rule 02 §4 — panel से ही, हाथ से Caddyfile नहीं)।
5. **Pilot gates:** एक test course (quiz + assignment + certificate) →
   OIDC login test → 50 concurrent quiz load test → RAM माप
   (core-api/heavy-worker के साथ साझा VPS पर)। Gate fail हो तो Moodle
   अलग server पर खिसकाया जाएगा (DB/files शुरू से अलग हैं)।
6. **Backup:** `moodle_db` dump + `moodledata` volume, off-server copy (Rule 11)।

## Slice B — School module (core-api में, TypeScript)

Rule 20 में पहले "Vedic school module" का निर्णय लिखा जाएगा (नियम: निर्णय
पहले rules में, फिर code)। फिर additive migrations (number implementation
PR के समय `main` देखकर; `0086` merge हो चुका है, `0087` n8n bridge plan
में आरक्षित है) — हर table में `org_id` + composite index (Rule 04 §6.4),
`school_` prefix (retire हुई `lms_*` namespace दोबारा नहीं):

| Table / क्षेत्र | काम |
|---|---|
| `school_scholars` | Scholar register: SR/GR number (org में unique), UDISE PEN, Samagra/State ID, नाम, DOB (अंक+शब्द), guardian, category, status (`STUDYING`/`TC_ISSUED`/`STRUCK_OFF`/`ALUMNI`), central `users` से optional link |
| `school_transfer_certificates` | TC: TC/book number, leaving date/reason, working days, conduct, `is_dues_cleared` (payments से जाँच), SHA-256 `verification_hash` + QR — public verify endpoint पर न्यूनतम जानकारी ही |
| `school_certificates` | Character/Bonafide — heavy-worker PDF से |
| `school_academic_years`, `school_classes`, `school_sections` | Session ढाँचा (org-scoped) |
| `school_attendance` | Daily attendance register (Phase 2) |
| `school_fee_structures` | Fees — मौजूदा payments/subscriptions से जुड़ा, नया payment gateway नहीं |

Endpoints: `/api/v1/school/*` — JWT + RBAC (OWNER/ADMIN), org सिर्फ़ JWT से
(body का org_id कभी नहीं), हर query में `org_id` predicate (tenant guard CI)।
हर endpoint के साथ `backend/docs/school.md`, MODULE_GUIDE और mock-DB test
(Rule 06 §4–5)। Frontend: पहले admin app में school views; dedicated
`frontend/apps/school` बाद के slice में।

## Slice C — Linkage (दोनों का जोड़)

- Admission/enrollment core-api में होते ही छात्र Moodle में enroll होगा
  (Slice A step 3); student की पहचान दोनों जगह central `user_id` से।
- Course completion Moodle से webhook → core-api में record; TC/certificate
  बनाते समय dues और completion की जाँच core-api ही करेगा (Rule 02 §10.4
  के अनुसार org_id कभी बाहर से नहीं आएगा)।

## Risks

- **Neon + Moodle:** pooled connection और serverless compute पर Moodle के
  लंबे queries की गति pilot में मापी जाएगी; ज़रूरत पड़ी तो `moodle_db`
  अलग Neon project/server पर जाएगी (connection बदलना ही होगा)।
- **साझा VPS RAM:** Moodle (PHP-FPM pool) + heavy-worker (WeasyPrint) +
  core-api — container limits अनिवार्य; load test ही क़ाबू रखेगा।
- **AGPL/GPL:** Moodle GPLv3 — internal use ठीक; modifications distribute
  किए तो source देना होगा। Plugins के licence अलग से जाँचेंगे।
- **Migration number collision:** n8n plan (`0087`) और session-policy
  (`0086`, merged) के बाद के नंबर implementation पर ही तय होंगे।

## Rollback

- Moodle: service बंद करना ही rollback है; `moodle_db` स्वतंत्र है,
  core-api अप्रभावित रहेगा।
- School module: additive tables orphan harmless; ज़रूरत पर DROP +
  schema mirror revert (FK क्रम में)।

## Verification (implementation PRs के लिए)

```bash
# Moodle pilot
docker compose --profile learning config -q
# OIDC login: test student → account.nasven.com → Moodle session, manual login अस्वीकृत

# School module
npm run build:node                 # tsc --noEmit
npm run ci:check-limits            # Rule 12
npm run ci:verify-db               # schema symmetry (CI Postgres पर)
NODE_ENV=test npx tsx backend/tests/test-school-module.ts
```

## इस PR की सीमा

यह PR **केवल plan** है: कोई code, compose या migration बदलाव नहीं,
कोई server install नहीं। Implementation अलग-अलग PRs में आएगी —
पहले Moodle pilot, फिर school module (Rule 20 निर्णय के बाद)।

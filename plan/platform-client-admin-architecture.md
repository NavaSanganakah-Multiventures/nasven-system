# Platform Architecture — Client Portal, Central Admin, Per-Product Panels

**Date:** 2026-12-14 · **Status:** PLAN (approval pending)
**Companion:** `plan/client-web-scraper-plan.md` (scraper infra)

## उद्देश्य (Goal)

- Tool **सिर्फ़ हमारी team के लिए** है (public नहीं)।
- कोई client आए → वो अपना **GitHub account connect** कर सके → पूरा
  process (connect → scraping → design → development → live) **client
  portal** पर दिखे।
- हमारी team central admin से **हर client** की चीज़ें access कर सके।
- **सब कुछ अलग-अलग, एक central core के साथ** — ताकि features आसानी से
  जुड़ें, system साफ़-सुथरा और सुरक्षित रहे।

## मौजूदा नींव (जो already है, इसी पर बनेगा)

- **एक ही login:** `account.nasven.com` (OIDC SSO) — "एक पहचान, हर platform"
- **एक ही central users table** (Rule 02) + organizations/`organization_members`
- **Central Admin app** (`admin.nasven.com`) — hosting/VPS config, domains,
  vartalekh-management view पहले से इसी में है
- **Per-product consoles:** Astrology console, Vartalekh dashboard/admin,
  Consult portal — पहले से अलग panels हैं
- Superadmin IP allowlist + audit trail पहले से central admin में है

## Proposed Architecture (3 Layers, 1 Core)

```
┌─────────────────────────────────────────────────────────────┐
│ CENTRAL CORE ADMIN  (sirf aap/team superadmin)              │
│ VPS config, domains, scraper config, users/orgs, secrets    │
│ status, audit logs — sab clients, sab products              │
├─────────────────────────────────────────────────────────────┤
│ PER-PRODUCT ADMINS (alag panels, same login, role-based)    │
│ Vartalekh Admin │ Astrology Console │ Consult Admin         │
│ (har panel sirf apna module dekhega)                        │
├─────────────────────────────────────────────────────────────┤
│ CLIENT PORTAL (har client ko apna chhota portal)            │
│ Apna project status, GitHub connect status, scraper report, │
│ deliverables/files, invoices — sirf APNA data               │
└─────────────────────────────────────────────────────────────┘
        │                │                    │
        └──────── एक ही Backend Core API ──────┘
                 users + organizations (org_id har sawaal me)
        Scraper service (VPS container, sirf backend call karega)
```

### Layer 1 — Central Core Admin (सिर्फ़ आप/team)
- VPS configuration, domains/hosting, scraper service config, सभी clients
  की सूची, users/roles management, audit logs
- **Client admin panel से अलग** — clients इसे कभी नहीं देखेंगे
- Superadmin IP allowlist पहले से लागू है

### Layer 2 — Per-Product Admins (Vartalekh, Astrology, ...)
- हर product का अपना panel (जैसे Vartalekh के लिए अलग, Astrology के लिए अलग)
- Login एक ही (SSO), लेकिन **role-based access**: Vartalekh admin को सिर्फ़
  Vartalekh panel खुलेगा, Astrology console नहीं
- फायदा: एक product में feature जोड़ने से दूसरा disturb नहीं होता

### Layer 3 — Client Portal (हर client के लिए)
Client login करके देखे:
- **GitHub connect status** — Connected ✓ / repo name / last sync
- **Process timeline** — Website received → Scraping → Design →
  Development → Live (हर stage की date)
- **Scraper report** — उसकी site का extracted content, links audit,
  screenshots (scraper API client को कभी direct नहीं दिखेगा)
- **Deliverables** — files, preview links, invoices

### Client Connect Flow (GitHub)
1. Client portal में "Connect GitHub" बटन
2. GitHub OAuth/App consent (minimal scopes — सिर्फ़ ज़रूरी repos)
3. Token encrypted vault में store (server-side)
4. Portal पर status: `GitHub connected · repo: client/site · last sync: ...`
5. Team central admin से उसी client का repo/content/scrape access करे

### Data Model (Central Core)
- `users` (एक ही table, Rule 02), `organizations` (हर client = एक org),
  `organization_members` (roles: `superadmin` / `team_admin` /
  `module_admin` / `client_owner` / `client_member`)
- Client-work tables (org-scoped): `client_projects`,
  `client_github_connections`, `client_project_events` (timeline),
  `scrape_jobs` (url, status, result ref) — **हर query में org_id check**
  (cross-client leak असंभव बनाने के लिए isolation tests के साथ)

### Scraper की जगह
Scraper service central core की infra है (VPS container, loopback-only)।
Client portal / admin से job submit होगी → backend queue → scraper →
result client के portal में। Scraper कभी public नहीं, client को सिर्फ़
output दिखेगा, tool नहीं।

## Security Summary
- एक login (SSO) + roles; panels अलग-अलग पर data core एक
- हर client का data org_id से isolated; cross-tenant tests अनिवार्य
- GitHub tokens encrypted; minimal scopes; audit log हर access का
- Central admin पर IP allowlist (मौजूद); VPS config सिर्फ़ central में

## Phases (Approval के बाद)
1. **Central Admin में "Clients" section** — client record, GitHub connect
   (OAuth), process timeline events
2. **Client Portal** — client login → अपना status/dashboard (GitHub status,
   timeline, deliverables)
3. **Scraper integration** — admin/portal से job submit, results portal में
4. **Per-product panels को central roles से link** (Vartalekh/Astrology
   consoles role-based) — panels रहेंगे वही, access central से govern होगा

## निर्णय जो आपसे चाहिए
1. Clients के लिए GitHub connection: **GitHub App** (cleaner, per-repo
   permission) या साधारण **OAuth**? (Recommendation: GitHub App)
2. Client Portal अलग subdomain (`client.nasven.com` / `portal.navasanganakah.com`)
   या central account app के अंदर एक portal section?
   **तय हो गया (2026-12-14):** अलग subdomain `client.nasven.com`
   (`frontend/apps/client-portal`); `portal.navasanganakah.com` नहीं अपनाया गया।
3. पहले **Central Admin "Clients" + GitHub connect** बनाऊँ, फिर portal?
   (Recommendation: यही क्रम — data/pehle, UI baad में)

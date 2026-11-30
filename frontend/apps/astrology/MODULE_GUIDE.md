# Astrology NASA Frontend — MODULE_GUIDE

**App:** `frontend/apps/astrology` (`@nasven/astrology`)
**Port:** 3104 (rule 03 port table: "Astrology (planned)")
**Domain:** `astro.nasven.com` (and `astrology.nasven.com`)
**PM2 name:** `nasven-app-astrology` (ecosystem entry active)
**Backend:** `backend/services/core-api/src/modules/astrology/` — API doc `backend/docs/astrology.md`

## 1. Module Isolation Rules

1. AI is directory me sirf `frontend/apps/astrology/` me kaam karega —
   backend, adjacent apps (`lms/`, `crm/`, …), rules/ ya infra ko na chhue.
2. Calculation/backend calls sirf `lib/tools.ts` aur `lib/api-client.ts` se —
   pages me direct `fetch` nahi.
3. UI copy Hindi/Devanagari allowed; code identifiers English (rule 06).

## 2. Architecture (भविष्य की गणित सेवा के लिए)

```
lib/api-client.ts   ← BASE URL config (NEXT_PUBLIC_ASTROLOGY_API_BASE_URL)
lib/tools.ts        ← har endpoint ka typed wrapper (sirf yahin API hoti hai)
lib/consultations.ts ← appointment booking, slot availability, tracking & admin APIs
lib/birth-query.ts  ← URL birth query prefill / serialization helpers
lib/auth.ts         ← register/login/me/logout + token/API-key storage
lib/types.ts        ← API response types
components/*        ← AuthProvider, Navbar, Footer, BirthDetailsForm, QueryBirthForm, SavedKundlisSection, KundliSvg, Consult* …
app/*               ← pages (landing, auth, pricing, dashboard, consult, consult/manage, tools/* including ashtakavarga, varga, lalkitab, bnn, ephemeris)
```

**Design rule (Director's direction):** hamari ALAG GANIT SERVICE jab banegi
(apna khud ka ganit code, alag service), tab calculation swap sirf
`lib/api-client.ts` ke base URL ya `lib/tools.ts` me hoga — UI me koi badlav
nahi. Isliye pages kabhi seedha `fetch` nahi karte.

## 3. Auth Model

- Token localStorage me: `astrology_nasa_access_token`, `astrology_nasa_api_key`
  (core LMS keys se alag — koi clash nahi).
- Calculation requests `authMode: 'auto'` — API key available ho to
  `x-api-key`, warna `Authorization: Bearer`.
- Register ke baad API key **ek baar** dikhti hai (backend ke mutabik);
  dashboard me hamesha copy kar sakte hain.

## 4. SVG Kundli

- `POST /chart/svg` se raw `image/svg+xml` aata hai — `KundliSvg` component
  me display (uttar/dakshin style + D1..D60 varga selector).
- SVG hamare apne API ka trusted output hai; dobara sanitize nahi hota.

## 5. Local Run

```bash
npm --prefix frontend/apps/astrology install
# .env.local (gitignored):
#   NEXT_PUBLIC_ASTROLOGY_API_BASE_URL=http://127.0.0.1:3000/api/v1/astrology
npm --prefix frontend/apps/astrology run dev   # → http://127.0.0.1:3104
```

## 6. Deploy Flow (VPS)

1. PR merge → VPS `git pull --ff-only origin main`
2. `npm --prefix frontend/apps/astrology install`
3. `npm --prefix frontend/apps/astrology run build`
4. PM2: ecosystem entry `nasven-app-astrology` active → `pm2 start ecosystem.config.js && pm2 save`
5. Hosting panel: add domain `astrology.nasven.com` → port 3104 → cert → Apply

## 7. Follow-up (alag PR me)

- Rule 03 §4 PM2 naam-suchi me `nasven-app-astrology` jodna
  (rules changes ke liye dedicated PR — rule 08).

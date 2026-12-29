# Astrology Jyotish API Documentation

**Base URL:** `https://api.nasven.com/api/v1/astrology`  
**Brand:** NASVEN — Vedic Jyotish & Ephemeris Engine\
**Origin:** Rewritten from `NavaSanganakah-Multiventures/astrology-api` per NASVEN rules.  
**SSO Integration:** Unified Single Sign-On across the retained `*.nasven.com` applications (`astrology.nasven.com`, `admin.nasven.com`, `account.nasven.com`, `www.nasven.com`).  
**Constitutional Rule 02.5:** Universal Identity & Single User Table Law — All accounts reside strictly in `users`. Obsolete `astrology_users` dropped via Migration `0020`.

All calculation endpoints support:
- **Dashboard & Cross-App Portal:** `Authorization: Bearer <access_token>` header (or cross-domain SSO cookie). Attributed as `source: 'dashboard'` and consumes the user's monthly `dashboard_limit` (100 calculations/month on Free tier). Also supports optional explicit header `x-nasven-source: dashboard`.
- **External Public API:** `x-api-key: <api_key>` header (without Bearer token, or with `x-nasven-source: api`). Attributed as `source: 'api'` and consumes the user's monthly `api_limit` (50 calls/month on Free tier).
- **Public Guest Access (same public namespace):** Anonymous visitors must call `https://api.nasven.com/api/v1/public/astrology/*`, not `/api/v1/astrology/*`. The public namespace runs the same calculators behind an IP-rate-limited quota (50 calculations/day per IP) and never touches a real user's account or quota. Exceeding it returns HTTP 429 (`GUEST_LIMIT_REACHED`). Calling the metered `/api/v1/astrology/*` calculation routes without a credential returns HTTP 401 (`MISSING_CREDENTIALS`).
- **Public Read-Only Data:** `GET /api/v1/public/astrology/panchang` and `GET /api/v1/public/astrology/muhurat/today` are cached, unauthenticated, read-only endpoints for the website and crawlers (no quota, no DB writes).

### CORS & Origin Security Policy
- Official domains (`*.nasven.com`, `*.navasanganakah.com`, `*.yagyaashram.com`), local loopbacks (`localhost`, `127.0.0.1`), and cloud preview environments (`*.run.app`, `*.googleusercontent.com`, `*.usercontent.goog`) are whitelisted.
- Public B2B/B2C API consumers sending `x-api-key` are allowed from any origin.
- The official frontend (`frontend/apps/astrology`) uses Next.js server-side rewrites (`/api/v1/:path*` -> `http://127.0.0.1:3000/api/v1/:path*`), ensuring 100% same-origin requests in the browser with zero CORS overhead.

Errors use the NASVEN envelope:
`{ "success": false, "error": { "code": "...", "message": "..." } }`.
Reverse-search and chart-SVG calculation exceptions return generic 400 messages;
internal exception text is not included in the public response.
Synastry and Prashna calculation exceptions use generic 500 messages; internal
exception text is not returned to clients.
Calculation validation errors use `INVALID_INPUT` with a specific safe message.
Unexpected calculator exceptions preserve the endpoint error code and HTTP status
but return a generic message (400/404/500); internal exception text is never public.
Public Graha Laghava source-input failures return `400 INVALID_INPUT` with the
stable message `Invalid source input.`; engine exception text is never exposed.
Graha Laghava malformed JSON returns `400 INVALID_JSON` (`Request body must be
valid JSON.`), while a non-object body returns `400 INVALID_INPUT`
(`Request body must be a JSON object.`).
Sankranti calculation exceptions preserve `SANKRANTI_SEARCH_FAILED` with generic
400/404 messages; internal exception text is not included in the public response.
Quota exhaustion returns HTTP 402 (`QUOTA_EXCEEDED`).

---

## 1. Unified Authentication & Single Sign-On (SSO)

Astrology accounts are 100% harmonized with the central `users` table:
1. **Universal User Table Law (Rule 02.5):**
   - No separate user tables. All accounts exist exclusively in `users`.
   - Domain-specific extensions like API keys and usage tracking reside in `astrology_api_keys`, `astrology_api_usage`, and `astrology_kundlis`, all referencing `users(id) ON DELETE CASCADE`.
2. **Instant Cross-Portal Zero-Click SSO:**
   - Any user registered via Central Auth (`account.nasven.com`, `/api/v1/auth/*`) is automatically provisioned with an active `astrology_api_keys` row and default `'free'` plan tier.
   - Cross-subdomain cookie `nasven_access_token` (`Domain=.nasven.com`) enables seamless login across `account.nasven.com` and `astrology.nasven.com` without re-entering credentials.
3. **One Central Auth Gateway (Rule 02 §5.3):**
   - Registration, login, refresh, logout and session verification exist **only** at `POST/GET /api/v1/auth/*` (`register`, `login`, `refresh`, `logout`, `me`).
   - The astrology module has **no** `/astrology/auth/*` routes. It never grows a second auth system; `GET /api/v1/astrology/profile` only reads the module's extension data (plan, API key, usage) after the shared session guard has verified the identity.
   - Central registration automatically provisions an `astrology_api_keys` row (SHA-256 digest + last4 only, migration `0064` — plaintext keys are never stored or returned at registration). The owner reveals a usable key exactly once via `POST /api/v1/astrology/profile/api-key/regenerate`, which also rotates: the previous key stops working immediately. `GET /profile` returns `api_key: null` plus `api_key_last4` for masked display.

### `POST /api/v1/auth/register`
- **Headers:** `Content-Type: application/json`
- **Body:** `{ "fullName": "Pandit Ji", "email": "user@nasven.com", "password": "securePassword123" }`
- **Status:** `201 Created`
- **Response:**
  ```json
  {
    "success": true,
    "data": {
      "user": { "id": "...", "email": "user@nasven.com", "fullName": "Pandit Ji" },
      "tokens": { "accessToken": "eyJhbGciOi...", "refreshToken": "...", "expiresIn": "15m" },
      "astrologyApiKey": "sk_live_..."
    }
  }
  ```

### `POST /api/v1/auth/login`
- **Headers:** `Content-Type: application/json`
- **Body:** `{ "email": "user@nasven.com", "password": "securePassword123" }`
- **Status:** `200 OK`
- **Response Headers:** `Set-Cookie: nasven_access_token=<jwt>; Domain=.nasven.com; Path=/; SameSite=Lax; Secure`
- **Response:**
  ```json
  {
    "success": true,
    "data": {
      "user": { "id": "...", "email": "user@nasven.com", "fullName": "Pandit Ji" },
      "tokens": { "accessToken": "eyJhbGciOi...", "refreshToken": "...", "expiresIn": "15m" }
    }
  }
  ```

- **2FA accounts:** when the account has two-factor authentication enabled, a
  successful password check returns `200 OK` with a challenge instead of a
  session:
  ```json
  { "success": true, "data": { "requiresTwoFactor": true, "twoFactorToken": "...", "method": "EMAIL_OTP", "expiresIn": "5m" } }
  ```
  The website must ask for the emailed code and call
  `POST /api/v1/auth/2fa/verify` with `{ twoFactorToken, code }`; only that
  response contains `tokens`. A challenge is **not** a login — treating it as
  one leaves the visitor on a protected page without a session.

### `GET /api/v1/astrology/profile`
- **Headers:** `Authorization: Bearer <access_token>`
- **Status:** `200 OK`
- **Note:** Not an auth route — it returns the astrology extension profile for the identity verified by the central session guard.
- **Response:**
  ```json
  {
    "success": true,
    "data": {
      "user": {
        "id": "e32f23bd-3b28-400f-b2f2-f4d211057d4e",
        "name": "Pandit Ji",
        "email": "user@nasven.com",
        "plan": "free",
        "joined_at": "2026-11-01T10:00:00Z",
        "api_key": null,
        "api_key_last4": "a1b2",
        "api_key_status": "active"
      },
      "limits": {
        "dashboard": 100,
        "api": 50
      },
      "usage": {
        "month": "2026-11",
        "api_calls": 3,
        "dashboard_calls": 12
      }
    }
  }
  ```

### Session expiry contract (all portals)
- A dead token returns HTTP 401 with `TOKEN_EXPIRED` or `INVALID_TOKEN` (never
  a module-specific code), matching the central auth middleware.
- The frontend must never render the backend sentence. It clears the stale
  credential and sends the person to `/login?next=<safe-path>&reason=session_expired`.
- Anonymous-capable tool calls fall back to `/api/v1/public/astrology/*`
  instead of blocking the visitor with a 401.
- The admin console shows its login modal with the same "session expired"
  notice, so both auth surfaces behave identically.

---

## 2. Calculation Endpoints Summary

| Endpoint | Method | Description |
|---|---|---|
| `/astro` | POST | Planetary positions, house cusps, ascendant, selectable Ayanamsha & Geocentric/Topocentric frame |
| `/dasha` | POST | Vimshottari Mahadasha / Antardasha |
| `/dasha/ashtottari` | POST | Ashtottari Dasha system (108 yrs) |
| `/dasha/yogini` | POST | Yogini Dasha system (36 yrs) |
| `/gochar` | POST | Transit analysis against natal chart |
| `/transit/rashi` | POST | Rashi entry/exit search |
| `/transit/nakshatra` | POST | Nakshatra entry/exit search |
| `/varga` | POST | Divisional charts (D1, D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45, D60) |
| `/panchang` | POST | Tithi, Vaar, Nakshatra, Yoga, Karana |
| `/ephemeris` | POST | Daily planetary positions |
| `/ashtakvarga` | POST | Sarvashtakavarga & Bhinnashtakavarga tables |
| `/shadbala` | POST | Authentic Parashari 6-fold planetary strength calculation (BPHS) |
| `/bhavachalit` | POST | Equal / Sripati bhava chalit cusps |
| `/sankranti` | POST | Solar ingress into rashis |
| `/lalkitab` | POST | Lal Kitab planetary debits/credits & remedies |
| `/mandochch` | POST | Aphelion/perihelion & apsis points |
| `/numerology` | POST | Mulank, Bhagyank, Name number |
| `/reverse` | POST | Reverse date search (Nashta Jataka) from Nakshatras, Padas, Rashis or Degrees |
| `/chart/svg` | POST | North/South Indian kundli SVG chart |
| `/matchmaking/ashtakoot` | POST | 36-point Guna Milan |
| `/matchmaking/synastry` | POST | Western planetary aspect comparison |
| `/muhurat/vivah` | POST | Auspicious wedding muhurat windows |
| `/weather/rain` | POST | Classical astro-meteorology rainfall forecast |
| `/weather/saptnadi` | POST | Sapta Nadi chakra analysis |
| `/bnn/yogas` | POST | Bhrigu Nandi Nadi combination yogas |
| `/bnn/timing` | POST | BNN progression timing |
| `/bnn/career-marriage` | POST | BNN life focus predictions |
| **`/yogas`** | POST | **Classical Parashari Raja, Dhana, Mahapurusha & Viparita Yogas** |
| **`/doshas`** | POST | **Manglik (with Pariharas), Kaal Sarp (12 types), Kemdruma & Pitra Doshas** |
| **`/kundli/comprehensive`** | POST | **All-in-one Kundli analysis combining Yogas and Doshas** |
| **`/jaimini`** | POST | **7 Chara Karakas (AK to DK), Karakamsha Lagna & 12 Arudha Padas (AL, UL)** |
| **`/kp`** | POST | **KP Placidus Cusps, Sub-Lords, 4-Fold Significators & Ruling Planets** |
| **`/sadesati`** | POST | **Shani Sade Sati 3-phase timeline, Kantaka/Ashtama Dhaiya & Lifecycle Cycles** |
| **`/varshphal`** | POST | **Tajika Solar Return, Muntha, Varsheshwara, Tajika Yogas & Sahams** |
| **`/prashna`** | POST | **Instant Horary (Prashna Kundli) query outcome analysis** |
| **`/muhurat/choghadiya`** | POST | **Real-time Day & Night Choghadiya (Amrit, Shubh, Labh, Char, Kaal)** |
| **`/muhurat/advanced`** | POST | **Planetary Horas, Rahu Kaal, Yamaghanta, Abhijit & Brahma Muhurta** |
| **`/muhurat/timings`** | POST | **Daily Shubh/Ashubh timings (Rahu Kaal, Yamaghanta, Gulika, Abhijit, Brahma)** |
| **`/reports/deep`** | POST | **Generate comprehensive deep report (JSON or async PDF job)** |
| **`/reports/:job_id`** | GET | **Poll deep report PDF generation job status** |

---

## 2.1 Ayanamsha Systems & Observer Coordinate Frames

The NASVEN astrology engine supports classical Vedic astronomical frameworks with complete precision:

### 1. Supported Ayanamsha Systems (`ayanamsa`)
| Key | System Name | Classical Standard / Baseline | Approx Value (2026) |
|---|---|---|---|
| `LAHIRI` (default) | Chitra Paksha (N.C. Lahiri) | Indian Astronomical Ephemeris Standard (Spica at 180° / Libra 0°) | 24° 13' 15" (~24.221°) |
| `RAMAN` | B.V. Raman | Sri B.V. Raman classical ephemeris | 22° 46' 08" (~22.769°) |
| `KP` | Krishnamurti Padhdhati (KP) | K.S. Krishnamurti stellar system | 24° 08' 35" (~24.143°) |
| `YUKTESHWAR` | Sri Yukteshwar | Holy Science (Kaivalya Darsanam) equinoctial model | 21° 27' 07" (~21.452°) |
| `TRUE_CHITRA` | True Chitra Paksha | Real-time observation of Spica (Alpha Virginis) | ~24.234° |
| `SURYA_SIDDHANTA` | Surya Siddhanta | Traditional canonical Surya Siddhanta rate | ~23.865° |
| `SAYANA` | Sayana / Tropical | Western Tropical zodiac (Ayanamsha = 0.0°) | 0° 00' 00" (0.000°) |

### 2. Observer Coordinate Frames (`observerType` / `calculationMode`)
- **`geocentric` (Recommended Default):** Calculations originate from the center of Earth. This is the classical Brihat Parashara Hora Shastra (BPHS) standard across traditional Vedic astrology.
- **`topocentric`:** Calculations incorporate local observer coordinates, altitude, and diurnal parallax. Moon positions shift by up to ~1.0° relative to geocentric coordinates due to the Moon's proximity to Earth.

---

## 2.2 Core Planetary Calculations (`POST /astro`)

- **URL:** `https://api.nasven.com/api/v1/astrology/astro`
- **Method:** `POST`
- **Headers:** `Content-Type: application/json`, `x-api-key: <key>` or `Authorization: Bearer <jwt>`
- **Request Body:**
  ```json
  {
    "year": 1990,
    "month": 5,
    "day": 15,
    "hour": 14,
    "minute": 30,
    "second": 0,
    "latitude": 23.9167,
    "longitude": 76.9167,
    "timezoneOffset": 5.5,
    "ayanamsa": "LAHIRI",
    "observerType": "geocentric"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "julianDay": 2448027.875,
      "ayanamsa": {
        "name": "Lahiri (Chitra Paksha)",
        "system": "LAHIRI",
        "value": 23.7314
      },
      "calculationMode": "geocentric",
      "planets": {
        "lagna": { "name": "लग्न", "sayana": 186.18, "nirayana": 162.45, "rashi": 6, "rashiName": "कन्या", "nakshatra": 13, "nakshatraName": "हस्त", "nakshatra_swami": "चंद्र", "bhav": 1 },
        "sun": { "name": "सूर्य", "sayana": 54.28, "nirayana": 30.55, "latitude": 0.0, "dailySpeed": 0.96, "isRetrograde": false, "rashi": 2, "rashiName": "वृषभ", "nakshatra": 3, "nakshatraName": "कृत्तिका", "nakshatra_swami": "सूर्य", "bhav": 9 },
        "moon": { "name": "चंद्र", "sayana": 307.85, "nirayana": 284.12, "latitude": 1.2, "dailySpeed": 13.1, "isRetrograde": false, "rashi": 10, "rashiName": "मकर", "nakshatra": 22, "nakshatraName": "श्रवण", "nakshatra_swami": "चंद्र", "bhav": 5 }
      }
    }
  }
  ```

### 2.3 BPHS Verification & Calculation Integrity Notes
- **Shadbala (`POST /shadbala`):** Navamsha follows elemental starts (`Aries=0, Capricorn=9, Libra=6, Cancer=3`); Saturn gains Ojha-Yugma Bala in odd signs/navamshas (only Moon & Venus gain in even); Moon Paksha Bala runs `0 -> 60` from Amavasya to Purnima continuously in both pakshas; weekday uses local sunrise-to-sunrise Vaar; longitudes use geocentric frame.
- **Muhurat & Panchang (`/muhurat/*`, `/panchang`, `/kp`):** Night Choghadiya uses the classical `+5` shift from Day Choghadiya start; `/muhurat/advanced` uses the requested local calendar weekday and searches actual next-day sunrise; `/panchang` and `/kp` use local sunrise-anchored weekday for pre-sunrise queries; `/muhurat/vivah` `resolveRashi` honours optional `timezoneOffset` via `localToUTC`.
- **Matchmaking (`/matchmaking/ashtakoot`, `/matchmaking/synastry`):** Revati Yoni is Elephant (`1`, paired with Bharani; enemy Lion); Jupiter–Mercury Graha Maitri score is `0.5` (Enemy + Neutral); `/matchmaking/synastry` delegates all 8 kootas to the shared `koota-scores` / `koota-dosha-scores` engine (preserving response keys `varna, vashya, tara, yoni, maitri, gana, bhakoot, nadi, totalScore, maxScore`).
- **Varshphal & Prashna (`/varshphal`, `/prashna`):** `/varshphal` searches the exact geocentric sidereal Solar Return (Varshpravesh), uses local sunrise/sunset for `isDay`, applies the Tajika elemental Day/Night Tri-Rashi Lord table, evaluates all 7 classical planets with actual daily speeds, and wraps `isApplying` properly across `0°/360°` and retrograde motion. `/prashna` shifts `now` by `timezoneOffset` when time fields are omitted so the default chart represents the current instant.
- **Ashtakavarga (`POST /ashtakvarga`):** `bav-rules.ts` and the offline Flutter mirror (`flutter/astrology-offline` `0.29.1+53`) both use BPHS Venus-from-Mars `[3, 5, 6, 9, 11, 12]` (Pt. Ganesh Datta Pathak v.7 `कुजाद्धीभवापोक्लिमेषु` & R. Santhanam Ch. 66), keeping Venus = `52` and Sarvashtakavarga = `337` (CI-enforced by `verify-ashtakavarga-tables.ts`).
- **Consultancy, Plans & Billing (`/consultations/*`, `/astrologers/*`, `/plans`, `/billing/*`):** `GET /plans` derives `price_inr` from `COALESCE(r.amount_paise, a.price_inr * 100) / 100.0` (so yearly plans report `9990` / `19990` instead of monthly base price). ISO date inputs validate real calendar dates (`isValidIsoDate`); legacy slot availability and creation both filter `astrologer_id IS NULL`; astrologer status updates enforce atomic `ALLOWED_TRANSITIONS` (`409 INVALID_STATUS_TRANSITION`) and send confirmation notifications only when `status = 'CONFIRMED'`; specialty filtering matches English DB tags and Hindi aliases case-insensitively; HTTP `500` responses sanitize internal error strings; migration `0107_repair_astrology_utf8_copy.sql` repairs legacy mojibake rows in `astrology_consultation_services` and `razorpay_plans`.

---

---

## 3. Comprehensive Vedic Endpoints Specifications

### 3.1 Parashari Yogas (`POST /yogas`)
- **URL:** `https://api.nasven.com/api/v1/astrology/yogas`
- **Method:** `POST`
- **Headers:** `Content-Type: application/json`, `x-api-key: <key>` or `Authorization: Bearer <jwt>`
- **Request Body:**
  ```json
  {
    "year": 1990, "month": 1, "day": 1, "hour": 10, "minute": 30,
    "timezoneOffset": 5.5, "latitude": 28.6139, "longitude": 77.209
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "totalYogasFound": 3,
      "yogas": [
        {
          "name": "बुधादित्य योग (Budhaditya Yoga)",
          "category": "Raja",
          "planets": ["Sun", "Mercury"],
          "description": "सूर्य और बुध एक ही राशि में स्थित हैं।",
          "fruits": "प्रखर प्रशासनिक क्षमता, बौद्धिक वर्चस्व व सम्मान।",
          "strength": "High"
        }
      ]
    }
  }
  ```

### 3.2 Vedic Doshas & Pariharas (`POST /doshas`)
- **URL:** `https://api.nasven.com/api/v1/astrology/doshas`
- **Method:** `POST`
- **Request Body:** Same as `/yogas`.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "manglik": {
        "hasManglik": false,
        "severity": "None",
        "pariharas": ["मेष राशि में लग्नस्थ मंगल होने से दोष निरस्त होता है।"],
        "effectiveConclusion": "यद्यपि मंगल भाव स्थिति से मांगलिक लक्षण हैं, परंतु परिहार लागू होने से प्रभाव क्षीण है।"
      },
      "kaalSarp": {
        "hasKaalSarp": false,
        "type": "None",
        "category": "None",
        "description": "ग्रह संतुलित रूप से वितरित हैं।",
        "remedy": "शुभ।"
      },
      "generalDoshas": {
        "kemdruma": { "hasDosha": false, "isCancelled": true, "note": "केंद्र में शुभ ग्रह होने से परिहार हो गया।" }
      }
    }
  }
  ```

### 3.3 Jaimini Karakas & Arudha Padas (`POST /jaimini`)
- **URL:** `https://api.nasven.com/api/v1/astrology/jaimini`
- **Method:** `POST`
- **Request Body:** Same as `/yogas`.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "lagnaRashi": 11,
      "karakas": [
        {
          "code": "AK",
          "nameHindi": "आत्मकारक",
          "nameEn": "Atmakaraka",
          "planet": "JUPITER",
          "degreeInSign": 28.45,
          "signName": "मिथुन",
          "significance": "आत्मा, जीवन लक्ष्य, सर्वोच्च आध्यात्मिक मार्गदर्शक"
        }
      ],
      "karakamsha": { "signIndex": 9, "signName": "धनु", "navamshaPada": 9 },
      "arudhaPadas": [
        { "house": 1, "code": "AL", "name": "आरूढ़ लग्न (Arudha Lagna)", "signName": "मकर", "signLord": "शनि" },
        { "house": 12, "code": "UL", "name": "उपपद लग्न (Upapada Lagna)", "signName": "कन्या", "signLord": "बुध" }
      ]
    }
  }
  ```

### 3.4 KP Astrology Sub-Lords & Significators (`POST /kp`)
- **URL:** `https://api.nasven.com/api/v1/astrology/kp`
- **Method:** `POST`
- **Request Body:** Same as `/yogas`.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "cusps": [
        {
          "house": 1, "cusp": 321.45,
          "kp": { "signLord": "Saturn", "starLord": "Jupiter", "subLord": "Mercury", "subSubLord": "Venus" }
        }
      ],
      "rulingPlanets": {
        "ascendantSignLord": "Saturn",
        "ascendantStarLord": "Jupiter",
        "moonSignLord": "Saturn",
        "moonStarLord": "Rahu",
        "dayLord": "Moon",
        "primaryRulingPlanets": ["Saturn", "Jupiter", "Rahu", "Moon"]
      }
    }
  }
  ```

### 3.5 Shani Sade Sati & Dhaiya Tracker (`POST /sadesati`)
- **URL:** `https://api.nasven.com/api/v1/astrology/sadesati`
- **Method:** `POST`
- **Request Body:**
  ```json
  {
    "year": 1990, "month": 1, "day": 1, "hour": 10, "minute": 30,
    "timezoneOffset": 5.5, "latitude": 28.6139, "longitude": 77.209,
    "transitYear": 2026
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "natalMoonRashi": 11,
      "natalMoonRashiName": "कुंभ",
      "birthYear": 1990,
      "currentStatus": {
        "isUnderSadeSati": true,
        "isUnderDhaiya": false,
        "statusText": "जातक पर वर्तमान में शनि साढ़े साती का द्वितीय चरण (शिखर) चल रहा है।",
        "currentPhase": "द्वितीय चरण (Peak / शिखर)",
        "recommendations": ["प्रतिदिन हनुमान चालीसा का पाठ करें।", "शनिवार को पीपल में दीपक लगाएं।"]
      },
      "lifecycleCycles": [
        {
          "cycleNumber": 1,
          "cycleName": "प्रथम चक्र (बाल्यावस्था/युवावस्था)",
          "phases": [
            { "phaseName": "प्रथम चरण (उदय / Rising Phase)", "signName": "मकर", "approxStartYear": 2020, "approxEndYear": 2023 },
            { "phaseName": "द्वितीय चरण (शिखर / Peak Phase)", "signName": "कुंभ", "approxStartYear": 2023, "approxEndYear": 2025 }
          ]
        }
      ]
    }
  }
  ```

### 3.6 Day & Night Choghadiya (`POST /muhurat/choghadiya`)
- **URL:** `https://api.nasven.com/api/v1/astrology/muhurat/choghadiya`
- **Method:** `POST`
- **Request Body:** `{ "year": 2026, "month": 11, "day": 4, "latitude": 28.6139, "longitude": 77.209 }`
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "date": "2026-11-04",
      "sunrise": "2026-11-04T01:06:00.000Z",
      "sunset": "2026-11-04T12:02:00.000Z",
      "dayChoghadiya": [
        { "name": "लाभ (लाभप्रद)", "type": "Labh", "ruler": "Mercury", "isAuspicious": true, "startTime": "...", "endTime": "..." },
        { "name": "अमृत (सर्वोत्तम)", "type": "Amrit", "ruler": "Moon", "isAuspicious": true, "startTime": "...", "endTime": "..." }
      ]
    }
  }
  ```

### 3.7 Deep Vedic Astrology Report & PDF Async Export (`POST /reports/deep`)
- **URL:** `https://api.nasven.com/api/v1/astrology/reports/deep`
- **Method:** `POST`
- **Headers:** `Content-Type: application/json`, `Authorization: Bearer <jwt>` (or `x-api-key: <key>`)
- **Request Body:**
  ```json
  {
    "nativeName": "Acharya Pandit Dheerendra Tripathi",
    "year": 1990,
    "month": 5,
    "day": 15,
    "hour": 14,
    "minute": 30,
    "place": "Biaora, Rajgarh, MP",
    "latitude": 23.9167,
    "longitude": 76.9167,
    "timezoneOffset": 5.5,
    "ayanamsa": "LAHIRI",
    "observerType": "geocentric",
    "exportPdf": true
  }
  ```
- **Synchronous Response (`200 OK` when `exportPdf` is false or omitted):**
  ```json
  {
    "success": true,
    "data": {
      "nativeName": "Acharya Pandit Dheerendra Tripathi",
      "dob": "1990-05-15",
      "tob": "14:30",
      "place": "Biaora, Rajgarh, MP",
      "lagnaRashi": 6,
      "ayanamsa": { "name": "Lahiri (Chitra Paksha)", "key": "LAHIRI", "value": 23.7314, "formatted": "23° 43' 53\"" },
      "calculationMode": "geocentric",
      "planets": { ... },
      "yogas": [ ... ],
      "totalYogas": 8,
      "doshas": { "manglik": { ... }, "kaalSarp": { ... }, "generalDoshas": { ... } },
      "dashaTree": { ... }
    }
  }
  ```
- *(Compliance Note: Gemstone fields `lifeStone` / `beneficStone` are intentionally omitted from synchronous JSON and PDF outputs per Rule 20.)*
- **Asynchronous Accepted Response (`202 Accepted` when `exportPdf` is true):**
  ```json
  {
    "success": true,
    "message": "Astrology deep report generated; PDF export dispatched to background worker.",
    "data": {
      "jobId": "f78d91c2-9014-41e9-9184-b91c890204ab",
      "status": "PENDING",
      "statusEndpoint": "/api/v1/astrology/reports/f78d91c2-9014-41e9-9184-b91c890204ab",
      "report": { ... }
    }
  }
  ```

### 3.8 Deep Report PDF Generation Job Status (`GET /reports/:job_id`)
- **URL:** `https://api.nasven.com/api/v1/astrology/reports/:job_id`
- **Method:** `GET`
- **Headers:** `Authorization: Bearer <jwt>` (or `x-api-key: <key>`)
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "jobId": "f78d91c2-9014-41e9-9184-b91c890204ab",
      "status": "COMPLETED",
      "downloadUrl": "/api/v1/storage/public/horoscope_f78d91c2-9014-41e9-9184-b91c890204ab_1730876543.pdf",
      "outputFileId": "ed8bd474-f10e-49eb-b3db-5315fd5e63ab",
      "result": {
        "file_name": "horoscope_f78d91c2-9014-41e9-9184-b91c890204ab_1730876543.pdf",
        "file_size": 24580,
        "native_name": "Acharya Pandit Dheerendra Tripathi",
        "download_url": "/api/v1/storage/public/horoscope_f78d91c2-9014-41e9-9184-b91c890204ab_1730876543.pdf",
        "storage_key": "public/astrology_reports/horoscope_f78d91c2-9014-41e9-9184-b91c890204ab_1730876543.pdf",
        "is_public": true
      },
      "createdAt": "2026-11-06T05:40:00.000Z",
      "updatedAt": "2026-11-06T05:40:02.000Z"
    }
  }
  ```
- **PDF Generation Specifications:**
  - Standard Vedic Janma Kundli layout with company branding (**NAVASANGANAKAH MULTIVENTURES / NASVEN**).
  - Prominently displays selected Ayanamsa name & degrees along with Calculation Frame (`Geocentric` vs `Topocentric`).
  - High-precision North Indian Diamond Kundli Chart (लग्न कुण्डली चक्र) diagram with 12 houses and planetary placements.
  - Planetary Nirayana degrees, Signs, Nakshatras, and Houses table.
  - Classical Parashari Yogas, Manglik/Kaal Sarp analytical markers, and ethical self-study lifestyle framing (zero gemstone remedies per Rule 20).
  - Automatically indexed in PostgreSQL `media_files` table, streamable via UUID (`/api/v1/storage/public/:outputFileId`) or filename (`/api/v1/storage/public/:filename`).
        "file_name": "horoscope_f78d91c2-9014-41e9-9184-b91c890204ab_1730876543.pdf",
        "file_size": 24580,
        "native_name": "Acharya Pandit Dheerendra Tripathi",
        "download_url": "/api/v1/storage/public/horoscope_f78d91c2-9014-41e9-9184-b91c890204ab_1730876543.pdf"
      },
      "createdAt": "2026-11-06T05:40:00.000Z",
      "updatedAt": "2026-11-06T05:40:02.000Z"
    }
  }
  ```

---

## 4. CORS, Domains & Preflight Security Specification

Astrology endpoints can be called from browser frontend single-page apps (`astro.nasven.com`, `astro.navasanganakah.com`, local development `localhost:3104`) as well as third-party API keys:

1. **Allowed Preflight Headers (`Access-Control-Allow-Headers`):**
   - `Content-Type`: Mandatory for JSON payloads (`application/json`).
   - `x-api-key`: API key for automated or public consumers.
   - `Authorization`: Bearer JWT token for dashboard and cross-portal SSO sessions.
   - `x-org-id`: Multi-tenant organization context.
   - `x-client-version`: Application client version tracking.
   - `Accept`: Content negotiation header.
   - `X-Requested-With`: Standard AJAX indicator.

2. **Allowed Preflight Methods (`Access-Control-Allow-Methods`):**
   - `GET, POST, PUT, PATCH, DELETE, OPTIONS`

3. **Domain & Origin Whitelist (`checkAllowedOrigin`):**
   - Production domains: `*.nasven.com`, `nasven.com`, `*.navasanganakah.com`, `navasanganakah.com`.
   - Development environments: `http://localhost:*`, `http://127.0.0.1:*`.

4. **Production Routing (Caddy v2):**
   - `https://astro.nasven.com` & `https://astrology.nasven.com` -> Port 3104 (TLS via `/etc/ssl/nasven/cert.pem`)
   - `https://astro.navasanganakah.com` -> Port 3104 (TLS via `/etc/ssl/nasven/navasanganakah.com/cert.pem`)

---

## 5. Consultancy & Appointment Booking API (`/api/v1/astrology/consultations`)

Allows both unauthenticated visitors (guests) and signed-in portal users to book Vedic astrology consultations, stores client contact and birth details directly on `astrology_appointments` (Phase D1: no `crm_contacts` read or write), supports optional Razorpay payment for paid consultation tiers, and provides Superadmin appointment management.

**Status (`Rule 06 §4.5`):** IMPLEMENTED — the consultation flow is Neon PostgreSQL only (Hyperdrive on Workers, local PostgreSQL on the VPS) and has no Cloudflare D1 dependency.

**One shared appointment database (migration `0063`):** both `astrology.nasven.com` and the Acharya PDT site (`www.acharypdt.com`) book into `astrology_appointments`. The origin site is recorded in `source_channel` (`astrology` by default, `acharypdt` when the Acharya site sends `sourceChannel: "acharypdt"`), so the superadmin queue at `/console` shows both sites' requests with an origin badge and slot conflicts are resolved against one calendar. Unknown channels are refused (`400 INVALID_SOURCE_CHANNEL`). The Acharya site's former local SQLite server (`acharya.db`) is retired; CORS allows `acharypdt.com` origins for this API.

### `GET /consultations/services`
- **Auth:** Public
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "services": [
        {
          "id": "uuid",
          "slug": "initial-callback",
          "title": "प्रारंभिक परामर्श अनुरोध (निःशुल्क)",
          "duration_minutes": 15,
          "fee_paise": 0,
          "currency": "INR",
          "product_code": null,
          "supported_modes": ["call"]
        }
      ],
      "slots": ["10:00 AM", "11:00 AM", "12:00 PM", "03:00 PM", "04:00 PM", "05:00 PM", "06:00 PM", "07:00 PM"]
    }
  }
  ```

### `GET /consultations/availability?date=YYYY-MM-DD`
- **Auth:** Public
- **Response (`200 OK`):** `{ "success": true, "data": { "date": "2026-12-01", "slots": [{ "slot": "10:00 AM", "available": true }] } }`
- **Errors:** `400 INVALID_DATE`

### `POST /consultations`
- **Auth:** Optional `Authorization: Bearer <access_token>` (Guest allowed)
- **Body:**
  ```json
  {
    "serviceSlug": "initial-callback",
    "clientName": "राघव शर्मा",
    "phone": "+919876543210",
    "email": "raghav@example.com",
    "birthDate": "1994-05-12",
    "birthTime": "08:30",
    "birthPlace": "Bhopal",
    "latitude": 23.2599,
    "longitude": 77.4126,
    "timezoneOffset": 5.5,
    "topic": "करियर एवं जन्मपत्रिका विश्लेषण",
    "consultationMode": "call",
    "preferredDate": "2026-12-01",
    "preferredSlot": "11:00 AM",
    "notes": "प्रारंभिक परामर्श अनुरोध"
  }
  ```
- **Response (`201 Created`):** `{ "success": true, "message": "...", "data": { "appointment": { "id": "uuid", "token": "CONS-2026-A1B2C3D4E5F6", "status": "PENDING", "payment_status": "FREE", ... } } }`
- **Errors:** `400 INVALID_JSON | INVALID_NAME | INVALID_PHONE | INVALID_EMAIL | INVALID_DATE | INVALID_SLOT | INVALID_MODE | INVALID_SOURCE_CHANNEL | INVALID_SERVICE | UNSUPPORTED_MODE`, `409 SLOT_UNAVAILABLE`

### `GET /consultations/track/:token?phoneLast4=3210`
- **Auth:** Guest (`phoneLast4` required) or Bearer owner (rate-limited by IP/token to prevent brute-force)
- **Response (`200 OK`):** `{ "success": true, "data": { "appointment": { ... } } }`
- **Errors:** `403 VERIFICATION_REQUIRED` (returned uniformly for unknown tokens or mismatched `phoneLast4`), `429 RATE_LIMITED`

### `GET /consultations/mine`
- **Auth:** `Authorization: Bearer <access_token>`
- **Response (`200 OK`):** `{ "success": true, "data": { "appointments": [...] } }`

### `POST /consultations/:id/checkout` & `POST /consultations/:id/verify-payment`
- **Auth:** Appointment ID + booking `token` in body (`verify-payment` requires an existing initiated `order_id` whose `product_ref` and `amount_paise` match the booked consultation, and rechecks slot availability before auto-confirming `PENDING` -> `CONFIRMED`)
- **Response:** `201 Created` (Razorpay order envelope) / `200 OK` (appointment updated to `payment_status: "PAID"`, `status: "CONFIRMED"` when slot remains open)
- **Errors:** `400 INVALID_BODY | ALREADY_PAID | FREE_CONSULTATION | NO_PENDING_ORDER | ORDER_MISMATCH`, `404 APPOINTMENT_NOT_FOUND`, `503 RAZORPAY_NOT_CONFIGURED`

### `GET /consultations/admin?status=ALL|PENDING|CONFIRMED|COMPLETED|CANCELLED` & `PATCH /consultations/admin/:id`
- **Auth:** `Authorization: Bearer <access_token>` (`is_superadmin = true` + IP perimeter check)
- **PATCH Body:** `{ "status": "CONFIRMED", "preferredDate": "2026-12-01", "preferredSlot": "11:00 AM", "meetingLink": "https://...", "adminNotes": "..." }`
- **Response (`200 OK`):** `{ "success": true, "data": { "appointment": { ... } } }`

### Marketplace booking fields on `POST /consultations`
- Send `astrologerId` + `astrologerServiceId` **together** to book a specific astrologer instead of the org-wide Acharya slot. Both must be UUIDs; slot must use `HH:MM` (the marketplace time format).
- When omitted, the legacy Acharya flow (`serviceSlug` + fixed `10:00 AM`-style slots) is unchanged.
- Errors: `400 INVALID_BOOKING_TARGET | INVALID_SLOT | UNSUPPORTED_MODE`, `404 ASTROLOGER_NOT_FOUND | SERVICE_NOT_FOUND`, `409 SLOT_UNAVAILABLE`.

---

## 5.1 Astrologer Marketplace API (`/api/v1/astrology/astrologers`)

Migration `0068` adds `astrologers`, `astrologer_services`, `astrologer_slots`, `astrologer_time_off`, `astrology_reviews` plus nullable `astrologer_id` / `astrologer_service_id` on `astrology_appointments`. The partial unique index `uq_astro_appt_astrologer_confirmed_slot` is the atomic guard against double-booking a confirmed slot (API maps PostgreSQL `23505` to `409 SLOT_UNAVAILABLE`).

### Public
- `GET /astrologers?specialty=&language=&maxFeePaise=&q=&limit=&offset=` — only `kyc_status = 'VERIFIED'` + `is_active` profiles, with average rating, review count and starting fee.
- `GET /astrologers/:id` — profile + active services (`id`, `slug`, `title`, `fee_paise`, `supported_modes`, `product_code`) + last 10 published reviews.
- `GET /astrologers/:id/availability?date=YYYY-MM-DD` — generates slots from the astrologer's weekly windows, subtracts `PENDING`/`CONFIRMED` appointments and date-specific `astrologer_time_off`. Response: `{ "date": "...", "weekday": 0-6, "slots": [{ "slot": "10:00", "available": true }] }`.
- **Errors:** `400 INVALID_ID | INVALID_DATE`, `404 ASTROLOGER_NOT_FOUND`.

### Astrologer portal (`Authorization: Bearer <access_token>`)
- `GET /astrologers/me` — own profile or `{ "astrologer": null }` before onboarding.
- `PUT /astrologers/me` — upsert `{ displayName, bio, experienceYears, languages[], specialties[] }`; a `REJECTED` profile returns to `PENDING` on edit.
- `GET|POST /astrologers/me/services`, `PATCH|DELETE /astrologers/me/services/:id` — own service catalog (slug auto-generated and de-duplicated).
- `GET|PUT /astrologers/me/slots` — replace the weekly availability windows `{ slots: [{ weekday, startTime, endTime, slotMinutes }] }` (`weekday` 0=Sunday; overlapping windows rejected with `400 OVERLAPPING_SLOTS`).
- `GET|PUT /astrologers/me/time-off` — replace the date-specific holidays `{ timeOff: [{ offDate: "YYYY-MM-DD", reason }] }` (max 60, duplicates rejected). Availability for these dates returns an empty slot list.
- `GET /astrologers/me/appointments?status=ALL|PENDING|CONFIRMED|COMPLETED|CANCELLED`, `PATCH /astrologers/me/appointments/:id` with `{ status: "CONFIRMED" | "COMPLETED" | "CANCELLED" }` — confirming auto-generates a Jitsi meeting link (`JITSI_BASE_URL`, default `https://meet.jit.si`).

### Yajaman reviews (`Authorization: Bearer <access_token>`)
- `POST /astrologers/reviews` with `{ appointmentId, rating, comment }` — the appointment must belong to the signed-in user, be `COMPLETED` and have an astrologer attached. Upserts (one review per appointment; edits re-publish). The astrologer's `avg_rating`/`review_count` on discovery/profile recalculate automatically.
- **Errors:** `400 INVALID_ID | INVALID_RATING | REVIEW_NOT_ALLOWED`, `403 REVIEW_NOT_ALLOWED`, `404 APPOINTMENT_NOT_FOUND`.

### Superadmin
- `GET /astrologers/admin?status=ALL|PENDING|VERIFIED|REJECTED|SUSPENDED` and `PATCH /astrologers/admin/:id` with `{ kycStatus?, commissionPercent?, isActive? }`.
- `GET /astrologers/admin/reviews?astrologerId=&published=true|false` and `PATCH /astrologers/admin/reviews/:id` with `{ isPublished: boolean }` for review moderation.
- Admin UI: `/console/astrologers` (KYC) and `/console/reviews` (moderation).

---

## 5.2 Push Notifications & In-App Feed (`/api/v1/astrology/notifications`)

Migration `0069` adds `astrology_push_tokens` (FCM device registry, unique per `(org_id, fcm_token)`, auto-deactivated when FCM reports the token dead) and `astrology_notifications` (persistent in-app feed). Events write a feed row first, then best-effort FCM push — so the system fully works without Firebase config and upgrades automatically when `FIREBASE_SERVICE_ACCOUNT_JSON` is set.

### User routes (`Authorization: Bearer <access_token>`)
- `POST /notifications/token` with `{ fcmToken, platform: 'android'|'ios'|'web', appVersion? }` — registers or refreshes the device's FCM token (upsert; a token re-seen after logout re-activates and re-binds).
- `GET /notifications?limit=` — latest feed rows (`id, type, title, body, data, read_at, created_at`) plus `unread` count. Types: `BOOKING_CONFIRMED`, `BOOKING_CANCELLED`, `BOOKING_REMINDER`, `PAYMENT_SUCCESS`, `PLAN_ACTIVATED`, `REVIEW_RECEIVED`, `ASTROLOGER_VERIFIED`, `GENERAL`.
- `PATCH /notifications/:id/read` — marks one row read (idempotent).
- `POST /notifications/read-all` — marks everything read, returns `{ marked: n }`.
- **Errors:** `400 INVALID_TOKEN | INVALID_ID`, `5xx TOKEN_REGISTER_FAILED | NOTIFICATIONS_FAILED`.

### Server-side triggers
- Payment capture and manual admin confirm both fire `BOOKING_CONFIRMED` to the appointment's user (in-app row + FCM push to up to 5 active devices).

---

## 6. Saved Kundlis (`/api/v1/astrology/kundli`) & Divisional Chart Coordinates

- **`POST /kundli`** (`Bearer JWT`): Saves a birth profile (`name`, `dateOfBirth`, `timeOfBirth`, `latitude`, `longitude`, `timezone`, `chartData`) to `astrology_kundlis` -> `201 Created`.
- **`GET /kundli`** (`Bearer JWT`): Lists saved kundlis for the authenticated user ordered by `created_at DESC` -> `200 OK`.
- **`DELETE /kundli/:id`** (`Bearer JWT`): Deletes a saved kundli owned by the authenticated user (`id` must be a valid UUID).
  - **Response (`200 OK`):** `{ "success": true, "message": "कुंडली हटाई गई (Kundli deleted successfully)", "data": { "id": "uuid" } }`
  - **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `404 NOT_FOUND`
- **`POST /varga` coordinate & frame normalization:** Accepts either `{ lat, lon }` or `{ latitude, longitude }` alongside `{ year, month, day, hour, minute, timezoneOffset, method }`, plus optional `{ ayanamsa, observerType, calculationMode }`. When omitted, `varga` (and non-D1 `POST /chart/svg`) keeps its existing `topocentric` / `LAHIRI` default for backwards compatibility; pass `observerType: "geocentric"` (or `"topocentric"`) to match `POST /astro` exactly.
- **IMPLEMENTED — `POST /ashtakvarga` and `POST /bhavachalit` chart context:** Both accept optional `ayanamsa`, `observerType` and `calculationMode` selectors from the web birth form. A non-empty `calculationMode` takes precedence over `observerType`; the shared engine normalizes string values as for Varga (unknown ayanamsha → Lahiri, unknown frame → geocentric). Omitted, null or empty-string selectors retain the endpoint's existing defaults: Lahiri/geocentric for Ashtakavarga and Lahiri/topocentric for Bhav Chalit. A present non-null, non-string selector returns HTTP 400 `INVALID_INPUT`. Bindus, cusp and house algorithms, output schemas, and Shadbala's documented geocentric method are unchanged.
- **`POST /chart/svg` output contract:** Returns `Content-Type: image/svg+xml; charset=utf-8` with `viewBox="0 0 600 600" width="600" height="600"` and inline presentation attributes (no `<style>` block or `dominant-baseline`) so both HTML `<img src="data:image/svg+xml;...">` and Flutter `flutter_svg` render strokes, fills, and Devanagari text consistently.

---

## 7. Dual-Gateway Billing & Subscriptions (`Razorpay` + `Zoho Payments`)

All recurring astrology subscriptions (`pro` ₹999/mo or ₹9,990/yr, `acharya` ₹1,999/mo or ₹19,990/yr) and one-time report purchases authenticate via the OIDC Bearer JWT (`astrologyUserMiddleware`), enforce DB-backed prices (`razorpay_plans` / `payment_products`), and record GST receipts in `billing_invoices`.
The Razorpay and Zoho checkout, verification and subscription handlers (plus Razorpay cancellation) retain their endpoint error code and existing HTTP status: an unconfigured gateway returns 503, while other exceptions return a generic 400 message. These handlers do not send or log provider exception text.

### `GET /plans`
- **Auth:** Public
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "plans": [
        { "name": "free", "dashboard_limit": 100, "api_limit": 50, "amount_paise": "0", "plan_code": null, "period": null, "razorpay_synced": false, "purchasable": false },
        { "name": "pro", "dashboard_limit": 1000, "api_limit": 5000, "amount_paise": "99900", "plan_code": "astrology_pro_monthly", "period": "monthly", "razorpay_synced": true, "purchasable": true }
      ],
      "gateways": { "razorpay": true, "zoho": true }
    }
  }
  ```

### `POST /billing/subscribe` & `POST /billing/subscribe/verify` (Razorpay In-App Subscription)
- **Auth:** `Authorization: Bearer <access_token>`
- **Create Body:** `{ "planCode": "astrology_pro_monthly" }` -> `201 Created`: `{ "success": true, "data": { "planCode": "...", "razorpaySubscriptionId": "sub_...", "shortUrl": "...", "keyId": "rzp_...", "amountPaise": 99900, "currency": "INR" } }`
- **Verify Body:** `{ "razorpayPaymentId": "pay_...", "razorpaySubscriptionId": "sub_...", "razorpaySignature": "..." }` -> `200 OK`: verifies HMAC-SHA256 `${paymentId}|${subscriptionId}`, marks subscription `ACTIVE`, upgrades `astrology_api_keys.plan_type`, and logs a GST receipt.

### `POST /billing/zoho/subscribe`, `POST /billing/zoho/checkout` & `POST /billing/zoho/verify` (Zoho Payments Widget)
- **Auth:** `Authorization: Bearer <access_token>`
- **Create Plan Session Body:** `{ "planCode": "astrology_acharya_yearly" }` -> `201 Created`: `{ "success": true, "data": { "gateway": "ZOHO", "paymentSessionId": "...", "accountId": "...", "apiKey": "...", "amountInr": "19990.00", "currency": "INR", "isTestMode": false } }`
- **Verify Body:** `{ "paymentId": "...", "paymentSessionId": "...", "signature": "..." }` -> `200 OK`: verifies HMAC-SHA256 `${paymentId}|${paymentSessionId}`, activates subscription/order immediately, upgrades `astrology_api_keys.plan_type`, and records GST invoice.

### `GET /billing/status` & `POST /billing/subscriptions/:id/cancel`
- **Auth:** `Authorization: Bearer <access_token>`
- **`GET /billing/status`:** Returns `{ "success": true, "data": { "gateways": { "razorpay": true, "zoho": true }, "subscriptions": [...], "recentPayments": [...] } }`.
- **`POST /billing/subscriptions/:id/cancel`:** Schedules period-end cancellation (`cancel_at_period_end = true` + Razorpay `/subscriptions/:id/cancel`) while preserving benefits until `current_end`.

### Webhooks (`/api/v1/payments/*`)
- **`POST /api/v1/payments/webhook/razorpay`** (`x-razorpay-signature`): Handles `payment.*`, `order.paid`, and `subscription.*` events idempotently via `razorpay_webhook_events`.
- **`POST /api/v1/payments/webhook/zoho`** (`x-zoho-webhook-signature` `t=...,v=...`): Verifies HMAC-SHA256 over `${t}.${rawBody}`, enforces idempotency via `zoho_webhook_events`, and activates paid sessions (`payment.succeeded` / `payment_session.paid`).
- **`GET /api/v1/payments/admin/overview`** & **`POST /api/v1/payments/admin/plans/sync`** (Superadmin JWT): Inspects Razorpay/Zoho configuration & syncs local `razorpay_plans` with Razorpay Dashboard.


---

## 8. Canonical Astrology Data Pack (`/api/v1/public/astrology/data-pack`)

The canonical **Drik** data pack (`core_drik.json`, `cities.tsv`) lives in the isolated `traditions/drik/` directory of `NavaSanganakah-Multiventures/nasven-astrology` (strictly separated from Graha Laghava `src/` and `tests/`).

- **Build-time sync command (pinned immutable commit SHA, SHA-256 verified):**
  ```bash
  # Backend runtime (also executed in Dockerfile during VPS build)
  node backend/scripts/astrology/sync-nasven-astrology.mjs --target shared/astrology-data/drik

  # Offline Android app bundle (also executed in deploy-astrology-play.yml)
  node backend/scripts/astrology/sync-nasven-astrology.mjs --target flutter/astrology-offline/assets/data
  ```
- **`GET https://api.nasven.com/api/v1/public/astrology/data-pack/manifest`** (Public, no auth):
  - **200 OK** (`ETag: "<pack_version>"`, `Cache-Control: public, max-age=300`):
    ```json
    {
      "success": true,
      "data": {
        "schema_version": 1,
        "repository": "NavaSanganakah-Multiventures/nasven-astrology",
        "ref": "94c57de9a0f3f800d48ffa67a7128a56a08a7919",
        "pack_version": "1.0.0+311c1867bca0",
        "tradition": "drik",
        "files": [
          { "path": "cities.tsv", "bytes": 1797838, "sha256": "<hex>" },
          { "path": "core_drik.json", "bytes": 5138, "sha256": "<hex>" }
        ]
      }
    }
    ```
  - **503 Service Unavailable:** `{ "success": false, "error": { "code": "DATA_PACK_UNAVAILABLE", "message": "..." } }`
- **`GET https://api.nasven.com/api/v1/public/astrology/data-pack/files/:filename`** (Public, no auth):
  - Only serves filenames explicitly listed in `manifest.files` (strict allowlist; rejects path traversal).
  - **200 OK** (`ETag: "<sha256>"`, `Cache-Control: public, max-age=86400, immutable`, `Content-Type: application/json | text/tab-separated-values`).
  - **400 Bad Request:** `INVALID_FILENAME` | **404 Not Found:** `FILE_NOT_FOUND` | **503 Service Unavailable:** `DATA_PACK_UNAVAILABLE`.

---

## 9. Pure Graha Laghava Source-Only API (`/api/v1/public/astrology/grahalaghava`)

The pure **Graha Laghava** (Ganesha Daivajna, Khemraj 1925 edition) engine stays **100% inside `NavaSanganakah-Multiventures/nasven-astrology`** — zero engine code is duplicated in `nasven-system`. At VPS/Docker build time and in GitHub Actions (`.github/workflows/sync-grahalaghava.yml`), `sync-grahalaghava.mjs` pulls ONLY `src/` and `package.json` from the pinned immutable commit SHA into the gitignored `shared/astrology-engines/grahalaghava/` directory.

- **Build-time pull command:**
  ```bash
  node backend/scripts/astrology/sync-grahalaghava.mjs --target shared/astrology-engines/grahalaghava
  ```
- **Strict Isolation:** Zero Drik constants or Gregorian calendar fallbacks are mixed in. Endpoints accept explicit source inputs (`shaka`, `gataMasa`, `gataTithi`, `ahargana`, `chakra`, `ishtaPala`, etc.) and return `503 GRAHALAGHAVA_UNAVAILABLE` if the engine has not been synced.
- **Endpoints (public; `POST` endpoints share `astrologyPublicMiddleware` 50/day/IP limit):**
  - **`GET /api/v1/public/astrology/grahalaghava/status`** — returns `{ success: boolean, data: { available, tradition: "grahalaghava", source_mode: "khemraj-1925-source-only", ref, functions[] } }` (`200 OK` with `success: true` when synced, `503` with `success: false` when absent).
  - **`POST /api/v1/public/astrology/grahalaghava/ayanamsha`** — calls `calculateAyanamshaKhemraj` (e.g. `{ "shaka": 1948 }`).
  - **`POST /api/v1/public/astrology/grahalaghava/source-day`** — calls `sourceDayKhemraj` (e.g. `{ "shaka": 1534, "gataMasa": 1, "gataTithi": 14, "adhikaAdjustment": 0, "expectedVaraIndex": 0, "measuredPalabha": 5.75, "signedYojana": -64 }`).
  - **`POST /api/v1/public/astrology/grahalaghava/ishta-day`** — calls `ishtaDayKhemraj` (`source-day` fields + `"ishtaPala"`).
  - **`POST /api/v1/public/astrology/grahalaghava/source-count-day`** — calls `sourceCountDayKhemraj` (explicit `shaka`, `ahargana`, `chakra`).
- **Response (`200 OK`):** `{ "success": true, "tradition": "grahalaghava", "source_mode": "khemraj-1925-source-only", "data": { ... } }`
- **Errors:** `400 INVALID_JSON | INVALID_INPUT`, `503 GRAHALAGHAVA_UNAVAILABLE`.

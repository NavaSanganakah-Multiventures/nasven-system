# Astrology NASA API Documentation

**Base URL:** `https://api.nasven.com/api/v1/astrology`  
**Brand:** NASVEN — Vedic Jyotish & Ephemeris Engine  
**Origin:** Rewritten from `NavaSanganakah-Multiventures/astrology-api` per NASVEN rules.  
**SSO Integration:** Unified Single Sign-On across all `*.nasven.com` applications (`lms.nasven.com`, `astro.nasven.com`, `crm.nasven.com`, `admin.nasven.com`).  
**Constitutional Rule 02.5:** Universal Identity & Single User Table Law — All accounts reside strictly in `users`. Obsolete `astrology_users` dropped via Migration `0020`.

All calculation endpoints support:
- **Public API:** `x-api-key: <api_key>` header (registered user, monthly quota, allowed from any origin)
- **Dashboard & Cross-App:** `Authorization: Bearer <access_token>` or SSO Cookie `nasven_access_token` on `Domain=.nasven.com`.
- **Public Guest Access:** Portal visitors without credentials receive an IP-rate-limited guest quota (50 calculations/day per IP) for basic calculators (Panchang, Kundli, Reverse, etc.). Exceeding guest quota returns HTTP 429 (`GUEST_LIMIT_REACHED`).

### CORS & Origin Security Policy
- Official domains (`*.nasven.com`, `*.navasanganakah.com`, `*.yagyaashram.com`), local loopbacks (`localhost`, `127.0.0.1`), and cloud preview environments (`*.run.app`, `*.googleusercontent.com`, `*.usercontent.goog`) are whitelisted.
- Public B2B/B2C API consumers sending `x-api-key` are allowed from any origin.
- The official frontend (`frontend/apps/astrology`) uses Next.js server-side rewrites (`/api/v1/:path*` -> `http://127.0.0.1:3000/api/v1/:path*`), ensuring 100% same-origin requests in the browser with zero CORS overhead.

Errors use the NASVEN envelope:
`{ "success": false, "error": { "code": "...", "message": "..." } }`.
Quota exhaustion returns HTTP 402 (`QUOTA_EXCEEDED`).

---

## 1. Unified Authentication & Single Sign-On (SSO)

Astrology accounts are 100% harmonized with the central `users` table:
1. **Universal User Table Law (Rule 02.5):**
   - No separate user tables. All accounts exist exclusively in `users`.
   - Domain-specific extensions like API keys and usage tracking reside in `astrology_api_keys`, `astrology_api_usage`, and `astrology_kundlis`, all referencing `users(id) ON DELETE CASCADE`.
2. **Instant Cross-Portal Zero-Click SSO:**
   - Any user registered via LMS (`lms.nasven.com`) or Central Auth (`/api/v1/auth/*`) is automatically provisioned with an active `astrology_api_keys` row and default `'free'` plan tier.
   - Cross-subdomain cookie `nasven_access_token` (`Domain=.nasven.com`) enables seamless login across `lms.nasven.com` and `astro.nasven.com` without re-entering credentials.
3. **Astrology Self-Registration & Login Endpoints:**
   - `POST /api/v1/auth/register` and `POST /api/v1/auth/login` serve as universal endpoints.
   - `POST /api/v1/astrology/auth/register` and `POST /api/v1/astrology/auth/login` serve as module-level aliases backed by central `AuthService`.

### `POST /auth/register` (Module Alias)
- **Headers:** `Content-Type: application/json`
- **Body:** `{ "name": "Pandit Ji", "email": "user@nasven.com", "password": "securePassword123" }`
- **Status:** `201 Created`
- **Response:**
  ```json
  {
    "success": true,
    "data": {
      "message": "User registered successfully. You can now login.",
      "apiKey": "sk_live_..."
    }
  }
  ```

### `POST /auth/login` (Module Alias)
- **Headers:** `Content-Type: application/json`
- **Body:** `{ "email": "user@nasven.com", "password": "securePassword123" }`
- **Status:** `200 OK`
- **Response Headers:** `Set-Cookie: nasven_access_token=<jwt>; Domain=.nasven.com; Path=/; SameSite=Lax; Secure`
- **Response:**
  ```json
  {
    "success": true,
    "data": {
      "token": "eyJhbGciOi...",
      "user": {
        "id": "e32f23bd-3b28-400f-b2f2-f4d211057d4e",
        "name": "Pandit Ji",
        "email": "user@nasven.com",
        "plan": "free",
        "api_key": "sk_live_..."
      }
    }
  }
  ```

### `GET /auth/me`
- **Headers:** `Authorization: Bearer <access_token>`
- **Status:** `200 OK`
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
        "api_key": "sk_live_...",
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

---

## 2. Calculation Endpoints Summary

| Endpoint | Method | Description |
|---|---|---|
| `/astro` | POST | Planetary positions, house cusps, ascendant, ayanamsa |
| `/dasha` | POST | Vimshottari Mahadasha / Antardasha |
| `/dasha/ashtottari` | POST | Ashtottari Dasha system (108 yrs) |
| `/dasha/yogini` | POST | Yogini Dasha system (36 yrs) |
| `/gochar` | POST | Transit analysis against natal chart |
| `/transit/rashi` | POST | Rashi entry/exit search |
| `/transit/nakshatra` | POST | Nakshatra entry/exit search |
| `/varga` | POST | Divisional charts (D2, D3, D7, D9, D10, D12, D16, D20, D24, D27, D30, D60) |
| `/panchang` | POST | Tithi, Vaar, Nakshatra, Yoga, Karana |
| `/ephemeris` | POST | Daily planetary positions |
| `/ashtakvarga` | POST | Sarvashtakavarga & Bhinnashtakavarga tables |
| `/shadbala` | POST | 6-fold planetary strength calculation |
| `/bhavachalit` | POST | Equal / Sripati bhava chalit cusps |
| `/sankranti` | POST | Solar ingress into rashis |
| `/lalkitab` | POST | Lal Kitab planetary debits/credits & remedies |
| `/mandochch` | POST | Aphelion/perihelion & apsis points |
| `/numerology` | POST | Mulank, Bhagyank, Name number |
| `/reverse` | POST | Reverse date search (Nashta Jataka) from Nakshatras, Padas, Rashis or Degrees |

### 2.1 Reverse Calculation (नष्ट जातक — Nashta Jataka) Endpoint Specification

- **URL:** `https://api.nasven.com/api/v1/astrology/reverse`
- **Method:** `POST`
- **Headers:** `Content-Type: application/json`
- **Request Body Parameters:**
  - `targetNakshatras` *(optional object)*: Map of body (`sun`, `moon`, `mars`, `mercury`, `jupiter`, `venus`, `saturn`, `rahu`, `ketu`, `lagna`) to Nakshatra number (1 to 27, Ashwini to Revati).
  - `targetPadas` *(optional object)*: Map of body to Nakshatra Pada / Charan (1 to 4). Narrowing search to a 3°20' arc.
  - `targetRashis` *(optional object)*: Map of body to Rashi number (1 to 12, Mesha to Meena).
  - `targetDegrees` *(optional object)*: Map of body to absolute Nirayana degrees (0.0 to 360.0).
  - `startYear` *(number, required)*: Earliest calendar year to scan (e.g. 1995).
  - `endYear` *(number, required)*: Latest calendar year to scan (e.g. 2005).
  - `latitude` *(number, optional)*: Geographic latitude of birth place (required if `lagna` is used).
  - `longitude` *(number, optional)*: Geographic longitude of birth place (required if `lagna` is used).
  - `margin` *(number, optional)*: Degree tolerance margin for degree search (default: 1.0°).

- **Sample Request Payload:**
```json
{
  "targetNakshatras": { "moon": 4, "sun": 1 },
  "targetPadas": { "moon": 2 },
  "startYear": 1995,
  "endYear": 2005,
  "latitude": 28.6139,
  "longitude": 77.2090
}
```

- **Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "totalFound": 2,
    "matches": [
      {
        "matchedDate": "1997-04-18T08:00:00.000Z",
        "accuracy": "Exact Nakshatra & Pada match"
      }
    ]
  }
}
```
| `/chart/svg` | POST | North/South Indian kundli SVG chart |
| `/matchmaking/ashtakoot` | POST | 36-point Guna Milan |
| `/matchmaking/synastry` | POST | Western planetary aspect comparison |
| `/muhurat/vivah` | POST | Auspicious wedding muhurat windows |
| `/weather/rain` | POST | Classical astro-meteorology rainfall forecast |
| `/weather/saptnadi` | POST | Sapta Nadi chakra analysis |
| `/bnn/yogas` | POST | Bhrigu Nandi Nadi combination yogas |
| `/bnn/timing` | POST | BNN progression timing |
| `/bnn/career-marriage` | POST | BNN life focus predictions |


---

## 3. CORS, Domains & Preflight Security Specification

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

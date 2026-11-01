# Astrology NASA API Documentation

**Base URL:** `https://api.nasven.com/api/v1/astrology`  
**Brand:** NASVEN — Vedic Jyotish & Ephemeris Engine  
**Origin:** Rewritten from `NavaSanganakah-Multiventures/astrology-api` per NASVEN rules.  
**SSO Integration:** Unified Single Sign-On across all `*.nasven.com` applications (`lms.nasven.com`, `astro.nasven.com`, `crm.nasven.com`, `admin.nasven.com`).

All calculation endpoints require credentials:
- **Public API:** `x-api-key: <api_key>` header (registered user, monthly quota)
- **Dashboard & Cross-App:** `Authorization: Bearer <access_token>` or SSO Cookie `nasven_access_token` on `Domain=.nasven.com`.

Errors use the NASVEN envelope:
`{ "success": false, "error": { "code": "...", "message": "..." } }`.
Quota exhaustion returns HTTP 402 (`QUOTA_EXCEEDED`).

---

## 1. Unified Authentication & Single Sign-On (SSO)

Astrology accounts are 100% harmonized with the central `users` table via Migration `0019`:
1. **LMS Student / Central User Auto-Provisioning:**
   - Any user registered via LMS (`lms.nasven.com`) or Central Auth (`/api/v1/auth/*`) is automatically recognized by the Astrology API.
   - When an authenticated LMS user calls Astrology endpoints or logs in, the system automatically JIT-provisions their corresponding `astrology_users` record with matching `UUID`, assigns a default `free` plan, and activates an API key in `astrology_api_keys`.
2. **Astrology Self-Registration Sync:**
   - Registering via `POST /api/v1/astrology/auth/register` creates records in both `users` and `astrology_users` with matching `UUID`, granting instant access across both LMS and Astrology portals.
3. **Cross-Subdomain SSO Cookie:**
   - Auth endpoints attach the `nasven_access_token` cookie with `Domain=.nasven.com; Path=/; SameSite=Lax; Secure; Max-Age=2592000`.
   - Any app under `*.nasven.com` automatically discovers active sessions without re-authenticating.

### `POST /auth/register`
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

### `POST /auth/login`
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

### `GET /auth/me` (Bearer Token or SSO Cookie)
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
      "limits": { "dashboard": 100, "api": 50 },
      "usage": { "month": "2026-11", "api_calls": 0, "dashboard_calls": 3 }
    }
  }
  ```

### `GET /plans`
→ 200 `{ success, data: { plans: [{ name, dashboard_limit, api_limit, price_inr }] } }`

### `POST /admin/report-error`
Body: `{ message, source, lineno, colno, errorStack, userAgent, url }`
Sends an admin email via the in-house SMTP gateway.

### `POST /kundli` (Bearer)
Body: `{ name, dateOfBirth, timeOfBirth, latitude, longitude, timezone, chartData }`
→ 201 saved kundli summary.

### `GET /kundli` (Bearer)
→ 200 list of saved kundlis (newest first).

---

## 2. Calculation Endpoints

Common date input (all POST, JSON body):

```json
{ "year": 1990, "month": 1, "day": 1, "hour": 10, "minute": 30,
  "timezoneOffset": 5.5, "latitude": 28.6139, "longitude": 77.2090 }
```

| Endpoint | Description | Extra body fields |
| --- | --- | --- |
| `POST /astro` | Planetary positions (Lahiri nirayana, rashi, nakshatra, bhav) | — |
| `POST /dasha` | Vimshottari dasha tree (5 levels) | `targetDate`, `currentMahadashaOnly` |
| `POST /dasha/ashtottari` | Ashtottari dasha (108 yrs, 28 nakshatras) | `targetDate` |
| `POST /dasha/yogini` | Yogini dasha (36 yrs) | `targetDate` |
| `POST /gochar` | Transit vs natal (lagna + moon based bhavs) | `targetDate` |
| `POST /transit/rashi` | Exact planet ingress time into a rashi | `planet`, `rashiIndex` (0-11), `startYear` |
| `POST /transit/nakshatra` | Exact planet ingress time into a nakshatra | `planet`, `nakshatraIndex` (0-26), `startYear` |
| `POST /varga` | Divisional charts (D1 to D60) | `varga` (1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60) |
| `POST /panchang` | Tithi, Vaar, Nakshatra, Yoga, Karana, Rahukal, Gulika | — |
| `POST /ephemeris` | Ephemeris positions for range of dates | `startDate`, `endDate`, `stepDays` |
| `POST /ashtakvarga` | Sarvashtakavarga & Bhinnashtakavarga scores | — |
| `POST /shadbala` | 6-fold planetary strength analysis | — |
| `POST /bhavachalit` | Equal/Sripati house cusps & planet placements | `system` ('placidus', 'equal', 'sripati') |
| `POST /sankranti` | Sun solar ingress dates and timings | `year` |
| `POST /lalkitab` | Lal Kitab planetary aspects & debt analysis | — |
| `POST /mandochch` | Slow moving apogee points & calculations | — |
| `POST /numerology` | Pythagorean & Chaldean name/birth number breakdown | `fullName` |
| `POST /reverse` | Reverse search birth time from planetary positions | `positions` |
| `POST /chart/svg` | Render South/North Indian Kundli SVG | `chartType`, `varga` |
| `POST /matchmaking/ashtakoot` | 36-point Guna Milan matching | `boyDetails`, `girlDetails` |
| `POST /matchmaking/synastry` | Western planetary aspect synastry | `partnerDetails` |
| `POST /muhurat/vivah` | Auspicious wedding muhurat windows | `startMonth`, `endMonth` |
| `POST /weather/rain` | Astro-meteorology rainfall predictions | `region` |
| `POST /weather/saptnadi` | Sapt Nadi planetary cloud/wind indicators | — |
| `POST /bnn/yogas` | Bhrigu Nandi Nadi combination yogas | — |
| `POST /bnn/timing` | BNN event timing via Jupiter-Saturn progression | `eventYears` |
| `POST /bnn/career-marriage` | BNN career and relationship indicators | — |

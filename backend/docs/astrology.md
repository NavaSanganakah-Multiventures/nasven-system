# Astrology NASA API Documentation

**Base URL:** `https://api.nasven.com/api/v1/astrology`
**Brand:** NASVEN — Vedic Jyotish & Ephemeris Engine
**Origin:** Rewritten from `NavaSanganakah-Multiventures/astrology-api` per NASVEN rules.

All calculation endpoints require credentials:
- **Public API:** `x-api-key: <api_key>` header (registered user, monthly quota)
- **Dashboard:** `Authorization: Bearer <access_token>`

Errors use the NASVEN envelope:
`{ "success": false, "error": { "code": "...", "message": "..." } }`.
Quota exhaustion returns HTTP 402 (`QUOTA_EXCEEDED`).

---

## 1. Public Endpoints

### `POST /auth/register`
Body: `{ name, email, password }` → 201 `{ success, data: { message, apiKey } }`

### `POST /auth/login`
Body: `{ email, password }` → 200 `{ success, data: { token, user } }`

### `GET /auth/me` (Bearer)
→ 200 `{ success, data: { user, limits, usage } }`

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
| `POST /transit/nakshatra` | Exact planet ingress into a nakshatra | `planet`, `nakshatraIndex` (0-26), `startYear` |
| `POST /varga` | 16 divisional charts (D1..D60) | `method: "parashari"` |
| `POST /panchang` | Tithi, nakshatra, yoga, karana, vaar, rise/set | — |
| `POST /ephemeris` | RA/Dec, ecliptic lon/lat, distance, retrograde | — |
| `POST /ashtakvarga` | Bhinna + Sarva ashtakvarga bindus | — |
| `POST /shadbala` | Six-fold strength (virupas/rupas) | — |
| `POST /bhavachalit` | Sri Pati (Porphyry) house boundaries + planets | — |
| `POST /sankranti` | Solar ingress into a rashi | `{ year, rashiIndex }` |
| `POST /lalkitab` | Lal Kitab houses (from lagna) | `dateIST` or date fields |
| `POST /mandochch` | Apogee/perigee planetary states | `{ dateString: "YYYY-MM-DD" }` |
| `POST /numerology` | Moolank / Bhagyank / Namank | `name` optional |
| `POST /reverse` | Nashta Jataka reverse date search | `targetRashis` / `targetNakshatras` / `targetDegrees`, `startYear`, `endYear`, `margin` |
| `POST /chart/svg` | Kundli SVG (north/south style, any varga) | `style`, `varga` — returns `image/svg+xml` |
| `POST /matchmaking/ashtakoot` | 8-koota gun milan (36 points) | `{ boyProfile, girlProfile }` with `dateIST` |
| `POST /matchmaking/synastry` | Deep synastry + saptamesh analysis | `{ boyProfile, girlProfile }` with `dateIST` |
| `POST /muhurat/vivah` | Vivah muhurat days (green/yellow/red) | `{ boyDetails, girlDetails, startDate, endDate, latitude, longitude }` |
| `POST /weather/rain` | Vedic rain probability (Megh Garbha, 195-day rule) | `{ dateIST, lat, lon }` |
| `POST /weather/saptnadi` | Sapt Nadi Chakra mapping of all 9 grahas | `{ dateIST }` |
| `POST /bnn/yogas` | Bhrigu Nandi Nadi yogas | `{ dateString }` |
| `POST /bnn/timing` | BNN progressed Jupiter timing | `{ dateString, targetAge }` |
| `POST /bnn/career-marriage` | BNN career + marriage prediction | `{ dateString, gender }` |

### `dateIST` format
`"DD/MM/YYYY, HH:MM:SS AM/PM"` — e.g. `"25/06/1990, 10:30:00 AM"`.

---

## 3. Database

Tables (all prefixed `astrology_*` in `nasven_db`, migration `0018`):

- `astrology_plans` — free / pro / enterprise limits
- `astrology_users` — API product users (bcrypt hashes)
- `astrology_api_keys` — `ak_…` keys with active/revoked status
- `astrology_api_usage` — monthly quota counters (indexed)
- `astrology_calculation_history` — full request/response audit
- `astrology_kundlis` — saved kundlis per user
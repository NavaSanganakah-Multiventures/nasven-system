# Navasanganakah Vedic Enterprise Operating System (V-OS) Specification

**Module:** `/api/v1/vedic-os`  
**Brand:** NASVEN  
**Parent Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**RBAC Permissions:** `OWNER`, `ADMIN`, `MANAGER`, `STAFF`  
**Database Tables:** `organization_vastu_zones`, `user_triguna_profiles`, `enterprise_muhurta_logs` (Multi-Tenant with `org_id UUID`)  
**Status (`Rule 06 §4.5`, 2026-12-26):** `PARTIAL` — mounted at `/api/v1/vedic-os` with tests in `backend/tests/test-vedic-enterprise-operating-system.ts`; several astronomical fields and psychometric scores are fixed/heuristic research models per §1 (not validated scientific measurements).

---

## 1. Architectural & Vedic Foundations (Rule 12)

V-OS is a continuing Vedic and Indian Knowledge Systems research and product pillar within NASVEN's AI and Deep Technology Research & Innovation mission (Rules 12 and 20). The following are current source-level implementations inspired by traditional concepts, not scientific validation of their effects or a production performance certification.

1. **Kaal-Jnana & Muhurta Engine (Vedanga Jyotish):**
   - `kal-muhurta.service.ts` evaluates Choghadiya and Hora from the supplied clock date and a fixed 06:00 sunrise approximation, without a database query in the instant calculation. It does not compute location-specific sunrise or a validated day/night Panchanga.
   - The returned tithi and nakshatra fields are fixed illustrative strings in the current implementation, not computed astronomical results. The auspiciousness and action labels are traditional heuristics. Enterprise action logging records these labels; it does not establish beneficial timing outcomes.
2. **Samkhya Tri-Guna Research (Sankhya philosophy):**
   - `triguna.service.ts` updates rule-derived Sattva (सत्त्व), Rajas (रजस्) and Tamas (तमस्) scores from operational telemetry and returns task-allocation suggestions.
   - The scores are not validated psychometric measurements or evidence of a person's ability or character. Treat them as exploratory, optional research signals; they must not replace human judgement or be the sole basis of employment or personnel decisions.
3. **Vastu Shastra Spatial Research:**
   - `vastu.service.ts` stores workspace zone records and derives traditional recommendations from recorded consultation metrics. Phase D1 removed Books/Desk reads; the current implementation uses Astrology appointment aggregates, retaining response names for compatibility.
   - Spatial recommendations are traditional interpretations, not measured environmental effects or evidence that a recommended change improves revenue, stress or health.
4. **Paninian Deterministic Parsing (Computational Sanskrit):**
   - `paninian-parser.ts` implements character-based structural parsing for corporate identifier formats, inspired by Pāṇini's Aṣṭādhyāyī.
   - A successful parse reports structural acceptance by the current rules, not legal registration, ownership, or registry verification. Per-call timing is a reported measurement, not a guaranteed latency or independently benchmarked performance result.

Source evidence at audited main `746bd852e8d1bc87d0b830666e8e623ff53d067c`: the four implementation files above are under `backend/services/core-api/src/modules/vedic-os/`. The existing functional test script `backend/tests/test-vedic-enterprise-operating-system.ts` covers example calculations, logging, scores, zones/analytics, and parser responses. It was inspected, not executed against production; its presence does not establish research validity or benchmark claims. A dedicated invocation of this script was not found in the inspected `.github/workflows/ci.yml` baseline.
---

## 2. API Endpoints

The payloads below illustrate the existing API contract. The tithi/nakshatra example strings are current placeholders, and the displayed timings and scores are not independently validated measurements.

### 2.1 Instant Muhurta (clock-based approximation)
`GET https://api.nasven.com/api/v1/vedic-os/muhurta/current`

**Headers:**
```http
Authorization: Bearer <JWT_ACCESS_TOKEN>
```

**Illustrative success response (HTTP 200 OK; the two placeholder values are annotated below, not literal wire values):**

The current service emits the fixed strings `Shukla Paksha Dashami (Calculated)` and `Pushya / Rohini Resonance`. Despite the word “Calculated” in that legacy string, neither value reflects an astronomical calculation. The example marks both as illustrative placeholders to avoid presenting them as computed results.

```json
{
  "success": true,
  "data": {
    "muhurta": {
      "timestamp": "2026-11-07T06:41:31.000Z",
      "choghadiya": "CHAR",
      "isAuspicious": false,
      "horaLord": "CHANDRA",
      "tithi": "Shukla Paksha Dashami (illustrative placeholder)",
      "nakshatra": "Pushya / Rohini Resonance (illustrative placeholder)",
      "recommendedActions": [
        "Field Logistics & Dispatch",
        "Fast Communication & Email Outreach"
      ],
      "restrictedActions": [],
      "suitabilityScore": 70
    }
  }
}
```

---

### 2.2 Log Enterprise Action Muhurta
`POST https://api.nasven.com/api/v1/vedic-os/muhurta/log`

**Request Body:**
```json
{
  "actionType": "INVOICE_ISSUANCE",
  "referenceId": "INV-2026-0042"
}
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "log": {
      "id": "e44d3d2c-8821-4f11-9a77-49d95f87b322",
      "org_id": "4e21ab09-8016-41cc-a5ad-9c80bd9f2e25",
      "action_type": "INVOICE_ISSUANCE",
      "reference_id": "INV-2026-0042",
      "choghadiya": "AMRIT",
      "tithi": "Shukla Paksha Dashami (Calculated)",
      "nakshatra": "Pushya / Rohini Resonance",
      "hora_lord": "BUDHA",
      "is_auspicious": true,
      "calculated_at": "2026-11-07T06:41:31.000Z",
      "created_at": "2026-11-07T06:41:31.000Z"
    }
  }
}
```

---

### 2.3 User Tri-Guna Profile
`GET https://api.nasven.com/api/v1/vedic-os/triguna/profile/:userId`

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "profile": {
      "id": "c7ad033d-5092-46bc-9ba1-ea4b7583cff3",
      "org_id": "4e21ab09-8016-41cc-a5ad-9c80bd9f2e25",
      "user_id": "00000000-0000-0000-0000-000000000001",
      "sattva_score": 31.74,
      "rajas_score": 36.50,
      "tamas_score": 31.76,
      "dominant_guna": "RAJAS",
      "responsiveness_velocity_ms": 1400,
      "sample_count": 2,
      "last_evaluated_at": "2026-11-07T06:41:32.000Z"
    }
  }
}
```

---

### 2.4 Ingest Tri-Guna Telemetry
`POST https://api.nasven.com/api/v1/vedic-os/triguna/telemetry`

**Request Body:**
```json
{
  "userId": "00000000-0000-0000-0000-000000000001",
  "responseLatencyMs": 1400,
  "isAccurate": true,
  "completedOnTime": true,
  "taskType": "URGENT_SALES"
}
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "profile": {
      "user_id": "00000000-0000-0000-0000-000000000001",
      "sattva_score": 31.74,
      "rajas_score": 36.50,
      "tamas_score": 31.76,
      "dominant_guna": "RAJAS"
    }
  }
}
```

---

### 2.5 Vastu Zones & Cross-Module Analytics
* `GET https://api.nasven.com/api/v1/vedic-os/vastu/zones`
* `POST https://api.nasven.com/api/v1/vedic-os/vastu/zones`
* `GET https://api.nasven.com/api/v1/vedic-os/vastu/cross-analytics`:
  Returns consultation payment and appointment aggregates under the legacy financial-aura/stress-index response names, plus traditional Vastu suggestions. These are not Books/Desk metrics or measured financial or psychological effects.

---

### 2.6 Paninian-inspired structural identifier parsing
`POST https://api.nasven.com/api/v1/vedic-os/parser/validate`

**Request Body:**
```json
{
  "type": "PAN",
  "identifier": "AAMCN2157L"
}
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "identifier": "AAMCN2157L",
    "type": "PAN",
    "isValid": true,
    "components": {
      "series": "AAM",
      "status": "C",
      "holderInitial": "N",
      "sequentialNumber": "2157",
      "checkDigit": "L"
    },
    "parsedInMicroseconds": 92.4
  }
}
```


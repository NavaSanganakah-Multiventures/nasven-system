# Custom Integrations & Webhooks Engine Specification

**Module:** `/api/v1/integrations`  
**Brand:** NASVEN  
**Parent Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**RBAC Permissions:** `OWNER`, `ADMIN` (API key authentication for programmatic consumers)  
**Database Tables:** `organization_api_keys`, `organization_webhooks`, `organization_webhook_logs` (Multi-Tenant with `org_id UUID`)  
**Status (`Rule 06 §4.5`, 2026-12-26):** `IMPLEMENTED` — mounted at `/api/v1/integrations` with integration tests in `backend/tests/test-custom-integrations-and-webhooks.ts`.

---

## 1. Architectural & Security Protocol

### 1.1 Inbound Scoped API Keys (Zero-Exposure Storage)
* **Cryptographic Hashing:** API keys are generated as 24-byte random hex values prefixed with `nas_live_` (e.g. `nas_live_e3a9c78...`).
* **One-Way SHA-256:** Only the SHA-256 hash of the API key is stored in PostgreSQL (`organization_api_keys.key_hash`). The raw key is returned **strictly once** upon creation.
* **Granular Scoping:** Keys support granular scopes (`crm:read`, `crm:write`, `books:read`, `books:write`, `desk:read`, `desk:write`, `lms:read`, `lms:write`, or `all`).
* **Authentication Header:** Inbound API calls authenticate via:
  ```http
  Authorization: Bearer nas_live_...
  ```
  or
  ```http
  X-API-Key: nas_live_...
  ```

### 1.2 Outbound Webhooks & HMAC SHA-256 Signatures
* **Event Dispatch Pipeline:** Business events (`invoice.created`, `invoice.paid`, `contact.created`, `deal.won`) automatically trigger asynchronous outbound delivery.
* **Tamper-Proof Verification:** Every HTTP POST payload is signed with the webhook's private secret (`whsec_...`) using HMAC SHA-256.
* **Standard Headers:**
  * `Content-Type: application/json`
  * `User-Agent: Nasven-Webhooks/1.0`
  * `X-Nasven-Event: <event_name>` (e.g., `invoice.created`)
  * `X-Nasven-Signature: sha256=<hex_digest>`
  * `X-Nasven-Delivery: <delivery_uuid>`
* **Signature Verification Algorithm (Consumer):**
  ```typescript
  import crypto from 'crypto';

  function verifyNasvenWebhook(rawBody: string, secret: string, receivedSignature: string): boolean {
    const computedSignature = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(computedSignature), Buffer.from(receivedSignature));
  }
  ```

### 1.3 Inbound Webhook Ingestion (Zero-Auth External Integration)
* External form builders, CRMs, or e-commerce platforms can push events directly to:
  ```http
  POST https://api.nasven.com/api/v1/integrations/incoming/:incoming_token
  ```
* **Phase D1:** the payload is stored in `organization_webhook_logs` for Vedic modules to consume asynchronously. The endpoint no longer writes leads into `crm_contacts` or tickets into `desk_tickets`; those modules retire in D3.

---

## 2. API Endpoints

### 2.1 List API Keys
`GET https://api.nasven.com/api/v1/integrations/api-keys`

**Headers:**
```http
Authorization: Bearer <JWT_ACCESS_TOKEN>
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 1,
    "keys": [
      {
        "id": "1a768b5a-3761-4eeb-a1c7-c198a89c74c7",
        "org_id": "4e21ab09-8016-41cc-a5ad-9c80bd9f2e25",
        "name": "Zapier & ERP Sync Key",
        "key_prefix": "nas_live_dbbde...",
        "scopes": ["crm:read", "crm:write", "books:read"],
        "is_active": true,
        "last_used_at": "2026-11-07T06:11:22.512Z",
        "expires_at": "2027-02-05T06:11:22.000Z",
        "created_by": "00000000-0000-0000-0000-000000000001",
        "created_at": "2026-11-07T06:11:22.000Z"
      }
    ]
  }
}
```

---

### 2.2 Create API Key
`POST https://api.nasven.com/api/v1/integrations/api-keys`

**Headers:**
```http
Authorization: Bearer <JWT_ACCESS_TOKEN>
Content-Type: application/json
```

**Request Body:**
```json
{
  "name": "Automated Billing & Reporting Script",
  "scopes": ["books:read", "books:write"],
  "expiresInDays": 180
}
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "message": "API Key created successfully. Store raw key securely; it will not be shown again.",
    "apiKey": "nas_live_dbbde48a7350714b1b365287f32997184e9301daec95e4e8",
    "key": {
      "id": "1a768b5a-3761-4eeb-a1c7-c198a89c74c7",
      "org_id": "4e21ab09-8016-41cc-a5ad-9c80bd9f2e25",
      "name": "Automated Billing & Reporting Script",
      "key_prefix": "nas_live_dbbde...",
      "scopes": ["books:read", "books:write"],
      "is_active": true,
      "last_used_at": null,
      "expires_at": "2027-05-06T06:11:22.000Z",
      "created_by": "00000000-0000-0000-0000-000000000001",
      "created_at": "2026-11-07T06:11:22.000Z"
    }
  }
}
```

---

### 2.3 Verify API Key (Programmatic Consumer Ping)
`GET https://api.nasven.com/api/v1/integrations/verify-key`

**Headers:**
```http
Authorization: Bearer nas_live_dbbde48a7350714b1b365287f32997184e9301daec95e4e8
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "message": "API Key is valid and active",
    "orgId": "4e21ab09-8016-41cc-a5ad-9c80bd9f2e25",
    "keyName": "Zapier & ERP Sync Key",
    "scopes": ["crm:read", "crm:write", "books:read"],
    "expiresAt": "2027-02-05T06:11:22.000Z"
  }
}
```

---

### 2.4 Revoke API Key
`POST https://api.nasven.com/api/v1/integrations/api-keys/:id/revoke`

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "message": "API key successfully revoked"
  }
}
```

---

### 2.5 List Webhooks
`GET https://api.nasven.com/api/v1/integrations/webhooks`

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 1,
    "webhooks": [
      {
        "id": "e44d3d2c-8821-4f11-9a77-49d95f87b322",
        "org_id": "4e21ab09-8016-41cc-a5ad-9c80bd9f2e25",
        "name": "Main ERP Outbound Dispatcher",
        "url": "https://erp.mycompany.com/webhooks/nasven",
        "secret": "whsec_7912bcde3844f2...",
        "events": ["invoice.created", "invoice.paid", "contact.created", "deal.won"],
        "is_active": true,
        "incoming_token": "inc_f3aa78f5e466ba59cba163d149c10074",
        "created_at": "2026-11-07T06:11:22.000Z",
        "updated_at": "2026-11-07T06:11:22.000Z"
      }
    ]
  }
}
```

---

### 2.6 Register Webhook
`POST https://api.nasven.com/api/v1/integrations/webhooks`

**Request Body:**
```json
{
  "name": "Accounting Sync",
  "url": "https://accounting.mycompany.com/webhook",
  "events": ["invoice.created", "invoice.paid"]
}
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "webhook": {
      "id": "e44d3d2c-8821-4f11-9a77-49d95f87b322",
      "org_id": "4e21ab09-8016-41cc-a5ad-9c80bd9f2e25",
      "name": "Accounting Sync",
      "url": "https://accounting.mycompany.com/webhook",
      "secret": "whsec_a319fbc...",
      "events": ["invoice.created", "invoice.paid"],
      "is_active": true,
      "incoming_token": "inc_9019d...",
      "created_at": "2026-11-07T06:11:22.000Z",
      "updated_at": "2026-11-07T06:11:22.000Z"
    }
  }
}
```

---

### 2.7 Inbound Webhook Ingestion (Generic Audit Ingestion)
`POST https://api.nasven.com/api/v1/integrations/incoming/:token`

**Request Body:**
```json
{
  "action": "ingest",
  "firstName": "Acharya",
  "lastName": "Shastri",
  "email": "shastri@example.com",
  "phone": "+919876543210"
}
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "message": "Inbound payload successfully ingested",
    "action": "ingest",
    "result": {
      "type": "generic",
      "action": "ingest",
      "payload": {
        "action": "ingest",
        "firstName": "Acharya",
        "lastName": "Shastri",
        "email": "shastri@example.com",
        "phone": "+919876543210"
      }
    }
  }
}
```

---

### 2.8 Webhook Test Dispatch & Delivery Logs
* `POST https://api.nasven.com/api/v1/integrations/webhooks/:id/test`: Fires a `test.ping` envelope and records the delivery result.
* `GET https://api.nasven.com/api/v1/integrations/webhooks/logs?webhookId=:id`: Retrieves delivery history including status codes, latency in ms, and response bodies.


---

### 2.9 Webhook Delivery Retries, Backoff & Attempt Telemetry (Migration 0034)

Outbound webhooks are no longer single-shot. `WebhookDispatcher` (`modules/integrations/webhook.dispatcher.ts`) owns the delivery lifecycle while `WebhookSender` (`modules/integrations/webhook.sender.ts`) owns the transport.

**Retry policy**

| Condition | Retried? | Reason |
| :-- | :-- | :-- |
| Network error / DNS failure | ✅ | Transient by nature |
| Timeout (`AbortError`, recorded as `408`) | ✅ | Slow receiver, worth another try |
| `408`, `425`, `429` | ✅ | Explicit "try later" signals |
| `5xx` | ✅ | Receiver-side fault |
| Any other `4xx` | ❌ | Contract error — the receiver rejected the payload |

**Schedule**

1. Attempt 1 is **awaited** by the caller (no added latency for the API request that triggered the event).
2. If attempt 1 fails with a retryable outcome, attempts 2 and 3 run **in the background** after a 1 s and 5 s backoff (`WEBHOOK_MAX_ATTEMPTS` can raise the cap to 5; `WEBHOOK_MAX_ATTEMPTS=1` disables retries).
3. A manual test ping (`POST /webhooks/:id/test`) is always a **single-shot probe** — the operator sees the endpoint's real answer immediately, with no hidden retries.

**Headers sent on every attempt**

| Header | Meaning |
| :-- | :-- |
| `X-Nasven-Event` | Event name (`invoice.created`, `deal.won`, …) |
| `X-Nasven-Signature` | `sha256=<HMAC-SHA256(secret, raw body)>` — identical on every retry |
| `X-Nasven-Delivery` | Delivery id, **stable across attempts** — receivers should de-duplicate on this |
| `X-Nasven-Attempt` | `n/max`, e.g. `2/3` |

**Audit trail — `organization_webhook_logs` (one row per attempt)**

| Column | Meaning |
| :-- | :-- |
| `attempt` | 1-based attempt number that produced this row |
| `max_attempts` | Attempts allowed for this delivery |
| `delivery_id` | Shared id across every attempt of the same envelope |
| `next_retry_at` | Due time of the next attempt; `NULL` when the delivery is finished |
| `is_success`, `response_status`, `response_body`, `duration_ms` | Unchanged from the original audit trail |

**Operator queries**

```sql
-- Every attempt of one delivery, in order
SELECT attempt, response_status, duration_ms, is_success, next_retry_at, created_at
FROM organization_webhook_logs
WHERE delivery_id = '<delivery-uuid>'
ORDER BY attempt;

-- Deliveries still owing an attempt
SELECT delivery_id, webhook_id, MAX(attempt) AS attempts_done, MIN(next_retry_at) AS next_due
FROM organization_webhook_logs
WHERE is_success = FALSE AND next_retry_at IS NOT NULL
GROUP BY delivery_id, webhook_id;
```

**Metrics:** `nasven_webhook_attempts_total{outcome}` and `nasven_webhook_deliveries_total{outcome}` — see `backend/docs/observability.md`.

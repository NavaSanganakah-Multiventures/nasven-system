---
title: "Archived: Marketplace & Extension Ecosystem"
description: "Historical Phase D3/D4 record. The legacy module was retired; this is not a current product or API contract."
---

> **STATUS: DEPRECATED / REMOVED IN PHASE D3** — The `/api/v1/marketplace` backend module (extensions, Plivo telephony, WhatsApp/Arattai providers) was decommissioned under Constitutional Rule 20 (`Vedic / IKS + Core Platform` focus). Retained strictly as historical API/schema reference after Phase D4 table retirement.
> **Phase D4:** all non-Vedic tables referenced here were dropped by migration `0060_retire_non_vedic_tables.sql`; this document is historical reference only.

# Marketplace & Extension Ecosystem API Documentation

**Module:** `/api/v1/marketplace`  
**Brand:** NASVEN  
**Constitutional Rule:** Rule 13 — Zero-Impact Extensible Architecture  
**Security & Encryption:** AES-256-GCM for tenant credentials, HMAC-SHA256 for inbound webhook validation

---

## 1. Table Schemas

### 1.1 `marketplace_extensions`
* Master catalog of installable third-party integrations (WhatsApp Cloud, Plivo Telephony, Arattai, etc.).
* **Indexes:** `idx_marketplace_extensions_slug`, `idx_marketplace_extensions_cat` (`category, is_active`).
* **Fields:** `id UUID`, `slug VARCHAR(64) UNIQUE`, `name VARCHAR(128)`, `category VARCHAR(64)`, `provider VARCHAR(64)`, `description TEXT`, `icon_url VARCHAR(255)`, `required_fields JSONB`, `is_active BOOLEAN`.

### 1.2 `organization_extensions`
* Tenant-scoped configuration store. All vendor secrets/tokens are encrypted using AES-256-GCM.
* **Foreign Keys:**
  * `org_id REFERENCES organizations(id) ON DELETE CASCADE`
  * `extension_id REFERENCES marketplace_extensions(id) ON DELETE CASCADE`
* **Unique Constraint:** `uq_org_extension (org_id, extension_id)`
* **Indexes:** `idx_org_extensions_org (org_id, is_enabled)`, `idx_org_extensions_ext (extension_id)`.
* **Fields:** `id UUID`, `org_id UUID`, `extension_id UUID`, `is_enabled BOOLEAN`, `config_encrypted TEXT`, `webhook_secret VARCHAR(128)`, `installed_by UUID`, `installed_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ`.

### 1.3 `extension_activity_logs`
* Real-time audit trail of voice calls, WhatsApp messages, SMS, and webhook ingestion.
* **Foreign Keys:** `org_id REFERENCES organizations(id) ON DELETE CASCADE`, `extension_id REFERENCES marketplace_extensions(id) ON DELETE CASCADE`.
* **Indexes:** `idx_extension_logs_org (org_id, created_at DESC)`, `idx_extension_logs_channel (channel, status)`, `idx_extension_logs_ref (external_reference_id)`.
* **Fields:** `id UUID`, `org_id UUID`, `extension_id UUID`, `channel VARCHAR(64)`, `direction VARCHAR(20)`, `recipient VARCHAR(255)`, `sender VARCHAR(255)`, `status VARCHAR(50)`, `duration_seconds INTEGER`, `external_reference_id VARCHAR(128)`, `payload_summary JSONB`, `created_at TIMESTAMPTZ`.

---

## 2. API Endpoints

### 2.1 Get Extension Catalog (`GET /api/v1/marketplace/catalog`)
Public/authenticated endpoint returning all active marketplace apps.

**cURL Request:**
```bash
curl -X GET "https://api.nasven.com/api/v1/marketplace/catalog"
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "extensions": [
      {
        "id": "c13867b3-85bb-4217-bc18-2e5535560934",
        "slug": "whatsapp-cloud",
        "name": "WhatsApp Cloud API (Meta)",
        "category": "MESSAGING",
        "provider": "META",
        "description": "Official Meta WhatsApp Business Cloud API for high-volume automated customer conversations.",
        "iconUrl": "/icons/whatsapp.svg",
        "requiredFields": ["phoneNumberId", "accessToken", "businessAccountId", "webhookVerifyToken"],
        "isActive": true
      },
      {
        "id": "e963b53f-4c56-4aa2-8e01-22941fa9dae2",
        "slug": "plivo-voice-sms",
        "name": "Plivo Telephony & Voice Calling",
        "category": "TELEPHONY",
        "provider": "PLIVO",
        "description": "Enterprise Cloud Telephony with 1-Click CRM Voice Calling and global carrier-grade SMS.",
        "iconUrl": "/icons/plivo.svg",
        "requiredFields": ["authId", "authToken", "defaultCallerId"],
        "isActive": true
      }
    ]
  }
}
```

---

### 2.2 Get Marketplace Activity Stats (`GET /api/v1/marketplace/stats`)
Requires JWT authentication with active `org_id`. Returns organization aggregated communication telemetry.

**cURL Request:**
```bash
curl -X GET "https://api.nasven.com/api/v1/marketplace/stats" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>"
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "totalCatalog": 3,
    "activeInstalled": 2,
    "messagesDispatched": 142,
    "voiceCallsConnected": 49,
    "webhooksIngested": 88
  }
}
```

---

### 2.3 Get Installed Extensions (`GET /api/v1/marketplace/installed`)
Requires JWT authentication with active `org_id`. Returns tenant's installed extensions without exposing raw decrypted secrets.

**cURL Request:**
```bash
curl -X GET "https://api.nasven.com/api/v1/marketplace/installed" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>"
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "installed": [
      {
        "id": "f892a014-a951-460d-9bcf-6949ae92fc01",
        "orgId": "2c9432f7-418b-4bcf-a548-31be7a139a66",
        "extensionId": "c13867b3-85bb-4217-bc18-2e5535560934",
        "slug": "whatsapp-cloud",
        "name": "WhatsApp Cloud API (Meta)",
        "category": "MESSAGING",
        "provider": "META",
        "isEnabled": true,
        "webhookSecret": "b948cf1038e2194a",
        "installedAt": "2026-11-09T09:30:00.000Z"
      }
    ]
  }
}
```

---

### 2.3 Install or Update Extension (`POST /api/v1/marketplace/install/:slug`)
Requires role `OWNER` or `ADMIN`. The backend automatically encrypts credentials using AES-256-GCM.

**cURL Request:**
```bash
curl -X POST "https://api.nasven.com/api/v1/marketplace/install/whatsapp-cloud" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>" \
  -H "Content-Type: application/json" \
  -d '{
    "config": {
      "phoneNumberId": "109847291823901",
      "accessToken": "EAABs...",
      "businessAccountId": "981273918273"
    }
  }'
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Extension 'whatsapp-cloud' installed successfully",
  "data": {
    "id": "f892a014-a951-460d-9bcf-6949ae92fc01",
    "orgId": "2c9432f7-418b-4bcf-a548-31be7a139a66",
    "extensionId": "c13867b3-85bb-4217-bc18-2e5535560934",
    "isEnabled": true,
    "webhookSecret": "b948cf1038e2194a",
    "slug": "whatsapp-cloud",
    "name": "WhatsApp Cloud API (Meta)"
  }
}
```

---

### 2.4 Toggle Extension State (`POST /api/v1/marketplace/toggle/:slug`)
Enables or disables an extension without deleting configuration.

**cURL Request:**
```bash
curl -X POST "https://api.nasven.com/api/v1/marketplace/toggle/whatsapp-cloud" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>" \
  -H "Content-Type: application/json" \
  -d '{"isEnabled": false}'
```

---

### 2.5 Uninstall Extension (`DELETE /api/v1/marketplace/uninstall/:slug`)
Permanently removes the extension configuration for this tenant.

**cURL Request:**
```bash
curl -X DELETE "https://api.nasven.com/api/v1/marketplace/uninstall/whatsapp-cloud" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>"
```

---

### 2.6 Send Outbound Message (`POST /api/v1/marketplace/quick-actions/send-message`)
Dispatches an outbound WhatsApp or Arattai message using the tenant's installed messaging extension.

**cURL Request:**
```bash
curl -X POST "https://api.nasven.com/api/v1/marketplace/quick-actions/send-message" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>" \
  -H "Content-Type: application/json" \
  -d '{
    "to": "+919876543210",
    "body": "Hello from Nasven! Your inquiry has been received."
  }'
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "messageId": "wamid.HBgLMzkxOTgyNzM...",
    "status": "SENT",
    "provider": "Meta WhatsApp Cloud API",
    "sentAt": "2026-11-09T09:35:00.000Z"
  }
}
```

---

### 2.7 Initiate Outbound Voice Call (`POST /api/v1/marketplace/quick-actions/initiate-call`)
Initiates an outbound telephony call via Plivo.

**cURL Request:**
```bash
curl -X POST "https://api.nasven.com/api/v1/marketplace/quick-actions/initiate-call" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>" \
  -H "Content-Type: application/json" \
  -d '{
    "to": "+919876543210",
    "sayText": "Connecting with Nasven Support"
  }'
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "callUuid": "e7b02941-8c41-482a-bc91-20941fa9dae2",
    "status": "INITIATED",
    "provider": "Plivo Telephony Engine",
    "startedAt": "2026-11-09T09:36:00.000Z"
  }
}
```

---

### 2.8 Activity & Communication Logs (`GET /api/v1/marketplace/activity-logs`)
Returns paginated logs of calls, WhatsApp messages, SMS, and webhooks.

**cURL Request:**
```bash
curl -X GET "https://api.nasven.com/api/v1/marketplace/activity-logs?limit=20&offset=0" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>"
```

---

### 2.9 Webhooks Endpoint (`GET/POST /api/v1/marketplace/webhooks/:slug`)
* `GET /webhooks/whatsapp-cloud`: Meta Webhook challenge verification with `hub.mode`, `hub.challenge`, and `hub.verify_token`.
* `GET /webhooks/plivo-voice-sms/answer`: Plivo XML call flow execution.
* `POST /webhooks/:slug`: Inbound messaging & status callback ingestor (verifies signatures and logs activity in sub-10ms).


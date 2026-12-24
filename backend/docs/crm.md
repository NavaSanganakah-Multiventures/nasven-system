---
title: "Archived: CRM API"
description: "Historical Phase D3/D4 record. The legacy module was retired; this is not a current product or API contract."
---

# CRM Module API Documentation

> **Status: DEPRECATED / REMOVED IN PHASE D3** — The `/api/v1/crm/*` HTTP router and `backend/services/core-api/src/modules/crm/` code were retired and removed in Phase **D3** (`Rule 20 §4.2`). Legacy `crm_contacts`, `crm_deals`, and `crm_activities` PostgreSQL tables were dropped in Phase **D4** (`Rule 04 §7`).
> **Phase D4:** all non-Vedic tables referenced here were dropped by migration `0060_retire_non_vedic_tables.sql`; this document is historical reference only.

**Module:** `/api/v1/crm` *(unmounted in Phase D3)*  
**Brand:** NASVEN  
**RBAC Permissions:** `crm:read`, `crm:write`, `crm:admin`

---

## 1. Table Schemas

### 1.1 `crm_contacts`
* **Foreign Keys:**
  * `org_id REFERENCES organizations(id) ON DELETE CASCADE`
  * `assigned_to REFERENCES users(id) ON DELETE SET NULL`
* **Indexes:** Composite B-Tree `INDEX (org_id, created_at DESC)`, `INDEX (org_id, lead_status)`, `INDEX (org_id, assigned_to)`, `INDEX (org_id, lead_source)`
* **Fields:** `lead_status` (e.g. `'NEW'`, `'CONTACTED'`, `'QUALIFIED'`, `'PROPOSAL_SENT'`, `'CONVERTED'`, `'LOST'`), `lead_source` (default: `'DIRECT'`)
* **JSONB Fields:** `custom_fields` for custom lead attributes

### 1.2 `crm_deals`
* **Foreign Keys:**
  * `org_id REFERENCES organizations(id) ON DELETE CASCADE`
  * `contact_id REFERENCES crm_contacts(id) ON DELETE SET NULL`
* **Indexes:**
  * `INDEX (org_id, created_at DESC)`
  * `INDEX (org_id, pipeline_stage)`
  * `INDEX (org_id, contact_id)`
* **Pipeline Stages:** `'QUALIFICATION'`, `'PROPOSAL'`, `'NEGOTIATION'`, `'CLOSED_WON'`, `'CLOSED_LOST'`

### 1.3 `crm_activities`
* **Foreign Keys:**
  * `org_id REFERENCES organizations(id) ON DELETE CASCADE`
  * `contact_id REFERENCES crm_contacts(id) ON DELETE CASCADE`
  * `deal_id REFERENCES crm_deals(id) ON DELETE SET NULL`
  * `user_id REFERENCES users(id) ON DELETE SET NULL`
* **Indexes:** Composite B-Tree `INDEX (org_id, contact_id, created_at DESC)`, `INDEX (org_id, deal_id, created_at DESC)`
* **Activity Types:** `'CALL'`, `'WHATSAPP'`, `'EMAIL'`, `'MEETING'`, `'NOTE'`, `'STATUS_CHANGE'`, `'STAGE_CHANGE'`

---

## 2. API Endpoints

### 2.1 List Contacts (`GET /api/v1/crm/contacts`)
Query Parameters: `search` (case-insensitive search in name, email, phone), `status` (e.g. `'NEW'`, `'QUALIFIED'`), `city`, `assignedTo` (user UUID), `limit` (default: 50, max: 100), `offset` (default: 0).

**cURL Request:**
```bash
curl -X GET "https://api.nasven.com/api/v1/crm/contacts?search=Ramesh&status=QUALIFIED&limit=10&offset=0" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01"
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "contacts": [
      {
        "id": "con_1729780100_9b2",
        "orgId": "org_48ae92fc01",
        "firstName": "Ramesh",
        "lastName": "Sharma",
        "email": "ramesh@example.com",
        "phone": "+919876543210",
        "leadStatus": "QUALIFIED",
        "customFields": { "preferredCourse": "Vedanta Studies" },
        "createdAt": "2026-10-24T17:05:00.000Z"
      }
    ],
    "pagination": { "total": 1, "limit": 10, "offset": 0 }
  }
}
```

---

### 2.2 Create Contact (`POST /api/v1/crm/contacts`)

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/crm/contacts \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Ramesh",
    "lastName": "Sharma",
    "email": "ramesh@example.com",
    "phone": "+919876543210",
    "leadStatus": "QUALIFIED",
    "customFields": { "city": "Biaora", "source": "Website Form" }
  }'
```

---

### 2.3 List Deals (`GET /api/v1/crm/deals`)
Query Parameters: `stage` (e.g. `'QUALIFICATION'`, `'PROPOSAL'`, etc.), `contactId`, `limit` (default: 50), `offset` (default: 0).

**cURL Request:**
```bash
curl -X GET "https://api.nasven.com/api/v1/crm/deals?stage=QUALIFICATION" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01"
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 1,
    "limit": 50,
    "offset": 0,
    "deals": [
      {
        "id": "8c42289f-8566-4c4c-bbf9-715a9ffc5d01",
        "org_id": "00000000-0000-0000-0000-000000000001",
        "title": "Gurukul ERP Implementation - Suthaliya",
        "contact_id": "con_1729780100_9b2",
        "pipeline_stage": "QUALIFICATION",
        "amount": 250000.00,
        "currency": "INR",
        "probability": 40,
        "expected_close_date": "2026-12-15",
        "notes": "Decision maker meeting scheduled",
        "custom_fields": { "territory": "MP-Central" },
        "contact_first_name": "Ramesh",
        "contact_last_name": "Sharma",
        "contact_email": "ramesh@example.com",
        "contact_phone": "+919876543210",
        "created_at": "2026-11-06T10:00:00.000Z",
        "updated_at": "2026-11-06T10:00:00.000Z"
      }
    ]
  }
}
```

---

### 2.4 Get Deals Summary (`GET /api/v1/crm/deals/summary`)
Returns aggregated metrics grouped by pipeline stage, total valuation, and win rate.

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/crm/deals/summary \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01"
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "stages": {
      "QUALIFICATION": { "count": 3, "totalAmount": 750000.00 },
      "PROPOSAL": { "count": 2, "totalAmount": 500000.00 },
      "NEGOTIATION": { "count": 1, "totalAmount": 300000.00 },
      "CLOSED_WON": { "count": 4, "totalAmount": 1200000.00 },
      "CLOSED_LOST": { "count": 1, "totalAmount": 150000.00 }
    },
    "totalDeals": 11,
    "totalValue": 2900000.00,
    "wonValue": 1200000.00,
    "wonCount": 4,
    "winRate": 36
  }
}
```

---

### 2.5 Create Deal (`POST /api/v1/crm/deals`)

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/crm/deals \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Aditya Gurukul Multi-Branch ERP",
    "contactId": "con_1729780100_9b2",
    "pipelineStage": "QUALIFICATION",
    "amount": 350000,
    "currency": "INR",
    "probability": 50,
    "expectedCloseDate": "2026-12-31",
    "notes": "Custom Vedic calendar module requested"
  }'
```

---

### 2.6 Update Deal Stage (`PATCH /api/v1/crm/deals/:id/stage`)
Optimized for Kanban drag-and-drop operations.

**cURL Request:**
```bash
curl -X PATCH https://api.nasven.com/api/v1/crm/deals/8c42289f-8566-4c4c-bbf9-715a9ffc5d01/stage \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01" \
  -H "Content-Type: application/json" \
  -d '{ "stage": "PROPOSAL" }'
```

---

### 2.7 Delete Deal (`DELETE /api/v1/crm/deals/:id`)

**cURL Request:**
```bash
curl -X DELETE https://api.nasven.com/api/v1/crm/deals/8c42289f-8566-4c4c-bbf9-715a9ffc5d01 \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01"
```

---

### 2.8 Universal 360° Profile (`GET /api/v1/crm/contacts/:id/profile-360`)
Sovereign Cross-Module Mesh (Rule 09): Merges CRM contact information, Books invoices & ledger balances, LMS enrolled courses, and Desk support tickets in a single sub-millisecond call.

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/crm/contacts/con_1729780100_9b2/profile-360 \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "contact": { "id": "con_1729780100_9b2", "fullName": "Ramesh Sharma", "email": "ramesh@example.com" },
    "metrics": {
      "totalBilled": 75000,
      "totalPaid": 50000,
      "outstandingBalance": 25000,
      "openTicketsCount": 1,
      "activeCoursesCount": 2,
      "dealsCount": 1
    },
    "books": { "invoices": [...] },
    "lms": { "enrollments": [...] },
    "desk": { "tickets": [...] },
    "crm": { "deals": [...] }
  }
}
```

---

### 2.9 Bulk Import Contacts (`POST /api/v1/crm/contacts/bulk`)
Allows educational institutions and enterprise businesses to bulk import leads/contacts via CSV or JSON payloads.

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/crm/contacts/bulk \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "contacts": [
      {
        "firstName": "Acharya",
        "lastName": "Dheerendra",
        "email": "dheerendra@navasanganakah.com",
        "phone": "+919876543210",
        "leadStatus": "QUALIFIED",
        "customFields": { "institution": "Aditya Vedika", "city": "Biaora" }
      }
    ]
  }'
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "importedCount": 1,
    "contacts": [
      {
        "id": "6ec6f09e-f4d7-4c24-ba84-ace0af44057c",
        "first_name": "Acharya",
        "last_name": "Dheerendra",
        "email": "dheerendra@navasanganakah.com",
        "phone": "+919876543210",
        "lead_status": "QUALIFIED",
        "custom_fields": { "institution": "Aditya Vedika", "city": "Biaora" },
        "created_at": "2026-11-07T03:50:00.000Z"
      }
    ]
  }
}
```

---

### 2.10 Update Deal Details (`PUT /api/v1/crm/deals/:id`)
Updates valuation amount, title, probability, expected close date, and notes.

**cURL Request:**
```bash
curl -X PUT https://api.nasven.com/api/v1/crm/deals/ca556a01-7d3b-4a3f-96f8-3e597429bf8e \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Aditya Gurukul Multi-Branch ERP",
    "amount": 175000,
    "probability": 85,
    "pipelineStage": "NEGOTIATION",
    "notes": "Approved by academic board"
  }'
```

---

### 2.11 1-Click Deal to Books GST Invoice Conversion (`POST /api/v1/crm/deals/:id/convert-to-invoice`)
Sovereign Cross-Module Mesh (Rule 09): Converts a won CRM deal into an official Books GST invoice. Automatically advances deal stage to `CLOSED_WON` and tags invoice with `source_module: 'crm'` and `source_ref_id: deal.id`.

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/crm/deals/ca556a01-7d3b-4a3f-96f8-3e597429bf8e/convert-to-invoice \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "message": "Deal successfully converted to Books Invoice",
    "deal": {
      "id": "ca556a01-7d3b-4a3f-96f8-3e597429bf8e",
      "pipeline_stage": "CLOSED_WON",
      "custom_fields": {
        "invoiceId": "55c4d39f-22a1-432c-b26a-29774ba1024e",
        "invoiceNumber": "INV-2026-60802",
        "convertedAt": "2026-11-07T03:52:00.000Z"
      }
    },
    "invoice": {
      "id": "55c4d39f-22a1-432c-b26a-29774ba1024e",
      "invoice_number": "INV-2026-60802",
      "total_amount": 175000.00,
      "status": "ISSUED",
      "source_module": "crm",
      "source_ref_id": "ca556a01-7d3b-4a3f-96f8-3e597429bf8e"
    }
  }
}
```


---

## 5. Extension-Powered Communication Quick Actions (Rule 13)

### 5.1 Click-to-Call Contact (`POST /api/v1/crm/contacts/:id/call`)
Initiates an outbound telephony call to the contact's phone number using the installed Marketplace telephony extension (e.g., Plivo).

**cURL Request:**
```bash
curl -X POST "https://api.nasven.com/api/v1/crm/contacts/ca556a01-7d3b-4a3f-96f8-3e597429bf8e/call" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>" \
  -H "Content-Type: application/json" \
  -d '{"sayText": "Connecting with our senior academic counselor"}'
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Call initiated to Ramesh (+919876543210)",
  "data": {
    "callUuid": "e7b02941-8c41-482a-bc91-20941fa9dae2",
    "status": "INITIATED",
    "provider": "Plivo Telephony Engine",
    "startedAt": "2026-11-09T09:36:00.000Z"
  }
}
```

---

### 5.3 Two-Legged Bridge Call via Plivo (`POST /api/v1/crm/contacts/:id/bridge-call`)
Initiates a two-legged outbound bridge call connecting the counselor/agent phone first and then bridging to the lead/contact, with full dual-channel audio recording saved.

**cURL Request:**
```bash
curl -X POST "https://api.nasven.com/api/v1/crm/contacts/ca556a01-7d3b-4a3f-96f8-3e597429bf8e/bridge-call" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>" \
  -H "Content-Type: application/json" \
  -d '{
    "agentPhone": "+919876543210",
    "greeting": "Connecting counselor with lead Ramesh",
    "record": true
  }'
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Two-legged bridge call initiated successfully via Plivo",
  "call": {
    "callUuid": "plivo-call-uuid-881920",
    "status": "INITIATED"
  }
}
```

---

### 5.4 1-Click Outbound SMS via Plivo (`POST /api/v1/crm/contacts/:id/sms`)
Sends an outbound SMS message to the contact's registered phone number via the Plivo extension.

**cURL Request:**
```bash
curl -X POST "https://api.nasven.com/api/v1/crm/contacts/ca556a01-7d3b-4a3f-96f8-3e597429bf8e/sms" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Namaste Ramesh ji! Your admission consultation is scheduled for tomorrow at 10 AM. - NASVEN"
  }'
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "SMS dispatched successfully via Plivo",
  "sms": {
    "messageId": "plivo-msg-772910",
    "status": "SENT"
  }
}
```

---

## 6. Interaction Timeline & Activities

### 6.1 List Contact Activities (`GET /api/v1/crm/contacts/:id/activities`)
Query Parameters: `limit` (default: 50), `offset` (default: 0).

**cURL Request:**
```bash
curl -X GET "https://api.nasven.com/api/v1/crm/contacts/ca556a01-7d3b-4a3f-96f8-3e597429bf8e/activities" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>"
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 1,
    "limit": 50,
    "offset": 0,
    "activities": [
      {
        "id": "act_8849102-11bc",
        "org_id": "00000000-0000-0000-0000-000000000001",
        "contact_id": "ca556a01-7d3b-4a3f-96f8-3e597429bf8e",
        "user_id": "usr_99102834-00",
        "user_name": "Counselor Sharma",
        "activity_type": "CALL",
        "title": "Outbound Discovery Call",
        "description": "Discussed Gurukul admission for Grade 6",
        "metadata": { "durationSeconds": 312 },
        "created_at": "2026-11-11T09:00:00.000Z"
      }
    ]
  }
}
```

### 6.2 Log Activity (`POST /api/v1/crm/contacts/:id/activities`)

**cURL Request:**
```bash
curl -X POST "https://api.nasven.com/api/v1/crm/contacts/ca556a01-7d3b-4a3f-96f8-3e597429bf8e/activities" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: <ORG_ID>" \
  -H "Content-Type: application/json" \
  -d '{
    "activityType": "NOTE",
    "title": "Meeting Summary",
    "description": "Parent expressed interest in boarding gurukul curriculum"
  }'
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "act_9920192-33cc",
    "org_id": "00000000-0000-0000-0000-000000000001",
    "contact_id": "ca556a01-7d3b-4a3f-96f8-3e597429bf8e",
    "activity_type": "NOTE",
    "title": "Meeting Summary",
    "description": "Parent expressed interest in boarding gurukul curriculum",
    "metadata": {},
    "created_at": "2026-11-11T09:05:00.000Z"
  }
}
```



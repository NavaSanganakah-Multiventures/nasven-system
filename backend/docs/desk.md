---
title: "Archived: Desk / Helpdesk"
description: "Historical Phase D3/D4 record. The legacy module was retired; this is not a current product or API contract."
---

# Desk (Support & Helpdesk) Documentation

> **Status: DEPRECATED / REMOVED IN PHASE D3** — The `/api/v1/desk/*` HTTP router and `backend/services/core-api/src/modules/desk/` code were retired and removed in Phase **D3** (`Rule 20 §4.2`). Legacy `desk_tickets` and `desk_ticket_messages` PostgreSQL tables were dropped in Phase **D4** (`Rule 04 §7`).
> **Phase D4:** all non-Vedic tables referenced here were dropped by migration `0060_retire_non_vedic_tables.sql`; this document is historical reference only.

**Module:** `/api/v1/desk` *(unmounted in Phase D3)*  
**Brand:** NASVEN  
**RBAC Permissions:** `desk:read`, `desk:write`, `desk:admin`

---

## 1. Table Schemas

### 1.1 `desk_tickets`
* **Foreign Keys:**
  * `org_id REFERENCES organizations(id) ON DELETE CASCADE`
  * `creator_id REFERENCES users(id) ON DELETE CASCADE`
  * `contact_id REFERENCES crm_contacts(id) ON DELETE SET NULL` (Unified CRM Contact - Rule 09)
  * `assigned_to REFERENCES users(id) ON DELETE SET NULL`
* **Indexes:** Composite `INDEX (org_id, created_at DESC)`, `INDEX (org_id, status)`, `INDEX (org_id, assigned_to)`, `INDEX (org_id, contact_id)`
* **Priority Levels & SLA Targets:**
  * `URGENT`: 2 Hours SLA
  * `HIGH`: 8 Hours SLA
  * `MEDIUM`: 24 Hours SLA
  * `LOW`: 48 Hours SLA

### 1.2 `desk_ticket_messages`
* **Foreign Keys:**
  * `org_id REFERENCES organizations(id) ON DELETE CASCADE`
  * `ticket_id REFERENCES desk_tickets(id) ON DELETE CASCADE`
  * `sender_id REFERENCES users(id) ON DELETE CASCADE`
* **Indexes:** Composite `INDEX (org_id, ticket_id, created_at ASC)`

---

## 2. API Endpoints

### 2.1 List Tickets (`GET /api/v1/desk/tickets`)
Query Parameters: `status` (`'OPEN'`, `'IN_PROGRESS'`, `'RESOLVED'`, `'CLOSED'`), `priority`, `sla` (`'breached'`, `'active'`), `limit` (default: 50, max: 100), `offset` (default: 0).

**cURL Request:**
```bash
curl -X GET "https://api.nasven.com/api/v1/desk/tickets?status=OPEN&sla=breached" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01"
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 1,
    "tickets": [
      {
        "id": "tkt_1729780400_33a",
        "org_id": "00000000-0000-0000-0000-000000000001",
        "creator_id": "00000000-0000-0000-0000-000000000101",
        "assigned_to": "00000000-0000-0000-0000-000000000102",
        "subject": "Inquiry regarding Gurukul batch scheduling",
        "description": "Please assist in configuring evening slot attendance.",
        "priority": "HIGH",
        "status": "OPEN",
        "sla_due_at": "2026-11-06T18:00:00.000Z",
        "is_escalated": false,
        "resolved_at": null,
        "created_at": "2026-11-06T10:00:00.000Z",
        "updated_at": "2026-11-06T10:00:00.000Z",
        "creator_name": "Acharya Pandit Dheerendra Tripathi",
        "creator_email": "admin@navasanganakah.com",
        "assigned_name": "Support Staff",
        "assigned_email": "support@nasven.com",
        "sla": {
          "slaHours": 8,
          "slaDueAt": "2026-11-06T18:00:00.000Z",
          "isBreached": false,
          "hoursRemaining": 7.5
        }
      }
    ]
  }
}
```

---

### 2.2 Create Ticket (`POST /api/v1/desk/tickets`)

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/desk/tickets \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01" \
  -H "Content-Type: application/json" \
  -d '{
    "contactId": "00000000-0000-0000-0000-000000000002",
    "subject": "Inquiry regarding Gurukul batch scheduling",
    "description": "Please assist in configuring evening slot attendance.",
    "priority": "HIGH"
  }'
```

*Note:* If `contactId` is omitted, the backend automatically resolves it against `crm_contacts` using the creator's email and phone. Upon ticket creation, the backend emits domain event `ticket.created` via `EventBus.enqueue` for autonomous AI Staff triage and SLA tracking (Rule 14).

---

### 2.3 Update Ticket Status (`PATCH /api/v1/desk/tickets/:id/status`)

**cURL Request:**
```bash
curl -X PATCH https://api.nasven.com/api/v1/desk/tickets/tkt_1729780400_33a/status \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "RESOLVED",
    "assignedTo": "00000000-0000-0000-0000-000000000102"
  }'
```

---

### 2.4 Escalate Ticket SLA (`PATCH /api/v1/desk/tickets/:id/escalate`)
Marks ticket `is_escalated = true` and boosts priority level.

**cURL Request:**
```bash
curl -X PATCH https://api.nasven.com/api/v1/desk/tickets/tkt_1729780400_33a/escalate \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01"
```

---

### 2.5 Ticket Messages & Conversations (`GET / POST /api/v1/desk/tickets/:id/messages`)

**List Messages:**
```bash
curl -X GET https://api.nasven.com/api/v1/desk/tickets/tkt_1729780400_33a/messages \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01"
```

**Add Reply / Message:**
```bash
curl -X POST https://api.nasven.com/api/v1/desk/tickets/tkt_1729780400_33a/messages \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "We have resolved the timetable slot conflict. Please verify on your portal.",
    "isInternal": false
  }'
```

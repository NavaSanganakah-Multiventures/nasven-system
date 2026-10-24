# Desk (Support & Helpdesk) Documentation

**Module:** `/api/v1/desk`  
**Brand:** NASVEN  
**RBAC Permissions:** `desk:read`, `desk:write`, `desk:admin`

---

## 1. Table Schema (`desk_tickets`)
* **Foreign Keys:**
  * `org_id REFERENCES organizations(id) ON DELETE CASCADE`
  * `creator_id REFERENCES users(id) ON DELETE CASCADE`
  * `assigned_to REFERENCES users(id) ON DELETE SET NULL`
* **Indexes:** Composite `INDEX (org_id, created_at DESC)`, `INDEX (org_id, status)`

---

## 2. API Endpoints

### 2.1 List Tickets (`GET /api/v1/desk/tickets`)

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/desk/tickets \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01"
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
    "subject": "Inquiry regarding Gurukul batch scheduling",
    "priority": "HIGH",
    "description": "Please assist in configuring evening slot attendance."
  }'
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "tkt_1729780400_33a",
    "orgId": "org_48ae92fc01",
    "creatorId": "usr_99bf21ab45",
    "subject": "Inquiry regarding Gurukul batch scheduling",
    "priority": "HIGH",
    "status": "OPEN",
    "assignedTo": null,
    "createdAt": "2026-10-24T17:20:00.000Z"
  }
}
```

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
    "assignedTo": "usr_support_agent_01"
  }'
```

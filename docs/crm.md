# CRM Module API Documentation

**Module:** `/api/v1/crm`  
**Brand:** NASVEN  
**RBAC Permissions:** `crm:read`, `crm:write`, `crm:admin`

---

## 1. Table Schema (`crm_contacts`)
* **Foreign Key:** `org_id REFERENCES organizations(id) ON DELETE CASCADE`
* **Indexes:** Composite B-Tree `INDEX (org_id, created_at DESC)`, `INDEX (org_id, lead_status)`
* **JSONB Fields:** `custom_fields` for custom lead attributes

---

## 2. API Endpoints

### 2.1 List Contacts (`GET /api/v1/crm/contacts`)
Query Parameters: `limit` (default: 20), `offset` (default: 0).

**cURL Request:**
```bash
curl -X GET "https://api.nasven.com/api/v1/crm/contacts?limit=10&offset=0" \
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

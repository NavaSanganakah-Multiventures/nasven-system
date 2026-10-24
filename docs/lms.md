# Customizable LMS & Gurukul/University ERP Documentation

**Module:** `/api/v1/lms`  
**Brand:** NASVEN  
**RBAC Permissions:** `lms:read`, `lms:write`, `lms:admin`

---

## 1. Dynamic Gurukul-to-University Architecture
* Uses indexed PostgreSQL `JSONB` column `terminology_config` in `organizations`.
* A single database dynamically powers:
  * **Gurukuls:** Shakha, Acharya, Shishya, Veda Krama.
  * **Universities / Colleges:** Course, Professor, Student, Semester.
  * **Coaching Centers:** Batch, Mentor, Candidate, Test Series.

---

## 2. API Endpoints

### 2.1 List Courses / Shakhas (`GET /api/v1/lms/courses`)

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/lms/courses \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01"
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "courses": [
      {
        "id": "crs_1729780200_12a",
        "orgId": "org_48ae92fc01",
        "title": "Rigveda Samhita Adhyayan",
        "code": "VED-101",
        "description": "Comprehensive study of Vedic hymns and swaras",
        "isPublished": true,
        "createdAt": "2026-10-24T17:10:00.000Z"
      }
    ],
    "terminology": {
      "course": "Shakha / Subject",
      "instructor": "Acharya",
      "student": "Shishya",
      "batch": "Mandala"
    }
  }
}
```

---

### 2.2 Configure Institution Terminology (`POST /api/v1/lms/terminology`)

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/lms/terminology \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01" \
  -H "Content-Type: application/json" \
  -d '{
    "course": "Shakha / Subject",
    "instructor": "Acharya",
    "student": "Shishya",
    "batch": "Mandala"
  }'
```

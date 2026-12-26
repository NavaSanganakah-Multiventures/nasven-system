# Yagya Ashram API Documentation

**Base URL:** `https://api.nasven.com/api/v1/yagya`  
**Brand:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED / NASVEN  
**Public Website:** `https://www.yagyaashram.com`  
**Domain Scope:** Vedic Yagya educational portal workflows, Daily Agnihotra guides, Digital Online Sankalps, and Cultural Devotee Reflections (OPC `NIC 62011` compliant — charitable donations disabled per `Rule 20`).  
**Database Tables:** `yagya_services`, `yagya_sankalps`, `yagya_donations` *(historical schema retained read-only; donations disabled)*, `yagya_testimonials` (Migrations `0021_yagya_ashram_core.sql`, `0057_yagya_opc_compliance_content_sync.sql`).  
**Status (`Rule 06 §4.5`, 2026-12-26):** `IMPLEMENTED` — mounted at `/api/v1/yagya` with tests in `backend/tests/test-yagya-opc-compliance.ts`; `POST /api/v1/yagya/donations` is `DEPRECATED` (`410 Gone` under `Rule 20`).

---

## 1. Endpoints Overview

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/yagya/services` | Public | List active Vedic IKS & Yagya study catalog entries (`STATUS: IMPLEMENTED`) |
| `POST` | `/api/v1/yagya/sankalp` | Public / Devotee | Register a digital Vedic Sankalp & generate persistent token (`STATUS: IMPLEMENTED`) |
| `GET` | `/api/v1/yagya/sankalp/:token` | Public / Devotee | Verify and fetch Sankalp status by token (`STATUS: IMPLEMENTED`) |
| `POST` | `/api/v1/yagya/donations` | **Deprecated (`410 Gone`)** | Charitable donations disabled under OPC `NIC 62011` compliance (`Rule 20`) |
| `GET` | `/api/v1/yagya/testimonials` | Public | Fetch approved cultural & educational reflections (`STATUS: IMPLEMENTED`) |

---

## 2. API Specifications

### A. `GET /api/v1/yagya/services`
Retrieves the canonical catalog of all Vedic IKS & Yagya study records (Agnihotra, Mahamrityunjaya, Navgrah, Gayatri, Rudrabhishek, Pitrushanti, Lakshmi, Chandi) with categorizations, shlokas, and samagri references.

- **Request Headers:** None (Public)
- **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": [
    {
      "id": "agnihotra",
      "name": "नित्य दैनिक अग्निहोत्र",
      "tagline": "सूर्योदय-सूर्यास्त अनुशासन व सात्विक चेतना अभ्यास",
      "category": "daily",
      "shloka": "अग्नये स्वाहा इदं अग्नये न मम। प्रजापतये स्वाहा इदं प्रजापतये न मम॥",
      "description": "सूर्योदय एवं सूर्यास्त के समय पारंपरिक वैदिक अग्निहोत्र विधि, मंत्रोच्चार एवं कुण्ड-ज्यामिति का शास्त्रीय परिचय।",
      "benefits": ["गृह में सकारात्मक सात्विक वातावरण की भावना", "दैनिक अनुशासन एवं प्रकृति-कृतज्ञता बोध"],
      "samagri": "देशी गाय का घृत, पलाश/आम की समिधा, अक्षत, गुग्गल",
      "dakshina": 501.0,
      "sort_order": 1
    }
  ]
}
```

---

### B. `POST /api/v1/yagya/sankalp`
Submits a digital online Vedic Sankalp record into the database. Generates a unique, non-colliding tracking token (`YA-YYYY-XXXXXX`).

- **Request Headers:** `Content-Type: application/json`
- **Request Body Schema:**
```json
{
  "fullName": "धीरेंद्र त्रिपाठी",
  "parentName": "श्री रामशरण त्रिपाठी",
  "gotra": "भारद्वाज",
  "nakshatra": "रोहिणी",
  "rashi": "वृषभ",
  "yagyaId": "mahamrityunjaya",
  "sankalpDate": "2026-11-15",
  "phone": "+919876543210",
  "purpose": "मानसिक शांति, स्वाध्याय एवं सात्विक जीवन",
  "address": "ब्यावरा, राजगढ़ (म.प्र.) - ४६५६७७"
}
```
- **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "message": "पावन यज्ञ संकल्प सफलतापूर्वक पंजीकृत हुआ।",
  "data": {
    "id": "c1f7b8d0-1234-5678-90ab-cdef12345678",
    "token": "YA-2026-489123",
    "full_name": "धीरेंद्र त्रिपाठी",
    "parent_name": "श्री रामशरण त्रिपाठी",
    "gotra": "भारद्वाज",
    "nakshatra": "रोहिणी",
    "rashi": "वृषभ",
    "yagya_id": "mahamrityunjaya",
    "yagya_name": "महामृत्युंजय मंत्र अनुष्ठान",
    "sankalp_date": "2026-11-15",
    "phone": "+919876543210",
    "purpose": "मानसिक शांति, स्वाध्याय एवं सात्विक जीवन",
    "address": "ब्यावरा, राजगढ़ (म.प्र.) - ४६५६७७",
    "status": "REGISTERED",
    "created_at": "2026-11-02T08:00:00.000Z"
  }
}
```

---

### C. `GET /api/v1/yagya/sankalp/:token`
Fetches a previously registered Sankalp for verification, printing, and tracking.

- **Request Parameters:** `token` (e.g. `YA-2026-489123`)
- **Success Response (HTTP 200 OK):** Returns the full `YagyaSankalpRecord`.
- **Error Response (HTTP 404 Not Found):**
```json
{
  "success": false,
  "error": {
    "code": "SANKALP_NOT_FOUND",
    "message": "संकल्प विवरण नहीं मिला।"
  }
}
```

---

### D. `POST /api/v1/yagya/donations` *(Deprecated — HTTP `410 Gone`)*
Donation collection is permanently disabled under internal OPC governance and `Rule 20` (`NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED`, `NIC 62011`).

- **Gone Response (HTTP 410 Gone):**
```json
{
  "success": false,
  "error": {
    "code": "DONATIONS_DISABLED_UNDER_OPC",
    "message": "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED operates as a commercial software and educational portal (NIC 62011); donation pledges are disabled."
  }
}
```

---

### E. `GET /api/v1/yagya/testimonials`
Fetches all approved cultural reflections (zero miracle/medical outcome claims).

- **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "डॉ. आलोक शर्मा",
      "location": "भोपाल, म.प्र.",
      "yagya_name": "महामृत्युंजय मंत्र स्वाध्याय",
      "quote": "कठिन पारिवारिक परिस्थितियों के समय आश्रम के आचार्यों से महामृत्युंजय मंत्र के शुद्ध उच्चारण और संकल्प-ध्यान का मार्गदर्शन मिला...",
      "impact": "आध्यात्मिक धैर्य व शांति",
      "rating": 5
    }
  ]
}
```

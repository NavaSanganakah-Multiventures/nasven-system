# Yagya Ashram API Documentation

**Base URL:** `https://api.nasven.com/api/v1/yagya`  
**Brand:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED / NASVEN  
**Public Website:** `https://www.yagyaashram.com`  
**Domain Scope:** Vedic Yagyas, Daily Agnihotra, Online Sankalps, Seva Donations, and Devotee Faith Testimonials.  
**Database Tables:** `yagya_services`, `yagya_sankalps`, `yagya_donations`, `yagya_testimonials` (Migration `0021_yagya_ashram_core.sql`).

---

## 1. Endpoints Overview

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/yagya/services` | Public | List all active Vedic Yagya services with mantras & benefits |
| `POST` | `/api/v1/yagya/sankalp` | Public / Devotee | Register a Vedic Sankalp & generate persistent token |
| `GET` | `/api/v1/yagya/sankalp/:token` | Public / Devotee | Verify and fetch Sankalp status by token |
| `POST` | `/api/v1/yagya/donations` | Public | Record a transparent seva pledge or UPI contribution |
| `GET` | `/api/v1/yagya/testimonials` | Public | Fetch approved devotee faith testimonials |

---

## 2. API Specifications

### A. `GET /api/v1/yagya/services`
Retrieves the canonical catalog of all Vedic Yagyas (Agnihotra, Mahamrityunjaya, Navgrah, Gayatri, Rudrabhishek, Pitrushanti, Lakshmi, Chandi) with categorizations, shlokas, samagri, and dakshina.

- **Request Headers:** None (Public)
- **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": [
    {
      "id": "agnihotra",
      "name": "नित्य दैनिक अग्निहोत्र",
      "tagline": "गृह-शांति व पर्यावरण शुद्धि का श्रेष्ठतम साधन",
      "category": "daily",
      "shloka": "अग्नये स्वाहा इदं अग्नये न मम। प्रजापतये स्वाहा इदं प्रजापतये न मम॥",
      "description": "सूर्योदय एवं सूर्यास्त के समय गाय के शुद्ध घृत, अक्षत एवं समिधा द्वारा संपन्न वैदिक हविष्य।",
      "benefits": ["गृह में सकारात्मक ऊर्जा का संचार", "वातावरण से विषाक्तता का नाश"],
      "samagri": "देशी गाय का घृत, पलाश/आम की समिधा, अक्षत, गुग्गल",
      "dakshina": 501.0,
      "sort_order": 1
    }
  ]
}
```

---

### B. `POST /api/v1/yagya/sankalp`
Submits an authentic online Vedic Sankalp into the database. Generates a unique, non-colliding tracking token (`YA-YYYY-XXXXXX`).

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
  "purpose": "आरोग्य, सुख-समृद्धि एवं दीर्घायु लाभ",
  "address": "वार्ड नं. २, गिंदौरहाट, सुठालिया, राजगढ़ (म.प्र.) - ४६५६७७"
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
    "yagya_name": "महामृत्युंजय महायज्ञ",
    "sankalp_date": "2026-11-15",
    "phone": "+919876543210",
    "purpose": "आरोग्य, सुख-समृद्धि एवं दीर्घायु लाभ",
    "address": "वार्ड नं. २, गिंदौरहाट, सुठालिया, राजगढ़ (म.प्र.) - ४६५६७७",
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

### D. `POST /api/v1/yagya/donations`
Records a transparent seva pledge or UPI contribution.

- **Request Body:**
```json
{
  "donorName": "आलोक शर्मा",
  "donorPhone": "+919876543210",
  "donorEmail": "donor@example.com",
  "amount": 1100,
  "sevaType": "सुरभि गोमाता नित्य आहार सेवा",
  "paymentMethod": "UPI",
  "utrNumber": "UPI-1234567890"
}
```
- **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "message": "सहयोग संकल्प सफलतापूर्वक दर्ज हुआ। पावन आशीर्वाद।",
  "data": {
    "token": "SEVA-2026-891234",
    "amount": "1100.00",
    "payment_status": "PLEDGED"
  }
}
```

---

### E. `GET /api/v1/yagya/testimonials`
Fetches all approved devotee faith stories.

- **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "डॉ. आलोक शर्मा",
      "location": "भोपाल, म.प्र.",
      "yagya_name": "महामृत्युंजय महायज्ञ",
      "quote": "मेरे पूज्य पिताजी गंभीर स्वास्थ्य संकट में थे...",
      "impact": "आरोग्य एवं दीर्घायु लाभ",
      "rating": 5
    }
  ]
}
```

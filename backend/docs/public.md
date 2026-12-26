# Public Site API Module Specification

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Director:** Acharya Pandit Dheerendra Tripathi  
**Base URL:** `https://api.nasven.com/api/v1/public`  
**Authentication:** Unauthenticated (Public endpoints with rate limits and size guards)  
**Status (`Rule 06 §4.5`, 2026-12-26):** `IMPLEMENTED` — mounted at `/api/v1/public` with tests in `backend/tests/test-public-site-api.ts`. Allowed CORS origins are enforced centrally by `backend/services/core-api/src/middlewares/cors.middleware.ts`.

---

## Overview

The Public Site API serves unauthenticated endpoints called directly by the corporate landing portal (`www.nasven.com`). It manages visitor inquiries from the contact form and email OTP issuance/verification for initial access sessions.

CORS is enforced centrally in `backend/services/core-api/src/middlewares/cors.middleware.ts`, allowing HTTPS requests from official domains (`nasven.com`, `*.nasven.com`, `navasanganakah.com`, `*.navasanganakah.com`, `yagyaashram.com`, `*.yagyaashram.com`, `acharypdt.com`, `*.acharypdt.com`, `vartalekh.in`, `*.vartalekh.in`, and `*.nasven.workers.dev`), configured `ALLOWED_ORIGINS` entries, and non-credentialed `x-api-key` consumers. Retired `dheetantra.*` hosts are explicitly blocked.

---

## Endpoints

### 1. Submit Inquiry
Creates a new contact inquiry record in the `public_inquiries` table.

- **Method:** `POST`
- **Route:** `/api/v1/public/inquiry`
- **Headers:** `Content-Type: application/json`
- **Payload Limits:** Maximum body size 64 KB; `name` <= 100 chars, `email` <= 254 chars, `subject` <= 200 chars, `message` <= 5000 chars.
- **Request Body:**
```json
{
  "name": "Acharya Dheerendra Tripathi",
  "email": "info@navasanganakah.com",
  "organization": "Navasanganakah Multiventures",
  "subject": "Platform Partnership",
  "message": "Inquiry regarding enterprise deployment."
}
```

- **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "e0b8d5a1-7c93-4a1e-8e4f-2d6f8a9b0c12",
    "createdAt": "2026-11-14T14:26:27.800Z"
  }
}
```

- **Error Responses:**
  - `400 Bad Request`: `{"success": false, "error": {"code": "NAME_REQUIRED", "message": "Your name is required."}}`
  - `400 Bad Request`: `{"success": false, "error": {"code": "EMAIL_INVALID", "message": "A valid email address is required."}}`
  - `413 Payload Too Large`: `{"success": false, "error": {"code": "BODY_TOO_LARGE", "message": "That message is too large. Please shorten it."}}`
  - `500 Internal Server Error`: `{"success": false, "error": {"code": "INQUIRY_FAILED", "message": "Could not save the enquiry. Please try again or email us directly."}}`

---

### 2. Send Sign-In OTP
Issues a 6-digit numeric OTP, stores its SHA-256 hash in `public_otp_codes`, and sends it to the user's email address.

- **Method:** `POST`
- **Route:** `/api/v1/public/auth/otp/send`
- **Rate Limit:** 60-second cooldown per email address.
- **Validity:** 10 minutes. Max 5 verification attempts.
- **Request Body:**
```json
{
  "email": "user@example.com"
}
```

- **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "expiresInSeconds": 600
  }
}
```

- **Error Responses:**
  - `400 Bad Request`: `{"success": false, "error": {"code": "EMAIL_INVALID", "message": "A valid email address is required."}}`
  - `429 Too Many Requests`: `{"success": false, "error": {"code": "RATE_LIMITED", "message": "A code was sent recently. Please wait a minute before asking again."}}`
  - `503 Service Unavailable`: `{"success": false, "error": {"code": "MAIL_UNAVAILABLE", "message": "Email delivery is not configured on this server yet. Please write to us through the contact form instead."}}`

---

### 3. Verify OTP & Issue Public Session
Verifies the 6-digit code against the stored SHA-256 hash. Claims one attempt atomically. Upon successful verification, records a 7-day session token in `public_sessions`.

- **Method:** `POST`
- **Route:** `/api/v1/public/auth/otp/verify`
- **Request Body:**
```json
{
  "email": "user@example.com",
  "otp": "123456"
}
```

- **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "token": "a1b2c3d4e5f6... (32-byte secure token)",
  "expiresAt": "2026-11-21T14:26:27.800Z",
  "user": {
    "email": "user@example.com"
  }
}
```

- **Error Responses:**
  - `400 Bad Request`: `{"success": false, "error": {"code": "OTP_INVALID_FORMAT", "message": "Enter the 6-digit code."}}`
  - `401 Unauthorized`: `{"success": false, "error": {"code": "INVALID_OTP", "message": "That code is wrong or has expired."}}`
  - `429 Too Many Requests`: `{"success": false, "error": {"code": "TOO_MANY_ATTEMPTS", "message": "Too many wrong attempts. Request a new code."}}`

---

## Database Architecture

- **`public_inquiries`**: Stores visitor submissions with indexed `created_at DESC` and `email`. Raw IP is hashed with SHA-256 for privacy.
- **`public_otp_codes`**: Stores `code_hash` (SHA-256), `attempts`, `expires_at`, and `consumed_at`. Atomic update prevents concurrency bypass.
- **`public_sessions`**: Stores `token_hash` (SHA-256) valid for 7 days.

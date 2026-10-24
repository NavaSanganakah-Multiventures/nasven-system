# In-House Authentication & Security Engine Documentation

**Module:** `/api/v1/auth`  
**Brand:** NASVEN  
**Protocol:** 100% In-House Authentication (No Supabase Auth, No Zoho Auth, No Firebase Auth)

---

## 1. Security Architecture
* **Password Hashing:** Bcrypt with 12 rounds work factor.
* **Tokens:**
  * Stateless JWT Access Token (`15m` expiry) signed with `JWT_ACCESS_SECRET`.
  * Stateful Refresh Token (`30d` expiry) stored as a `SHA-256` hash in `user_sessions`.
* **OTP Engine:** 6-digit random integers with `SHA-256` digest verification.

---

## 2. API Endpoints

### 2.1 User Registration (`POST /api/v1/auth/signup`)
Creates a new tenant user and provisions an initial organization workspace.

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "acharya@gurukul.org",
    "password": "SecurePassword#2026",
    "fullName": "Acharya Vidyadhar",
    "orgName": "Shri Gurukul Sansthan"
  }'
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "usr_99bf21ab45",
      "email": "acharya@gurukul.org",
      "fullName": "Acharya Vidyadhar",
      "orgId": "org_48ae92fc01",
      "role": "OWNER"
    },
    "tokens": {
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "refreshToken": "7c88b093f185ef30e52...",
      "expiresIn": "15m"
    }
  }
}
```

---

### 2.2 User Login (`POST /api/v1/auth/login`)
Authenticates email and password, returning short-lived JWT and refresh token.

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "acharya@gurukul.org",
    "password": "SecurePassword#2026"
  }'
```

---

### 2.3 Token Refresh (`POST /api/v1/auth/refresh`)
Generates a new 15-minute access token using an active refresh token.

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "7c88b093f185ef30e52..."
  }'
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": "15m"
  }
}
```

---

### 2.4 Profile Context (`GET /api/v1/auth/me`)
Retrieves the decoded security context for the current user.

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/auth/me \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

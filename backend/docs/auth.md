# In-House Authentication & Security API Documentation

**Base Gateway URL:** `https://api.nasven.com/api/v1/auth`  
**API Version:** `v1` | **Protocol:** 100% In-House Cryptography & Token Engine  
**Corporate Standards:** Bcrypt 12 Rounds, Stateless JWT (15m), SHA-256 OTPs, Multi-Device Revocation

---

## 1. Public Authentication Endpoints

### 1.1 Organization Owner Registration (`POST /api/v1/auth/signup`)
Creates a new tenant account, owner record, and provisions default organization workspace.
* **Headers:** `Content-Type: application/json`
* **Request Body:**
```json
{
  "email": "acharya@nasven.com",
  "password": "SecurePassword#2026",
  "fullName": "Acharya Pandit Dheerendra Tripathi",
  "orgName": "Nasven Gurukul Global"
}
```
* **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "user": { "id": "usr_uuid", "email": "acharya@nasven.com", "fullName": "Acharya Pandit Dheerendra Tripathi", "orgId": "org_uuid", "role": "OWNER" },
    "tokens": { "accessToken": "eyJhbGciOi...", "refreshToken": "e0117741...", "expiresIn": "15m" }
  }
}
```

### 1.1b Global Student Self-Registration (`POST /api/v1/auth/student/register`)
Allows students to register independently without needing to create or select an organization. Automatically sets `role: STUDENT`, assigns to the default academy org, and provisions student profile & gamification records.
* **Headers:** `Content-Type: application/json`
* **Request Body:**
```json
{
  "email": "student@example.com",
  "password": "StudentPassword#2026",
  "fullName": "Aarav Sharma",
  "phone": "+919876543210"
}
```
* **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "usr_uuid",
      "email": "student@example.com",
      "fullName": "Aarav Sharma",
      "orgId": "00000000-0000-0000-0000-000000000001",
      "role": "STUDENT"
    },
    "tokens": {
      "accessToken": "eyJhbGciOi...",
      "refreshToken": "7c8e...",
      "expiresIn": "15m"
    }
  }
}
```

### 1.2 User Login (`POST /api/v1/auth/login`)
Authenticates email and password. Automatically triggers a 2FA challenge if enabled on the account.
* **Headers:** `Content-Type: application/json`
* **Request Body:**
```json
{ "email": "acharya@nasven.com", "password": "SecurePassword#2026" }
```
* **Success Response A - Standard Login (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "user": { "id": "usr_uuid", "email": "acharya@nasven.com", "fullName": "Acharya Pandit Dheerendra Tripathi", "orgId": "org_uuid", "role": "OWNER" },
    "tokens": { "accessToken": "eyJhbGciOi...", "refreshToken": "7de6a180...", "expiresIn": "15m" }
  }
}
```
* **Success Response B - 2FA Challenge Interception (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "requiresTwoFactor": true,
    "twoFactorToken": "eyJhbGciOi...",
    "method": "EMAIL_OTP",
    "expiresIn": "5m"
  }
}
```

### 1.3 Verify Two-Factor Code (`POST /api/v1/auth/2fa/verify`)
Verifies 6-digit OTP received via email and exchanges `twoFactorToken` for full access session.
* **Headers:** `Content-Type: application/json`
* **Request Body:**
```json
{ "twoFactorToken": "eyJhbGciOi...", "code": "543377" }
```
* **Success Response (HTTP 200 OK):** Returns full `user` object and `tokens` (same as 1.2 A).

### 1.4 Forgot Password (`POST /api/v1/auth/forgot-password`)
Dispatches a 15-minute verification OTP to user's registered email.
* **Headers:** `Content-Type: application/json`
* **Request Body:** `{ "email": "acharya@nasven.com" }`
* **Success Response (HTTP 200 OK):**
```json
{ "success": true, "data": { "success": true, "message": "If an account exists with this email, a verification code has been dispatched." } }
```

### 1.5 Reset Password (`POST /api/v1/auth/reset-password`)
Validates OTP, hashes new password with 12-round Bcrypt, and revokes all active sessions across devices.
* **Headers:** `Content-Type: application/json`
* **Request Body:**
```json
{ "email": "acharya@nasven.com", "otp": "979213", "newPassword": "NewPassword#2026" }
```
* **Success Response (HTTP 200 OK):**
```json
{ "success": true, "data": { "success": true, "message": "Password reset successfully. All previous sessions revoked. Please login with your new password." } }
```

### 1.6 Refresh Access Token (`POST /api/v1/auth/refresh`)
Generates a new 15-minute access token using an active stateful refresh token.
* **Headers:** `Content-Type: application/json`
* **Request Body:** `{ "refreshToken": "7de6a180..." }`
* **Success Response (HTTP 200 OK):**
```json
{ "success": true, "data": { "accessToken": "eyJhbGciOi...", "expiresIn": "15m" } }
```

---

## 2. Protected User & Security Endpoints

*All protected endpoints require:* `Authorization: Bearer <accessToken>`

### 2.1 User Profile Context (`GET /api/v1/auth/me`)
Returns security and tenancy context for the authenticated user.
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": { "userId": "usr_uuid", "email": "acharya@nasven.com", "orgId": "org_uuid", "role": "OWNER", "permissions": ["*"] }
}
```

### 2.2 Enable Two-Factor (`POST /api/v1/auth/2fa/enable`)
Activates 2FA protection for the authenticated user.
* **Request Body (Optional):** `{ "method": "EMAIL_OTP" }`
* **Success Response (HTTP 200 OK):**
```json
{ "success": true, "data": { "success": true, "message": "Two-Factor Authentication (EMAIL_OTP) enabled successfully." } }
```

### 2.3 Disable Two-Factor (`POST /api/v1/auth/2fa/disable`)
Deactivates 2FA. Requires current password verification to prevent unauthorized downgrade.
* **Request Body:** `{ "currentPassword": "NewPassword#2026" }`
* **Success Response (HTTP 200 OK):**
```json
{ "success": true, "data": { "success": true, "message": "Two-Factor Authentication disabled." } }
```

### 2.4 User Logout (`POST /api/v1/auth/logout`)
Permanently revokes all active database sessions in `user_sessions` for the caller.
* **Success Response (HTTP 200 OK):**
```json
{ "success": true, "message": "Logged out successfully" }
```

---

## 3. Organization Member Management (RBAC: OWNER / ADMIN)

*Headers:* `Authorization: Bearer <accessToken>`, `Content-Type: application/json`

### 3.1 List Members (`GET /api/v1/auth/users`)
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": { "total": 1, "members": [{ "id": "mem_uuid", "email": "staff@nasven.com", "full_name": "Staff Member", "role": "STAFF" }] }
}
```

### 3.2 Add Member (`POST /api/v1/auth/users`)
* **Request Body:** `{ "email": "staff@nasven.com", "fullName": "Staff Member", "role": "STAFF", "password": "SecurePass123" }`
* **`role` (required):** One of `OWNER`, `ADMIN`, `MANAGER`, `STAFF`, `STUDENT`, `MEMBER`.
* **`password` (optional):** Minimum 8 characters. When provided, it becomes the member's login password (new user) or resets an existing member's password. Omitting it creates a login-less placeholder account.
* **Success Response (HTTP 201 Created):** `{ "success": true, "data": { "userId": "usr_uuid", "email": "staff@nasven.com", "role": "STAFF" } }`
* **Errors:** `INVALID_ROLE` (400), `WEAK_PASSWORD` (400)

### 3.3 Remove Member (`DELETE /api/v1/auth/users/:id`)
* **Success Response (HTTP 200 OK):** `{ "success": true, "message": "Member removed successfully" }`

---

## 3b. Multi-Org SaaS (Self-Service Organizations)

Ek user account multiple organizations ka member ho sakta hai. Har login par `memberships` list aur `activeOrgId` milta hai; active org sirf verified `switch-org` se badalta hai. **`x-org-id` header ab ignored hai** (security) — org context sirf JWT se aata hai.

### 3b.1 Self-Service Organization Registration (`POST /api/v1/auth/register-org`)
**Legacy (deprecated):** account+org ek saath banata hai. Naye flow me ise use NAHI karein — enterprise identity model ke mutabik pehle account banta hai, phir org.

### 3b.1b Create Organization for Existing Account (`POST /api/v1/auth/create-org`)
**Enterprise Identity Model — "pehle account, phir organization".** Logged-in user apne EXISTING account se nayi organization banata hai aur us org ka OWNER ban jata hai. Koi naya user create nahi hota — ek account kai orgs ka malik ho sakta hai.

* **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
* **Request Body:**
```json
{
  "name": "Aadarsh Gurukul",
  "orgType": "SCHOOL",
  "contactEmail": "office@gurukul.com",
  "contactPhone": "+919811122244"
}
```
* **Success (201):**
```json
{
  "success": true,
  "data": {
    "user": { "id": "usr_uuid", "email": "principal@gurukul.com", "orgId": "org_uuid", "role": "OWNER" },
    "organization": {
      "orgId": "org_uuid",
      "name": "Aadarsh Gurukul",
      "slug": "aadarsh-gurukul-xxxx",
      "orgType": "SCHOOL",
      "verificationStatus": "PENDING",
      "message": "Organization created. Verification is pending — public marketplace listing unlocks after superadmin verification."
    },
    "tokens": { "accessToken": "...", "expiresIn": "15m" }
  }
}
```
* Active org automatically nayi org par switch ho jati hai (`last_active_org_id`).
* **Errors:** `INVALID_INPUT` (400 — name required), `ORG_CREATE_FAILED` (400 — duplicate slug).

**Flow (frontend):**
1. Logged-in user → seedha `/auth/create-org`
2. Naya user → pehle student account (`/auth/student/register`), phir `/auth/create-org`

### 3b.2 My Organizations (`GET /api/v1/auth/my-orgs`)
* **Success (200):** `{ "data": { "memberships": [{ "orgId", "orgName", "orgType", "role", "verificationStatus", "isActiveOrg", "joinedAt" }], "activeOrgId" } }`

### 3b.3 Switch Active Organization (`POST /api/v1/auth/switch-org`)
* **Request Body:** `{ "orgId": "uuid" }`
* Membership verify karke naya access token deta hai (15m) jisme naya active orgId hai. Superadmin kisi bhi org me switch kar sakta hai; normal users sirf apni active membership wale org me.
* **Errors:** `SWITCH_ORG_FAILED` (403 — "You are not an active member of this organization")

### 3b.4 Login Response (extended)
`POST /auth/login` ab `user`, `memberships`, `activeOrgId` aur `tokens` return karta hai — frontend isi se org switcher banata hai. Purane fields (`user.orgId`, `user.role`) backward-compatible rahenge.

---

## 4. Standard Error Codes
| Status Code | Error Code | Description |
|:---|:---|:---|
| `400 Bad Request` | `INVALID_INPUT` | Missing or invalid required fields |
| `401 Unauthorized` | `AUTH_FAILED` | Invalid credentials or expired access token |
| `401 Unauthorized` | `2FA_FAILED` | Invalid or expired two-factor verification code |
| `403 Forbidden` | `FORBIDDEN` | Insufficient role permissions or tenant mismatch |
| `404 Not Found` | `NOT_FOUND` | User or member record not found |

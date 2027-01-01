# In-House Authentication & Security API Documentation

**Base Gateway URL:** `https://api.nasven.com/api/v1/auth`  
**Admin Console Gateway:** `https://api.nasven.com/api/v1/admin/auth`  
**API Version:** `v1` | **Protocol:** 100% In-House Cryptography & Token Engine  
**Corporate Standards:** Bcrypt 12 Rounds, Stateless JWT (2h Sliding Window with Inactivity Expiry), SHA-256 OTPs, Multi-Device Revocation  
**Constitutional Rule 02.5:** Universal Identity & Single User Table Law — All accounts reside strictly in `users`.

---

## 1. Public Authentication Endpoints

### 1.0 Universal User Registration (`POST /api/v1/auth/register`)
The master universal entry point for the retained Vedic and Core NASVEN applications (`astrology.nasven.com`, `www.yagyaashram.com`, `www.nasven.com`, `admin.nasven.com`, `account.nasven.com`).
Creates an account in `users`, guarantees default master organization (`00000000-0000-0000-0000-000000000001`) existence with zero-foreign-key failure guarantee, and a baseline active Astrology API key in `astrology_api_keys`. **Registration no longer proves the email address and no longer signs anyone in:** the account starts with `is_verified = FALSE`, a 6-digit code is emailed, and no session, token, cookie or API key is returned until `/auth/verify-email` succeeds. **Phase D1:** registration no longer writes `lms_student_profiles` or `lms_gamification_profiles`; retired SaaS tables are never touched by Core Auth.

**Status (`Rule 06 §4.5`):** IMPLEMENTED — Registration reads/writes only `users`, `organizations`, `workspaces`, `organization_members`, `user_otps`, and the Vedic `astrology_api_keys` extension. Database engine: Neon PostgreSQL via Hyperdrive (`pg` adapter); Cloudflare D1 is not used.

**Identity uniqueness (v1, IMPLEMENTED after migration 0110).** Registration,
student registration and signup share one users table. Duplicate email returns
409 `EMAIL_EXISTS`; a conflicting phone returns 409 `PHONE_EXISTS` instead of a
database error. The error envelope is `{"success":false,"error":{"code":"PHONE_EXISTS","message":"This phone number is already registered"}}`.
Consumers should handle any 409 without assuming which field wins a race.
Profile identity is not proof of ownership. Sign in with the original email;
registration never links accounts or changes an existing password.

PostgreSQL compares trimmed lowercase email, ignoring dots and +tags only for
personal gmail.com and googlemail.com inboxes. Phone punctuation is ignored,
without guessing country codes. Optional phone is not a verified factor.
Owner registration and tenant creation use the same indexes. New organization,
workspace, user and membership writes commit together before OTP delivery.
The mock database does not emulate these constraints.

Before rollout, check for collisions under these rules on a protected copy.
Migration 0110 stops on conflicts. Reconcile ownership manually, never merge
automatically. Schedule index creation during low traffic (writes can block).
Rehearse on a production-sized copy first. Budget a maintenance window for both indexes. Abort on a 3-second lock wait or 60-second statement timeout and retry after rollback.
Retain the additive indexes on code rollback. Test on a disposable local DB
with NODE_ENV=test and USE_REAL_DB=true via backend/tests/test-registration-identity.ts.

* **Headers:** `Content-Type: application/json`
* **Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword#2026",
  "fullName": "Aarav Sharma",
  "phone": "+919876543210"
}
```
* **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "usr_uuid",
      "email": "user@example.com",
      "fullName": "Aarav Sharma",
      "orgId": "00000000-0000-0000-0000-000000000001",
      "role": "STUDENT"
    },
    "requiresEmailVerification": true,
    "expiresIn": "15m",
    "devOtp": "123456"
  }
}
```
`devOtp` is returned only outside production (`NODE_ENV !== 'production'`) so local and CI runs can automate the step; production responses omit it.

### 1.1 Organization Owner Registration (`POST /api/v1/auth/signup`)
Alias / forwarder to `/api/v1/auth/register` with organization name support.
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
  "message": "User registered successfully",
  "data": {
    "user": { "id": "usr_uuid", "email": "acharya@nasven.com", "fullName": "Acharya Pandit Dheerendra Tripathi", "orgId": "org_uuid", "role": "OWNER" },
    "requiresEmailVerification": true,
    "expiresIn": "15m"
  }
}
```

### 1.1b Global Student Self-Registration (`POST /api/v1/auth/student/register`)
Backwards-compatible forwarder to `/api/v1/auth/register`.

### 1.1c Email Verification (`POST /api/v1/auth/verify-email`)
Confirms ownership of the registered address and flips `users.is_verified` to `TRUE`. The code is stored in `user_otps` (purpose `EMAIL_VERIFY`, 15-minute TTL) and shares the atomic attempt counter with password reset. Five wrong codes burn the row; a new code must be requested.

* **Request Body:**
```json
{ "email": "user@example.com", "otp": "123456" }
```
* **Success Response (HTTP 200):** `{ "success": true, "data": { "verified": true } }`
* **Failures:** `400 INVALID_OTP` (wrong/expired/burned), `429 TOO_MANY_ATTEMPTS` (attempt cap reached), `409 ALREADY_VERIFIED` (already done).

### 1.1d Resend Verification Code (`POST /api/v1/auth/verify-email/resend`)
Issues a new code after a 60-second cooldown. For unknown or already-verified addresses it answers `200 { "sent": false }`, so the endpoint cannot be used to enumerate accounts.

* **Request Body:** `{ "email": "user@example.com" }`
* **Success Response (HTTP 200):** `{ "success": true, "data": { "sent": true, "expiresIn": "15m", "devOtp": "123456" } }` (`devOtp` non-production only)
* **Failure:** `429 RESEND_COOLDOWN` while the cooldown is active.

### 1.2 User Login (`POST /api/v1/auth/login`)
Authenticates email and password against `users`. Issues JWT tokens and cross-subdomain SSO cookie `nasven_access_token` (`Domain=.nasven.com; SameSite=Lax; Secure`). An account whose email is not verified is refused **before** any 2FA challenge or session is created: `403 EMAIL_NOT_VERIFIED`.
* **Headers:** `Content-Type: application/json`
* **Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword#2026"
}
```
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "usr_uuid",
      "email": "user@example.com",
      "fullName": "Aarav Sharma"
    },
    "tokens": {
      "accessToken": "eyJhbGciOi...",
      "refreshToken": "e0117741...",
      "expiresIn": "15m"
    },
    "activeOrg": {
      "id": "org_uuid",
      "name": "Nasven Academy",
      "role": "STUDENT"
    }
  }
}
```

### 1.2b Two-Factor Challenge & Verification (`POST /api/v1/auth/2fa/verify`)
When `is_two_factor_enabled` is true, `/api/v1/auth/login` dispatches an OTP email and responds with `requiresTwoFactor: true` and a temporary `twoFactorToken` (5-minute validity).

**Supported method:** `EMAIL_OTP` is the only currently implemented second factor. Enabling `TOTP` is rejected until authenticator-secret enrollment, provisioning and TOTP verification exist end-to-end. A user row that still carries an old method value (e.g. `TOTP`) is served as `EMAIL_OTP`, because that is the factor the server actually performs.
* **Headers:** `Content-Type: application/json`
* **Request Body:**
```json
{
  "twoFactorToken": "eyJhbGciOi...",
  "code": "123456"
}
```
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "usr_uuid",
      "email": "dheetantra@nasven.com",
      "fullName": "Acharya Pandit Dheerendra Tripathi",
      "isSuperAdmin": true
    },
    "tokens": {
      "accessToken": "eyJhbGciOi...",
      "refreshToken": "e0117741...",
      "expiresIn": "15m"
    }
  }
}
```

### 1.2c Two-Factor Resend OTP (`POST /api/v1/auth/2fa/resend`)
Dispatches a fresh 6-digit OTP to the user's email with a 45-second rate-limit cooldown to prevent SMTP spamming.
* **Headers:** `Content-Type: application/json`
* **Request Body:**
```json
{
  "twoFactorToken": "eyJhbGciOi..."
}
```
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "New verification OTP dispatched successfully.",
  "expiresIn": "5m"
}
```

### 1.3 Refresh Access Token (`POST /api/v1/auth/refresh`)
Transparently refreshes the short-lived access token using sliding-window inactivity semantics. Supports either JSON body or the automatic cross-subdomain cookie `nasven_refresh_token`.

> **Cookie policy:** `nasven_access_token` and `nasven_refresh_token` are deliberately **not** `HttpOnly`. Every app on `*.nasven.com` reads them from `document.cookie` and mirrors the session locally, which is what makes one login work across all subdomains. Adding `HttpOnly` breaks that sync; it can only be reintroduced together with a server-side SSO flow.

* **Session policy (configurable):** `SESSION_IDLE_DAYS` (default **30**) of inactivity revokes the session (`SESSION_INACTIVE_EXPIRED`); `JWT_REFRESH_EXPIRES_IN` (default **90d**) is the sliding refresh lifetime extended on every activity; `SESSION_ABSOLUTE_DAYS` (default **180**) is the hard ceiling that forces a fresh login regardless of activity (`SESSION_ABSOLUTE_EXPIRED`). Expired rows are purged from PostgreSQL `user_sessions`, and the cleanup routine only deletes rows whose `expires_at` has actually passed.
* **Session binding:** every access token must carry the `sessionId` of the `user_sessions` row it was issued under (login, refresh, 2FA, OAuth exchange, org switch/create). The shared session guard rejects session-less tokens with `401 SESSION_REQUIRED` — a token that cannot be revoked or slid must never be a valid credential.
* **Headers:** `Content-Type: application/json`
* **Request Body (Optional if Cookie present):**
```json
{
  "refreshToken": "e0117741..."
}
```
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOi...",
    "refreshToken": "e0117741...",
    "expiresIn": "15m"
  }
}
```
* **Cookies Set:** `nasven_access_token` and `nasven_refresh_token` on `Domain=.nasven.com`.

### 1.4 Password Reset OTP Attempt Cap (`POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`)
The reset code is a 6-digit OTP with a 15-minute lifetime. Each submitted code consumes one attempt; after **5** wrong guesses the code is burned and every further reset attempt fails with `HTTP 429 Too Many Attempts` (`TOO_MANY_ATTEMPTS`) until a new code is requested. The counter lives on `user_otps.attempts`, so it is shared by every API instance and cannot be reset by a restart or by hitting a different node.

Email verification uses the same `user_otps.attempts` counter (purpose `EMAIL_VERIFY`) and the same 5-guess burn rule. Resends are additionally separated by a 60-second cooldown (`RESEND_COOLDOWN`).

Login, 2FA and password-reset throttling use the durable `login_attempts` table (5 failures / 15-minute window, 15-minute lockout) instead of process memory.

### 1.5 OAuth 2.0 Authorization Code (`/api/v1/oauth/*`)
NASVEN is its own identity provider. Browser and server clients obtain an authorization code from `GET /api/v1/oauth/authorize` (using the `.nasven.com` SSO session) and exchange it at `POST /api/v1/oauth/token` for a normal session-backed access token. Codes are single-use, expire in five minutes, are bound to one client and one exact redirect URI, and are stored only as SHA-256 digests. Public clients must use PKCE (S256). Client registration is superadmin-only at `/api/v1/admin/auth/oauth/clients`. Full contract: [oauth.md](./oauth.md).

---

## Registration v2 migration (IMPLEMENTED in source, activation pending)

Deploy Core API before deploying the Account form. Configure a Cloudflare
Managed Turnstile widget for the account host. Set TURNSTILE_SITE_KEY (public),
TURNSTILE_SECRET_KEY (server secret only) and TURNSTILE_HOSTNAMES (comma-separated
exact hostnames without schemes or ports) on the API runtime. Do not log tokens.
Use different credentials for previews. Verify with a real staging signup.

1. Public GET /api/v2/auth/registration-config returns 200
   `{"success":true,"data":{"siteKey":"public-widget-key"}}`. Render the official
   explicit widget with action register and appearance interaction-only.
2. POST /api/v2/auth/register, /api/v2/auth/student/register,
   /api/v2/auth/signup or /api/v2/auth/register-org with Content-Type
   application/json. Send the corresponding v1 fields plus turnstileToken,
   e.g. `{"email":"person@example.org","fullName":"Example Person","password":"<password>","turnstileToken":"<one-time token>"}`.
   No prior authentication required. Generate a fresh token for each attempt.
3. After Siteverify confirms success, hostname and action, the matching v1
   handler runs. Its 201 response and OTP verification steps are unchanged.
   Missing, expired, reused or rejected challenges return 403
   `{"success":false,"error":{"code":"HUMAN_CHECK_FAILED","message":"Please repeat the verification"}}`.
   Missing configuration and upstream transport failures return 503 CHECK_UNAVAILABLE.
   Never retry via v1 after a failed challenge.

## 1A. Admin Console Authentication (`/api/v1/admin/auth/*`)

The admin console is **not** allowed to use the public gateway. Every route below runs the same password/OTP engine with `requireSuperAdmin = true`, so a normal NASVEN account is refused with `403 ADMIN_ACCESS_DENIED` **before** a session or a 2FA challenge is created. A demoted superadmin cannot refresh into a new token either. These routes set **no SSO cookies**, keeping the console isolated from the public portals.

| Method | Route | Behaviour |
|---|---|---|
| `POST` | `/api/v1/admin/auth/login` | password check → `is_superadmin` check → 2FA challenge or tokens |
| `POST` | `/api/v1/admin/auth/2fa/verify` | challenge accepted only for a superadmin |
| `POST` | `/api/v1/admin/auth/2fa/resend` | refuses a challenge whose user is no longer superadmin |
| `POST` | `/api/v1/admin/auth/refresh` | only superadmin sessions get a new access token |
| `POST` | `/api/v1/admin/auth/logout` | revokes the admin session (Bearer or refresh token) |
| `GET` | `/api/v1/admin/auth/oauth/clients` | lists OAuth clients (superadmin only) |
| `POST` | `/api/v1/admin/auth/oauth/clients` | creates a client; secret returned once (superadmin only) |
| `DELETE` | `/api/v1/admin/auth/oauth/clients/:clientId` | deactivates a client (superadmin only) |

A wrong password still returns the generic `401 AUTH_FAILED`; `403 ADMIN_ACCESS_DENIED` is returned only after a correct password, so the endpoint does not reveal who is an admin to someone without the password.

> **One gateway for public apps:** astrology, account, yagya-ashram and the marketing site all authenticate through the single `/api/v1/auth/*` gateway (the marketing site hands off to `account.nasven.com/login`). The public `/api/v1/public/auth/otp/*` routes only verify an email address and create a `public_sessions` record; they do **not** create a NASVEN user session and must never be presented as SSO.

---

## 2. Protected Profile & Session Verification

### 2.1 Verify Current Session (`GET /api/v1/auth/me`)
Returns the currently authenticated user session. Works with either `Authorization: Bearer <token>` or browser cookie `nasven_access_token`.
* **Headers:** `Authorization: Bearer <access_token>`
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "userId": "usr_uuid",
    "email": "user@example.com",
    "orgId": "org_uuid",
    "role": "STUDENT",
    "permissions": ["lms:read", "lms:student"]
  }
}
```

### 2.2 Logout (`POST /api/v1/auth/logout`)
Revokes session and clears cross-subdomain SSO cookie.
* **Headers:** `Authorization: Bearer <access_token>`
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

---

## 3. Organization-Scoped Roles, Business Auto-Provisioning & Institutional Limits

### 3.1 1-Click Personal Business Org Provisioning (`POST /api/v1/auth/ensure-business-org`)
Enables any authenticated user (including students) to activate or provision their own business organization for Books, CRM & Invoicing without separate accounts.
* **Headers:** `Authorization: Bearer <access_token>`, `Content-Type: application/json`
* **Request Body (Optional):**
```json
{
  "orgName": "Tripathi Enterprises"
}
```
* **Success Response (`201 Created` if newly provisioned, `200 OK` if switched to existing):**
```json
{
  "success": true,
  "message": "Personal business organization created successfully",
  "data": {
    "isNew": true,
    "orgId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "orgName": "Tripathi Enterprises",
    "role": "OWNER",
    "accessToken": "eyJhbGciOi...",
    "expiresIn": "15m"
  }
}
```

### 3.2 Check Institutional Enrollment Eligibility (`GET /api/v1/auth/institutional-rules/eligibility`)
Verifies if a student can legally be enrolled in a target school/gurukul without violating statutory single-school enrollment rules (Transfer Certificate requirement).
* **Headers:** `Authorization: Bearer <access_token>`
* **Query Parameters:** `orgId=<target_org_id>&userId=<target_user_id>`
* **Success Response (Eligible - `200 OK`):**
```json
{
  "success": true,
  "data": {
    "allowed": true,
    "currentEnrollmentsCount": 0,
    "enforcedLimit": 1
  }
}
```
* **Rejection Response (Limit Exceeded - `200 OK`):**
```json
{
  "success": true,
  "data": {
    "allowed": false,
    "reason": "छात्र पहले से 'आदित्य गुरुकुल' में नियमित रूप से अध्ययनरत है। नए विद्यालय में नियमित प्रवेश हेतु पूर्व विद्यालय से स्थानांतरण प्रमाण पत्र (TC) अथवा विमुक्ति आवश्यक है।",
    "existingSchoolName": "आदित्य गुरुकुल",
    "existingOrgId": "00000000-0000-0000-0000-000000000001",
    "enforcedLimit": 1,
    "currentEnrollmentsCount": 1
  }
}
```

### 3.3 Institutional Rules Configuration (`GET / PUT /api/v1/auth/institutional-rules`)
* **GET /institutional-rules:** Retrieves policy settings for the active educational organization.
* **PUT /institutional-rules:** Updates settings (requires `OWNER` or `ADMIN`).
* **Payload:**
```json
{
  "enforce_single_school_enrollment": true,
  "max_concurrent_institute_enrollments": 1,
  "allow_concurrent_coaching": true
}
```

---

### 3.4 Organization Multi-Module Enablement (`GET / PUT /api/v1/auth/org-modules`)
Sovereign Cross-Module Mesh (Rule 09): Allows organizations to dynamically enable/disable suite modules (`lms`, `books`, `crm`, `astrology`, `desk`, `yagya`) under a single sovereign `org_id`.
* **GET /org-modules:** Retrieves active modules for the organization.
* **PUT /org-modules:** Updates enabled modules (requires `OWNER` or `ADMIN`).
* **Request Body:**
```json
{
  "enabledModules": ["lms", "books", "crm", "astrology", "desk"]
}
```
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Organization modules updated successfully",
  "data": {
    "orgId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "orgName": "Aditya Gurukul & Vedic Sansthan",
    "orgType": "GURUKUL",
    "enabledModules": ["lms", "books", "crm", "astrology", "desk"]
  }
}
```

### 3.5 List Active User Sessions (`GET /api/v1/auth/sessions`)
Retrieves all non-expired active sessions across devices for the authenticated user, identifying IP address, user agent, device identity and timestamps. Clients should send `X-Device-Id` (opaque, 8–128 chars, one per install/browser), `X-Client-Platform` (`web`/`android`/`ios`/`desktop`/`api`) and optionally `X-Device-Name` on every request; signing in again from the same `X-Device-Id` replaces that device's previous session instead of creating a duplicate.
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 2,
    "sessions": [
      {
        "id": "session_uuid",
        "userId": "usr_uuid",
        "ipAddress": "103.21.244.1",
        "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)...",
        "deviceSummary": "Office Chrome",
        "deviceId": "web-9f2c1e7a",
        "deviceName": "Office Chrome",
        "platform": "web",
        "isCurrent": true,
        "createdAt": "2026-11-07T14:40:00.000Z",
        "lastActiveAt": "2026-11-09T13:20:00.000Z",
        "expiresAt": "2026-11-09T15:20:00.000Z"
      }
    ]
  }
}
```

### 3.6 Revoke Specific Session (`DELETE /api/v1/auth/sessions/:id`)
Terminates a specific session ID belonging to the user.
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Session revoked successfully"
}
```

### 3.7 Revoke All Other Sessions (`POST /api/v1/auth/sessions/revoke-others`)
Terminates all sessions for the user across all devices except the current active session.
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "1 other session(s) revoked successfully. Current session remains active.",
  "data": {
    "revokedCount": 1
  }
}
```

### 3.8 Log Out Everywhere (`POST /api/v1/auth/sessions/revoke-all`)
Revokes **every** session for the user, including the one used to call this endpoint. The client must clear its local tokens after a 200 response.
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "All 3 session(s) revoked. Please sign in again.",
  "data": {
    "revokedCount": 3
  }
}
```

### 3.9 Security Audit Trail (`GET /api/v1/auth/security/audit-logs`)
Retrieves the immutable security audit log for the current user or platform superadmin.
* **Headers:** `Authorization: Bearer <accessToken>`
* **Query Parameters:**
  * `limit` (optional): Maximum records to retrieve (default: `50`, max: `100`).
  * `offset` (optional): Pagination offset (default: `0`).
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "count": 2,
    "logs": [
      {
        "id": "e305e9ce-b86a-45c1-9034-75ceb3ee73df",
        "email": "dheetantra@nasven.com",
        "eventType": "LOGIN_SUCCESS",
        "severity": "INFO",
        "ipAddress": "2401:4900:1c68:8c14:...",
        "deviceSummary": "Google Chrome • Windows 10/11",
        "metadata": {},
        "createdAt": "2026-11-07T15:45:00.000Z"
      },
      {
        "id": "f516a2ef-99bb-41a2-8b43-88ecb2cc92ab",
        "email": "dheetantra@nasven.com",
        "eventType": "2FA_VERIFIED",
        "severity": "INFO",
        "ipAddress": "2401:4900:1c68:8c14:...",
        "deviceSummary": "Google Chrome • Windows 10/11",
        "metadata": {},
        "createdAt": "2026-11-07T15:45:10.000Z"
      }
    ]
  }
}
```

### 3.10 Re-authenticate Session (`POST /api/v1/auth/security/reauthenticate`)
Mark this session as freshly verified so it can perform sensitive actions for 15 minutes. The default session is **not** fresh — ordinary activity never sets this, only an explicit password (or live 2FA OTP) proof does. Returns `401 INVALID_CREDENTIALS` for a wrong proof and `503 REAUTH_NOT_SUPPORTED` before migration 0088.
* **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
* **Request Body (either):**
```json
{ "password": "CurrentPassword#2026" }
```
```json
{ "otp": "123456" }
```

### 3.11 Change Password with Session Revocation (`POST /api/v1/auth/security/change-password`)
Requires a freshly re-authenticated session (see 3.10); without it the API answers `401 REAUTH_REQUIRED`. Safely updates the user's password, invalidates all other active sessions across devices (the current device stays signed in), records an immutable audit log, and dispatches a security notification email.
* **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
* **Request Body:**
```json
{
  "currentPassword": "OldPassword#2026",
  "newPassword": "NewStrongPassword#2026"
}
```
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "पासवर्ड सफलतापूर्वक बदल दिया गया है। सुरक्षा कारणों से अन्य सभी सत्र समाप्त कर दिए गए हैं।"
}
```

### 3.12 Toggle 2FA Authentication (`POST /api/v1/auth/security/toggle-2fa`)
Enables or disables Two-Factor Authentication with mandatory password verification.
* **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
* **Request Body:**
```json
{
  "enable": true,
  "currentPassword": "CurrentPassword#2026"
}
```
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "success": true,
    "isTwoFactorEnabled": true,
    "message": "टू-फैक्टर प्रमाणीकरण (2FA) सफलतापूर्वक सक्रिय किया गया।"
  }
}
```

### 3.11 IP Perimeter Status (`GET /api/v1/auth/security/ip-perimeter`)
Retrieves the real-time IP perimeter status, currently detected caller IP, active allowlist rules, and emergency rescue key readiness for the Superadmin console.
* **Headers:** `Authorization: Bearer <superAdminToken>`
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "clientIp": "103.21.54.10",
    "isEnforced": true,
    "allowedIps": ["103.21.54.0/24", "198.51.100.10"],
    "isCurrentIpAllowed": true,
    "rescueKeyConfigured": true,
    "mode": "RESTRICTED"
  }
}
```

### 3.12 Test IP Against Perimeter Policy (`POST /api/v1/auth/security/test-ip`)
Live test candidate IP or subnet against the configured network perimeter allowlist without modifying server configurations.
* **Headers:** `Authorization: Bearer <superAdminToken>`, `Content-Type: application/json`
* **Request Body:**
```json
{
  "ip": "103.21.54.42"
}
```
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "testIp": "103.21.54.42",
    "isAllowed": true,
    "isEnforced": true,
    "matchedRule": "MATCHED_ALLOWLIST"
  }
}
```

---

## 4. Superadmin Access Hardening & IP Allowlist Protection

### 4.1 Overview & Architecture (Rule 02.9)
Access to the Superadmin Master Console (`admin.nasven.com`) and all platform-level administrative API endpoints (`/api/v1/system/*`, `/api/v1/hosting/*`, `/api/v1/subscriptions/admin/*`) is strictly constrained to authorized administrative networks via dual-layer enforcement:
1. **Next.js Perimeter Guard (`frontend/apps/admin/middleware.ts`):** Rejects unauthorized browser connections before rendering the admin console.
2. **Core API RBAC Guard (`backend/services/core-api/src/middlewares/rbac.middleware.ts`):** Validates client IP on every administrative API request.

### 4.2 Configuration Parameters
* `ADMIN_ALLOWED_IPS`: Comma-separated list of permitted IPv4/IPv6 addresses, CIDR subnets (e.g. `103.21.0.0/16`), or prefix wildcards (`103.21.*`). When empty or containing `*`, all IPs are allowed (development mode). Loopback addresses (`127.0.0.1`, `::1`) are permanently allowed for internal automation.
* `ADMIN_EMERGENCY_KEY`: High-entropy cryptographic secret. When provided via request header or query parameter, safely bypasses IP restrictions if an administrator's IP changes unexpectedly.

### 4.3 Headers & Detection
* **IP Detection Precedence:**
  1. `cf-connecting-ip` (Cloudflare Edge IP)
  2. `x-real-ip` (Caddy reverse proxy IP)
  3. `x-forwarded-for` (First proxy hop)
  4. Loopback (`127.0.0.1`)
* **Emergency Bypass Header:** `x-admin-rescue-key: <ADMIN_EMERGENCY_KEY>`
* **Emergency Bypass Query Parameter:** `?admin_rescue_key=<ADMIN_EMERGENCY_KEY>`

### 4.4 Error Responses
* **IP Restricted (HTTP 403 Forbidden):**
```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN_IP_RESTRICTED",
    "message": "Access denied: Client IP 203.0.113.199 is not authorized for administrative operations.",
    "clientIp": "203.0.113.199"
  }
}
```

* **Superadmin Privilege Required (HTTP 403 Forbidden):**
```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN_SUPERADMIN_ONLY",
    "message": "Access denied: Master System Superadmin privileges required."
  }
}
```

---

## 5. Security Audit Trail & Threat Monitoring Architecture

### 5.1 Architecture & Event Types
All authentication events are logged to the PostgreSQL table `security_audit_logs`:
* `LOGIN_SUCCESS`: Issued on successful credential validation or 2FA challenge completion.
* `LOGIN_FAILED`: Recorded when a bad password is submitted.
* `2FA_CHALLENGE`: Dispatched when an OTP code is generated and sent via SMTP.
* `2FA_VERIFIED`: Issued when an OTP is correctly verified within the 5-minute validity window.
* `2FA_FAILED`: Recorded when an invalid OTP is entered.
* `RATE_LIMIT_LOCKOUT`: Triggered when an account exceeds 5 failed attempts in 15 minutes.
* `SESSION_REVOKED`: Recorded when a user revokes an active session.
* `SESSION_REVOKED_OTHERS`: Recorded when all other sessions are terminated.
* `SESSION_REVOKED_ALL`: Recorded when the user logs out of every device.
* `SESSION_REAUTHENTICATED`: Recorded when a session proves fresh possession for sensitive actions.
* `PASSWORD_CHANGED`: Recorded upon successful password update.
* `PASSWORD_RESET_ALL_DEVICES`: Recorded when a reset revokes every session (with the revoked count).
* `2FA_ENABLED` / `2FA_DISABLED`: Recorded on two-factor status toggles.
* `IP_PERIMETER_BLOCKED`: Triggered and recorded with `CRITICAL` severity when an unauthorized IP attempts to access superadmin or administrative endpoints.

### 5.2 Anomalous IP & New Device Detection
When a user logs in (`LOGIN_SUCCESS` or `2FA_VERIFIED`), the system queries previous logins for that user. If the connecting IP address has never been seen before, an automated security alert email is immediately dispatched via `MailerService` alerting the user of the new device, IP address, and timestamp with guidance to revoke sessions if unauthorized.

## Shared account username (v1, IMPLEMENTED, migration 0111)

All products use the authenticated central user ID, independent of the active
organization. A username is optional, is not a login credential or an access
grant, and must not replace the UUID for authorization. Existing signup and
login payloads are unchanged. Use `Authorization: Bearer <access token>` or the
existing authenticated session. Responses are private and not cached.

- `GET /api/v1/auth/username` takes no body. 200
  `{"success":true,"data":{"username":null}}` before the first claim.
- `PUT /api/v1/auth/username` requires a verified account and
  `Content-Type: application/json`. Send `{"username":"Asha_7"}`. Names are
  trimmed, lowercased, 3–30 ASCII letters, digits, underscores or hyphens,
  starting with a letter or digit. 200
  `{"success":true,"data":{"username":"asha_7"}}` on claim, retry and later GET.
  No client-supplied user or organization ID is used.
- Standard session errors apply (401 without authentication). PUT returns
  400 INVALID_USERNAME on malformed input and 409 on a conflicting claim,
  unverified account or attempt to replace a name, e.g.
  `{"success":false,"error":{"code":"USERNAME_UNAVAILABLE","message":"Username unavailable"}}`.
  Database errors return 503 USERNAME_FAILED.

The table account_usernames has one row per claimant. Claiming a name creates
no public profile. Existing VartaLekh names are imported under a write lock.
Inspect names for collisions or invalid syntax before deployment. Migration
aborts on invalid data. Existing author renames update the shared name and
release the previous name. No historical reservation or automatic identity
merging is implied. Keep the table and synchronization trigger on app rollback.

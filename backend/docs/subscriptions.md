# Nasven Universal Subscriptions & Custom SMTP API Specification

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN | **CIN:** U62011MP2026OPC087708  
**Architecture:** 100% In-House Dedicated Linux VPS Engine  
**Live Production Gateway:** `https://api.nasven.com/api/v1/subscriptions`  
**Settings Gateway:** `https://api.nasven.com/api/v1/settings`  

---

## 1. Overview & Dual-Zone Architecture

### 1.1 Universal Dynamic Subscription Engine
Nasven features an enterprise-grade multi-tier licensing and subscription engine:
* **Dynamic Superadmin Plan Management:** Plans are stored in PostgreSQL (`subscription_plans`), allowing administrators to create, reprice, customize feature flags, and modify quotas dynamically without codebase restarts.
* **Granular Multi-Module Scopes:** The retained Vedic/Core plans use `ALL_IN_ONE`; legacy `LMS`, `CRM`, `BOOKS`, and `DESK` scopes remain catalog metadata only and are retired in Phase D2.
* **Dynamic Feature Gating (`featureGate`):** Enforces capability checks (e.g. `custom_smtp_server`, `astrology_api_access`). If an organization is on a plan lacking the feature, the API returns `HTTP 403 UPGRADE_REQUIRED`.
* **Per-Tenant Custom Overrides:** Superadmins can unlock custom features (`custom_features_override`) or expand quotas (`custom_quotas_override`) for specific enterprise clients.

**Status (`Rule 06 §4.5`):** IMPLEMENTED — subscription receipts are written to the Core `billing_invoices` table and quota enforcement reads only `organization_members`; no `lms_*`, `crm_*`, or `books_*` table is queried. The unused `quotaGuard` LMS middleware was removed. Database engine: Neon PostgreSQL via Hyperdrive (`pg`); Cloudflare D1 is not used.

### 1.2 Dual-Zone SMTP Routing
* **Zone 1: Master Platform SMTP (`.env`):** System-level notifications, 2FA OTPs, user password resets, and subscription invoices/receipts.
* **Zone 2: Tenant-Specific Custom SMTP (AES-256-GCM Encrypted in DB):** School admissions, attendance notifications, report cards, and transfer certificate deliveries. Gated behind the `custom_smtp_server` enterprise feature flag.

---

## 2. Public Plans Discovery

### 2.1 List Public Plans (`GET /api/v1/subscriptions/plans`)
* **URL:** `GET https://api.nasven.com/api/v1/subscriptions/plans`
* **Method:** `GET`
* **Authentication:** None (Public Endpoint)
* **Query Parameters:**
  - `module` (Optional, string): Filter by module scope (`LMS`, `CRM`, `BOOKS`, `ALL_IN_ONE`).
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 4,
    "plans": [
      {
        "id": "plan_lms_community_free",
        "plan_name": "LMS Community Free",
        "plan_code": "lms-free",
        "module_scope": "LMS",
        "billing_cycle": "FREE",
        "price": "0.00",
        "currency": "INR",
        "features": ["course_creation", "student_self_enrollment"],
        "quotas": { "max_students": 100, "max_courses": 5, "storage_mb": 1000 }
      },
      {
        "id": "plan_lms_school_enterprise",
        "plan_name": "School & Institutional Enterprise",
        "plan_code": "lms-enterprise",
        "module_scope": "LMS",
        "billing_cycle": "MONTHLY",
        "price": "4999.00",
        "currency": "INR",
        "features": [
          "course_creation",
          "student_self_enrollment",
          "livekit_classroom",
          "whiteboard",
          "school_scholar_register",
          "school_tc_engine",
          "custom_smtp_server"
        ],
        "quotas": { "max_students": 50000, "max_courses": 1000, "storage_mb": 100000 }
      }
    ]
  }
}
```

---

## 3. Tenant Subscription Management

### 3.1 Get My Active Entitlements (`GET /api/v1/subscriptions/my-entitlements`)
* **URL:** `GET https://api.nasven.com/api/v1/subscriptions/my-entitlements`
* **Method:** `GET`
* **RBAC:** Authenticated (`OWNER`, `ADMIN`, `MANAGER`, `MEMBER`)
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "organizationId": "00000000-0000-0000-0000-000000000001",
    "subscriptions": [
      {
        "id": "sub_1793250001_abc",
        "plan_id": "plan_nasven_all_in_one_master",
        "module_scope": "ALL_IN_ONE",
        "plan_name": "Nasven All-In-One Enterprise Master",
        "status": "ACTIVE",
        "billing_cycle": "YEARLY",
        "start_date": "2026-10-29T12:00:00.000Z",
        "end_date": "2027-10-29T12:00:00.000Z"
      }
    ],
    "effectiveFeatures": [
      "astrology_api_access",
      "yagya_public_site",
      "custom_smtp_server",
      "all_modules_access"
    ],
    "quotas": {
      "users": { "used": 3, "max": 1000000, "unlimited": false },
      "students": { "used": 0, "max": -1, "unlimited": true, "retired": true },
      "courses": { "used": 0, "max": -1, "unlimited": true, "retired": true }
    }
  }
}
```

### 3.2 Subscribe / Upgrade Plan (`POST /api/v1/subscriptions/subscribe`)
* **URL:** `POST https://api.nasven.com/api/v1/subscriptions/subscribe`
* **Method:** `POST`
* **RBAC:** `OWNER`, `ADMIN`
* **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
* **Request Body:**
```json
{
  "planId": "plan_lms_school_enterprise",
  "billingCycle": "YEARLY"
}
```
* **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "message": "Successfully subscribed to plan School & Institutional Enterprise",
  "data": {
    "subscriptionId": "sub_1793250002_def",
    "planId": "plan_lms_school_enterprise",
    "planName": "School & Institutional Enterprise",
    "moduleScope": "LMS",
    "billingCycle": "YEARLY",
    "status": "ACTIVE",
    "invoiceNumber": "INV-SUB-250002",
    "amountPaid": 59988,
    "currency": "INR",
    "validUntil": "2027-10-29T12:00:00.000Z"
  }
}
```
* **SaaS Policy (Phase 4):** Only `VERIFIED` organizations may subscribe to paid plans — `ORG_NOT_VERIFIED` (403) otherwise.

#### Billing Ledger (`billing_invoices`)
* Every successful subscription writes a `PAID` receipt to `billing_invoices` with `source_module = 'subscriptions'` and `source_ref_id = organization_subscriptions.id`.
* Amount semantics are unchanged from the previous Books ledger: `subtotal_amount` = plan price, `tax_amount` = 18% GST, `total_amount` = plan price, `paid_amount` = plan price.
* The receipt insert is best-effort and never blocks subscription activation; failures are logged as `SUB-INVOICE-WARN`.
* Migration `0058_core_billing_invoices.sql` also copies historical `books_invoices` rows whose `source_module = 'subscriptions'`, so GST receipt history survives the Phase D4 Books retirement.
* `billing_invoices` is additive and Neon PostgreSQL-only; no Cloudflare D1 binding is used.

---

## 4. Quota Enforcement (Core Members)

Phase D1: only the Core `organization_members` mesh is counted. The retired LMS tables (`lms_courses`, `lms_scholar_register`) are never queried.

| Operation | Quota | Endpoint |
| :-- | :-- | :-- |
| Member add | `max_users` | `POST /auth/users` |

No ACTIVE subscription → **Community Free** default of 2 active Core members. `-1` = unlimited. Quota service: `backend/services/core-api/src/modules/subscriptions/quota.service.ts`.

On limit the API returns HTTP **402 Payment Required**:
```json
{
  "success": false,
  "error": {
    "code": "QUOTA_EXCEEDED",
    "quota": "users",
    "used": 2,
    "max": 2,
    "message": "सदस्यों की सीमा पूर्ण हो गई है (2/2) — \"Community Free\" प्लान में यह सीमा है। कृपया उच्च प्लान में अपग्रेड करें।"
  }
}
```

`GET /subscriptions/my-entitlements` keeps `students` and `courses` as **unlimited compatibility shims** (`max: -1`, `retired: true`) so the retiring LMS UI keeps rendering until the D2 frontend removal. No cap is enforced there.

---

## 4. Superadmin Dynamic Plan Management

### 4.1 Create Dynamic Plan (`POST /api/v1/subscriptions/admin/plans`)
* **URL:** `POST https://api.nasven.com/api/v1/subscriptions/admin/plans`
* **Method:** `POST`
* **RBAC:** `OWNER` (Superadmin)
* **Request Body:**
```json
{
  "planName": "Vedic Gurukul Custom Pro",
  "planCode": "lms-vedic-pro-2026",
  "moduleScope": "LMS",
  "billingCycle": "MONTHLY",
  "price": 1499.00,
  "currency": "INR",
  "features": ["course_creation", "student_self_enrollment", "livekit_classroom", "whiteboard"],
  "quotas": { "max_students": 500, "max_courses": 25, "storage_mb": 5000 }
}
```
* **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "message": "Subscription plan created successfully",
  "data": {
    "id": "plan_1793250003_jkl",
    "plan_name": "Vedic Gurukul Custom Pro",
    "plan_code": "lms-vedic-pro-2026",
    "module_scope": "LMS",
    "price": "1499.00",
    "currency": "INR",
    "is_active": true
  }
}
```

### 4.2 Update Dynamic Plan (`PUT /api/v1/subscriptions/admin/plans/:plan_id`)
* **URL:** `PUT https://api.nasven.com/api/v1/subscriptions/admin/plans/:plan_id`
* **Method:** `PUT`
* **RBAC:** `OWNER` (Superadmin)
* **Request Body:**
```json
{
  "price": 1299.00,
  "features": ["course_creation", "student_self_enrollment", "livekit_classroom", "whiteboard", "school_scholar_register"]
}
```
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Subscription plan updated successfully",
  "data": { "id": "plan_1793250003_jkl", "price": "1299.00" }
}
```

### 4.3 Assign Plan Directly to Organization (`POST /api/v1/subscriptions/admin/subscriptions/assign`)
* **URL:** `POST https://api.nasven.com/api/v1/subscriptions/admin/subscriptions/assign`
* **Method:** `POST`
* **RBAC:** `OWNER` (Superadmin)
* **Request Body:**
```json
{
  "orgId": "00000000-0000-0000-0000-000000000002",
  "planId": "plan_lms_school_enterprise",
  "billingCycle": "YEARLY",
  "customFeaturesOverride": ["white-label-branding"],
  "customQuotasOverride": { "max_students": 100000 }
}
```

---

## 5. Enterprise Dual-Zone Custom SMTP Configuration

### 5.1 Save Custom SMTP Settings (`POST /api/v1/settings/smtp`)
* **URL:** `POST https://api.nasven.com/api/v1/settings/smtp`
* **Method:** `POST`
* **RBAC:** `OWNER`, `ADMIN`
* **Feature Gated:** Requires `custom_smtp_server` feature flag (otherwise returns HTTP 403 `UPGRADE_REQUIRED`).
* **Request Body:**
```json
{
  "smtpHost": "mail.myschool.edu",
  "smtpPort": 587,
  "smtpSecure": false,
  "smtpUser": "notifications@myschool.edu",
  "smtpPass": "SecureSmtpPassword@2026",
  "fromEmail": "notifications@myschool.edu",
  "fromName": "Shri Sharda Gurukul Admissions"
}
```
* **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "message": "Custom SMTP configuration saved successfully",
  "data": {
    "smtp_host": "mail.myschool.edu",
    "smtp_port": 587,
    "smtp_secure": false,
    "smtp_user": "notifications@myschool.edu",
    "from_email": "notifications@myschool.edu",
    "from_name": "Shri Sharda Gurukul Admissions",
    "is_verified": false
  }
}
```

### 5.2 Test SMTP Connection (`POST /api/v1/settings/smtp/test`)
* **URL:** `POST https://api.nasven.com/api/v1/settings/smtp/test`
* **Method:** `POST`
* **RBAC:** `OWNER`, `ADMIN`
* **Feature Gated:** Requires `custom_smtp_server`
* **Request Body:**
```json
{
  "targetEmail": "admin@myschool.edu"
}
```
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "SMTP test email sent successfully to admin@myschool.edu"
}
```

### 5.3 Error Handling Specification
* **Plan Restriction Error (HTTP 403 Forbidden):**
```json
{
  "success": false,
  "error": {
    "code": "UPGRADE_REQUIRED",
    "message": "Feature 'custom_smtp_server' is not included in your active subscription plan. Please upgrade to School Enterprise or All-In-One."
  }
}
```
* **Quota Exceeded Error (HTTP 403 Forbidden):**
```json
{
  "success": false,
  "error": {
    "code": "QUOTA_EXCEEDED",
    "message": "Quota limit reached for max_students: 100/100. Please upgrade your subscription plan."
  }
}
```


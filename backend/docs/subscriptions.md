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
* **Vedic Plan Scopes:** Active plans use `ALL_IN_ONE`, `ASTROLOGY`, `YAGYA` or `VEDIC_OS`. Legacy `LMS`, `CRM`, `BOOKS` and `DESK` plans are inactive history rows retained for audit and are no longer public.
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
  - `scope` (Optional, string): Filter by module scope (`ASTROLOGY`, `YAGYA`, `VEDIC_OS`, `ALL_IN_ONE`). `ALL_IN_ONE` plans are always included.
* **Vedic Catalog (Migration `0059`):**
| `plan_id` | Name | Scope | Monthly | Yearly |
| :-- | :-- | :-- | --: | --: |
| `plan_lms_community_free` | Vedic Community (Free) | `ALL_IN_ONE` | ₹0 | ₹0 |
| `plan_vedic_jyotish_pro` | Jyotish Pro | `ASTROLOGY` | ₹999 | ₹9,990 |
| `plan_vedic_jyotish_acharya` | Jyotish Acharya | `ASTROLOGY` | ₹1,999 | ₹19,990 |
| `plan_vedic_yagya_seva` | Yagya Seva | `YAGYA` | ₹499 | ₹4,990 |
| `plan_vedic_os_enterprise` | Vedic OS Enterprise | `VEDIC_OS` | ₹4,999 | ₹49,990 |
| `plan_nasven_all_in_one_master` | NASVEN Vedic Master Suite | `ALL_IN_ONE` | ₹9,999 | ₹99,990 |

* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 6,
    "plans": [
      {
        "plan_id": "plan_lms_community_free",
        "name": "Vedic Community (Free)",
        "slug": "vedic-community-free",
        "module_scope": "ALL_IN_ONE",
        "description": "Vedic community access: daily panchang, foundational Jyotish insights and public Yagya Ashram readings.",
        "price_monthly": "0.00",
        "price_yearly": "0.00",
        "currency": "INR",
        "max_users": 2,
        "max_students": 50,
        "max_courses": 2,
        "max_storage_mb": 1024,
        "features": {
          "vedic_community": true,
          "astrology_basic": true,
          "astrology_api_access": false,
          "custom_smtp_server": false
        },
        "is_active": true,
        "is_public": true,
        "sort_order": 1
      },
      {
        "plan_id": "plan_vedic_jyotish_pro",
        "name": "Jyotish Pro",
        "slug": "jyotish-pro",
        "module_scope": "ASTROLOGY",
        "description": "Professional Jyotish workspace: kundli, shadbala, dasha, panchang and muhurta with API access.",
        "price_monthly": "999.00",
        "price_yearly": "9990.00",
        "currency": "INR",
        "max_users": 5,
        "max_students": -1,
        "max_courses": -1,
        "max_storage_mb": 10240,
        "features": {
          "vedic_community": true,
          "astrology_basic": true,
          "astrology_api_access": true,
          "jyotish_pro": true,
          "custom_smtp_server": false
        },
        "is_active": true,
        "is_public": true,
        "sort_order": 2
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
    "planName": "NASVEN Vedic Master Suite",
    "planSlug": "vedic-master-suite",
    "status": "ACTIVE",
    "currentPeriodEnd": null,
    "features": {
      "vedic_community": true,
      "astrology_api_access": true,
      "jyotish_pro": true,
      "jyotish_acharya": true,
      "yagya_public_site": true,
      "yagya_seva_management": true,
      "vedic_os_access": true,
      "vedic_os_enterprise": true,
      "custom_smtp_server": true,
      "all_modules_access": true
    },
    "effectiveFeatures": [
      "vedic_community",
      "astrology_api_access",
      "jyotish_pro",
      "jyotish_acharya",
      "yagya_public_site",
      "yagya_seva_management",
      "vedic_os_access",
      "vedic_os_enterprise",
      "custom_smtp_server",
      "all_modules_access"
    ],
    "quotas": {
      "users": { "used": 3, "max": -1, "unlimited": true },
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
  "planId": "plan_vedic_os_enterprise",
  "billingCycle": "YEARLY"
}
```
* **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "message": "Successfully subscribed to Vedic OS Enterprise",
  "data": {
    "subscription": {
      "id": "sub_1793250002_def",
      "org_id": "00000000-0000-0000-0000-000000000002",
      "plan_id": "plan_vedic_os_enterprise",
      "status": "ACTIVE",
      "billing_cycle": "YEARLY",
      "current_period_end": "2027-10-29T12:00:00.000Z"
    },
    "subscriptionId": "sub_1793250002_def",
    "invoiceNumber": "INV-SUB-250002",
    "amountPaid": "49990.00",
    "validUntil": "2027-10-29T12:00:00.000Z"
  }
}
```
* **SaaS Policy (Phase 4 & Payment Security):** Only `VERIFIED` organizations may subscribe to paid plans (`ORG_NOT_VERIFIED` 403). Non-superadmin callers subscribing to paid plans (`amount > 0`) must provide a verified `razorpayOrderId` whose `razorpay_orders` record for that `org_id` has `status = 'PAID'`, otherwise the endpoint returns `402 PAYMENT_REQUIRED`.

#### Billing Ledger (`billing_invoices`)
* Every successful subscription writes a `PAID` receipt to `billing_invoices` with `source_module = 'subscriptions'` and `source_ref_id = organization_subscriptions.id`.
* `subtotal_amount` = plan price, `tax_amount` = 18% GST, `total_amount` = `subtotal_amount + tax_amount`, `paid_amount` = `total_amount`.
* The receipt insert is best-effort and never blocks subscription activation; failures are logged as `SUB-INVOICE-WARN`.
* Migration `0058_core_billing_invoices.sql` also copies historical `books_invoices` rows whose `source_module = 'subscriptions'`, so GST receipt history survived the Phase D4 Books table retirement.
* `billing_invoices` is additive and Neon PostgreSQL-only; no Cloudflare D1 binding is used.

---

## 4. Quota Enforcement (Core Members)

Phase D1: only the Core `organization_members` mesh is counted. The retired LMS tables (`lms_courses`, `lms_scholar_register`) are never queried.

| Operation | Quota | Endpoint |
| :-- | :-- | :-- |
| Member add | `max_users` | `POST /auth/users` |

No ACTIVE subscription → **Vedic Community (Free)** default of 2 active Core members. `-1` = unlimited. Quota service: `backend/services/core-api/src/modules/subscriptions/quota.service.ts`.

On limit the API returns HTTP **402 Payment Required**:
```json
{
  "success": false,
  "error": {
    "code": "QUOTA_EXCEEDED",
    "quota": "users",
    "used": 2,
    "max": 2,
    "message": "सदस्यों की सीमा पूर्ण हो गई है (2/2) — \"Vedic Community (Free)\" प्लान में यह सीमा है। कृपया उच्च प्लान में अपग्रेड करें।"
  }
}
```

`GET /subscriptions/my-entitlements` keeps `students` and `courses` as **unlimited compatibility shims** (`max: -1`, `retired: true`) until the backend LMS module is retired in D3. No cap is enforced there.

---

## 4. Superadmin Dynamic Plan Management

### 4.1 Create Dynamic Plan (`POST /api/v1/subscriptions/admin/plans`)
* **URL:** `POST https://api.nasven.com/api/v1/subscriptions/admin/plans`
* **Method:** `POST`
* **RBAC:** `OWNER` (Superadmin)
* **Request Body:**
```json
{
  "planName": "Vedic OS Institution Pro",
  "planCode": "vedic-os-institution-pro",
  "moduleScope": "VEDIC_OS",
  "billingCycle": "MONTHLY",
  "price": 2499.00,
  "priceYearly": 24990.00,
  "maxUsers": 25,
  "currency": "INR",
  "features": ["vedic_os_access", "astrology_api_access", "custom_smtp_server"],
  "quotas": { "max_students": -1, "max_courses": -1, "storage_mb": 25600 }
}
```
* **Notes:** `maxUsers` is read from the top level; `quotas.max_users` is ignored. If `priceYearly` is omitted, the API derives it as `price * 10`.
* **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "plan_id": "plan_1793250003_jkl",
    "name": "Vedic OS Institution Pro",
    "slug": "vedic-os-institution-pro",
    "module_scope": "VEDIC_OS",
    "price_monthly": "2499.00",
    "price_yearly": "24990.00",
    "currency": "INR",
    "features": { "vedic_os_access": true, "astrology_api_access": true, "custom_smtp_server": true },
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
  "planId": "plan_vedic_os_enterprise",
  "billingCycle": "YEARLY",
  "customFeaturesOverride": { "white_label_branding": true }
}
```
* **Notes:** Only feature overrides are persisted (`custom_features_override`). Quota overrides are not supported by this endpoint.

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

**Mailbox validation (IMPLEMENTED):** `fromEmail` and optional `replyTo` are single
bare mailbox addresses. Keep the display name in the optional `fromName` field
(maximum 150 characters); quotes and backslashes in names are preserved. Invalid
mailboxes or control characters in these fields return HTTP 400
`INVALID_INPUT`, without writing the settings. An omitted, null or empty
`replyTo` stores no override. Syntax validation does not verify deliverability.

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

The diagnostic validates the sender and target addresses before connecting or
reporting mock success. When using the saved settings, the saved display name
and optional reply-to are used unless supplied for the diagnostic. Failed
transport tests retain the existing `SMTP_TEST_FAILED` response and record a
safe error code instead of raw server-provided error text.

### 5.3 Error Handling Specification
* **Plan Restriction Error (HTTP 403 Forbidden):**
```json
{
  "success": false,
  "error": {
    "code": "UPGRADE_REQUIRED",
    "message": "Feature 'custom_smtp_server' is not included in your active subscription plan. Please upgrade to Vedic OS Enterprise or the Vedic Master Suite."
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

---

## 6. Astrology Dual-Gateway Payment Integration (`Razorpay` + `Zoho Payments`)
* For individual & practitioner Astrology tiers (`free`, `pro`, `acharya`, `enterprise` stored in `astrology_plans` + monthly/yearly SKUs in `razorpay_plans` via Migration `0067`), both **Razorpay** (`POST /api/v1/astrology/billing/subscribe` + `/subscribe/verify` + `/api/v1/payments/webhook/razorpay`) and **Zoho Payments India** (`POST /api/v1/astrology/billing/zoho/subscribe` + `/zoho/verify` + `/api/v1/payments/webhook/zoho`) are integrated in-app.
* Paid checkouts write best-effort GST receipts (`18%` inclusive tax breakdown) to `billing_invoices` and update `astrology_api_keys.plan_type` in PostgreSQL. See [astrology.md](astrology.md#7-dual-gateway-billing--subscriptions-razorpay--zoho-payments) for full request/response contracts.



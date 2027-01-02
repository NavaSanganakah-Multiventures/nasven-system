# Payments: one-time products and superadmin pricing

**Status:** IMPLEMENTED (code). Mounted at `/api/v1/payments` in `backend/services/core-api/src/index.ts`.

Prices are data, not code. One-time products live in `payment_products` (migration `0052`); the checkout reads the price from there and never from the client.

## Public (unchanged)

- `GET /api/v1/payments/products?product_kind=astrology_report`: ACTIVE products only.
- `POST /api/v1/payments/orders`: creates an order from an ACTIVE product. An ARCHIVED or unknown product returns `400 ORDER_FAILED`. The order row copies `amount_paise` and the report units when it is created; payment verification compares the payment with that copy.

## Superadmin product pricing (new, additive, API compatibility: compatible)

Guards: valid session, JWT superadmin claim **and** DB check (`verifySuperAdminDb`), admin IP allowlist (`ADMIN_ALLOWED_IPS`). `PATCH` also needs a session re-authenticated in the last 15 minutes (`POST /api/v1/auth/security/reauthenticate`), otherwise `401 REAUTH_REQUIRED`.

### `GET /api/v1/payments/admin/products`

Returns `{ success, data: { products: [...] } }` for ACTIVE and ARCHIVED rows. Fields: `product_code`, `name`, `product_kind`, `amount_paise`, `currency`, `status`, `report_units` (`notes.report_units`, default 2, `null` when the product is not an `astrology_report`), `updated_at` (UTC ISO with microseconds).

### `PATCH /api/v1/payments/admin/products/:productCode`

Body (JSON object, at least one of the first three; unknown fields are rejected with `400 VALIDATION_FAILED`):

| Field | Rule |
| --- | --- |
| `amount_paise` | integer, 100 (Rs 1) to 1,000,000,000 |
| `status` | `ACTIVE` or `ARCHIVED` |
| `report_units` | integer 1 to 20, only for `astrology_report` products (else 400) |
| `expected_updated_at` | optional; the `updated_at` from the list. A different current value returns `409 PRODUCT_CHANGED` |

`product_code`, `currency` and `product_kind` cannot be changed. Other codes: `404 PRODUCT_NOT_FOUND`, `401 UNAUTHORIZED`, `401 REAUTH_REQUIRED`, `403 FORBIDDEN_SUPERADMIN_ONLY`, `403 FORBIDDEN_IP_RESTRICTED`.

An edit that changes nothing returns `200` with `changed: false` and writes no audit row.

### Behaviour

- A new price or unit count applies to orders created afterwards. Existing orders keep their `amount_paise` and `entitlement_units_total`.
- ARCHIVED hides the product from `GET /products` and rejects new orders. Buyers keep the units they paid for: the deep-report access gate (`isEntitlementConfigured`) accepts an ARCHIVED row; a missing row still fails closed with `503 PDF_EXPORT_UNAVAILABLE`.
- Every successful change inserts one `security_audit_logs` row in the same transaction (event `PAYMENT_PRODUCT_UPDATED`, severity `WARNING`): `user_id`, `email`, `ip_address`, `user_agent`, and `metadata` = `{ product_code, request_id, changes: { <field>: { from, to } } }`. If the audit insert fails, the price change rolls back.

Tests: `backend/tests/test-admin-product-pricing.ts` (`npm run test:admin-product-pricing`).

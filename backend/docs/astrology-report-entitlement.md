# Astrology report PDF purchase access

**IMPLEMENTED (code; PostgreSQL CI verification pending).**

API v1, `POST /api/v1/astrology/reports/deep`. This is a compatible correction to the existing purchase gate; no request or response schema changes.

When an active `astro_deep_report` product exists, PDF export by a signed-in user grants access for an existing paid Razorpay order or a paid Zoho report session belonging to that user and that product. Pending, failed, expired, refunded or unrelated Zoho sessions do not grant access. A Zoho subscription is not a report purchase. An unpaid user continues to receive `402 PAYMENT_REQUIRED`. The gate is fail-closed: when no ACTIVE `astro_deep_report` product exists, PDF export is refused with `503 PDF_EXPORT_UNAVAILABLE` for everyone except a superadmin (previously it was allowed). The superadmin bypass is verified against the database, not the JWT claim. The new 503 code replaces a previously unguarded success path, so no request or response schema changes; clients that handled 402/503 already need no change. Operators must keep an ACTIVE `astro_deep_report` row in `payment_products` or PDF export stays closed. If the heavy worker is unreachable the job is marked FAILED and the caller receives `503 WORKER_UNAVAILABLE` with a retry message; no payment rows are written.

The regression suite exercises synthetic purchaser and non-purchaser cases with the real SQL in a disposable PostgreSQL fixture. This does not verify live payment-provider credentials, catalogue state, payment callbacks or production deployment.

The entitlement check runs before any calculation or history logging, so a refused export (401, 402 or 503) leaves no birth details in `api_usage`, `astrology_calculation_history` or `system_jobs`.

`503 PDF_EXPORT_UNAVAILABLE` and `402 PAYMENT_REQUIRED` stay separate on purpose. A buyer must not be told to pay for an export that cannot be delivered, and a non-buyer must not see "unavailable" when payment is the fix. The trade-off is that a signed-in caller can tell that no ACTIVE product exists. That fact is already public in the product catalogue, both messages are generic, and neither names the product code or any table, so the disclosure is accepted.

Known limits (not fixed here, see `plan/p0b-per-report-entitlement.md`): a refund does not revoke access, one payment allows unlimited PDFs, `astrologyAuthMiddleware` does not set `c.get('user')`, so on this route the superadmin bypass is inactive and the job organization is always the master organization `00000000-0000-0000-0000-000000000001`.

Related API reference: [Astrology v1](astrology.md).

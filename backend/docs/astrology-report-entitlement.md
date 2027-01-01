# Astrology report PDF purchase access

**IMPLEMENTED (code; PostgreSQL CI verification pending).**

API v1, `POST /api/v1/astrology/reports/deep`. This is a compatible correction to the existing purchase gate; no request or response schema changes.

When an active `astro_deep_report` product exists, PDF export by a signed-in user grants access for an existing paid Razorpay order or a paid Zoho report session belonging to that user and that product. Pending, failed, expired, refunded or unrelated Zoho sessions do not grant access. A Zoho subscription is not a report purchase. An unpaid user continues to receive `402 PAYMENT_REQUIRED`. Existing administrator and unconfigured-catalogue behavior is preserved.

The regression suite exercises synthetic purchaser and non-purchaser cases with the real SQL in a disposable PostgreSQL fixture. This does not verify live payment-provider credentials, catalogue state, payment callbacks or production deployment.

Related API reference: [Astrology v1](astrology.md).

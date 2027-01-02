# Astrology report PDF purchase access

**IMPLEMENTED (code; PostgreSQL CI verification pending).**

API v1, `POST /api/v1/astrology/reports/deep`. This is a compatible correction to the existing purchase gate; no request or response schema changes.

When an active `astro_deep_report` product exists, PDF export by a signed-in user grants access for an existing paid Razorpay order or a paid Zoho report session belonging to that user and that product. Pending, failed, expired, refunded or unrelated Zoho sessions do not grant access. A Zoho subscription is not a report purchase. An unpaid user continues to receive `402 PAYMENT_REQUIRED`. The gate is fail-closed: when no ACTIVE `astro_deep_report` product exists, PDF export is refused with `503 PDF_EXPORT_UNAVAILABLE` for everyone except a superadmin (previously it was allowed). The superadmin bypass is verified against the database, not the JWT claim. The new 503 code replaces a previously unguarded success path, so no request or response schema changes; clients that handled 402/503 already need no change. Operators must keep an ACTIVE `astro_deep_report` row in `payment_products` or PDF export stays closed. If the heavy worker is unreachable the job is marked FAILED and the caller receives `503 WORKER_UNAVAILABLE` with a retry message; no payment rows are written.

The regression suite exercises synthetic purchaser and non-purchaser cases with the real SQL in a disposable PostgreSQL fixture. This does not verify live payment-provider credentials, catalogue state, payment callbacks or production deployment.

The entitlement check runs before any calculation or history logging, so a refused export (401, 402 or 503) leaves no birth details in `api_usage`, `astrology_calculation_history` or `system_jobs`.

`503 PDF_EXPORT_UNAVAILABLE` and `402 PAYMENT_REQUIRED` stay separate on purpose. A buyer must not be told to pay for an export that cannot be delivered, and a non-buyer must not see "unavailable" when payment is the fix. The trade-off is that a signed-in caller can tell that no ACTIVE product exists. That fact is already public in the product catalogue, both messages are generic, and neither names the product code or any table, so the disclosure is accepted.

Tenant and owner: the job is created in the payer's own verified organization. The Bearer token's `orgId` must match an active `organization_members` row, and an API key (no org claim) resolves only when the user has exactly one active membership. Otherwise the export is refused with `403 TENANT_NOT_MEMBER` or `403 TENANT_UNRESOLVED` (additive error codes on an already-refusing path, no schema change). There is no default-organization fallback. The worker callback registers the PDF for the exact `ownerUserId` while that user is still an active member of the job's organization; if not, the job ends `FAILED` (`OWNER_NOT_RESOLVABLE`) and no media row is created. The status route requires the owner to be an active member, and its superadmin bypass is DB-verified and never applies to API keys. The generic `POST /api/v1/jobs/dispatch` no longer accepts `ASTROLOGY_REPORT` or `ASTROLOGY_DEEP_REPORT` (400 `VALIDATION_FAILED`), so the paid gate cannot be bypassed there.

Known limits (see `plan/p0b-per-report-entitlement.md`): a refund does not revoke access, and one payment allows unlimited PDFs. Jobs created before this change in the master organization `00000000-0000-0000-0000-000000000001` stay there; their owners who are not members of it lose status and download access (operator follow-up, not automated).

Tests: `backend/tests/test-paid-report-tenant-mounted.ts` (real mounted router and middleware, in-memory database model) and `backend/tests/test-paid-report-tenant-real-db.ts` (real PostgreSQL, CI only).

Related API reference: [Astrology v1](astrology.md).

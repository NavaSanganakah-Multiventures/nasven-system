# P0b: per-report entitlement, refund revoke and related follow-ups

Status: PLANNED (follow-up to PR #976; not part of it).

## 1. Problem

- A refund does not remove access. No code in `backend/services/core-api/src` writes `REFUNDED` to `razorpay_orders` or `zoho_payment_sessions`, although both CHECK constraints already allow that status and `hasPurchasedProduct` already filters on `status = 'PAID'`.
- One `PAID` row unlocks unlimited PDFs. The row is not tied to a job and is never consumed.
- Business risk: this is the behaviour before P0, but it becomes a revenue leak with the first paying customer.

## 2. Proposed scope (read-only suggestion)

Columns needed (new migration, additive):

| Table | Column | Purpose |
|---|---|---|
| `razorpay_orders`, `zoho_payment_sessions` | `entitlement_units_total INT NOT NULL DEFAULT 1` | reports bought by this payment |
| same | `entitlement_units_used INT NOT NULL DEFAULT 0` with `CHECK (entitlement_units_used <= entitlement_units_total)` | consumption |
| same | `refunded_at TIMESTAMPTZ NULL` | audit of revoke |
| `system_jobs` | `entitlement_source VARCHAR(20)`, `entitlement_order_id UUID` (nullable) | which payment paid for a job (audit, and restore unit if the job FAILED) |

Behaviour:

1. Claim a unit atomically when the job is created: `UPDATE ... SET entitlement_units_used = entitlement_units_used + 1 WHERE id = (SELECT id ... status = 'PAID' AND entitlement_units_used < entitlement_units_total LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING id`, in the same transaction as the `system_jobs` INSERT.
2. Give the unit back when the job ends FAILED (worker down, callback failure), so a retry does not cost a second payment.
3. Webhook handlers for `refund.processed` / `payment.refunded` (Razorpay) and the Zoho equivalent set `status = 'REFUNDED'`, `refunded_at = now()`. Idempotent by provider event id (Zoho already has `zoho_webhook_events`).
4. Unit count per product comes from the owner's price model decision (single report vs bundle). This is an owner decision.

Tests: two concurrent requests with one unit produce one job; FAILED job restores the unit; refund webhook removes access; other user's order never counts (PG fixture).

## 3. Other follow-ups recorded from the #976 review

- **Superadmin and org on the deep report route.** `astrologyAuthMiddleware` sets only `c.set('astrologyAuth', ...)`. No code or comment says the missing `user` is deliberate, so it reads as a gap. Effect: the superadmin bypass in `report-export-gate.ts` is inactive on `/api/v1/astrology/reports/deep` (a superadmin gets 402/503 without payment), and every job is created in the master org `...0001`. This fails closed. Fix options: use `astrologyAuth.userId` for the superadmin DB check, and `astrologyAuth.orgId` for the job org.
- **Claim-only superadmin checks** (JWT claim without `verifySuperAdminDb`), each to be reviewed in a separate PR; some may sit behind a DB-verifying middleware:
  - `backend/services/core-api/src/modules/subscriptions/subscription.controller.ts:149` (skips payment for paid plan)
  - `.../middlewares/rbac.middleware.ts:121`
  - `.../middlewares/subscription.middleware.ts:17`
  - `.../modules/ai/ai.controller.ts:38`
  - `.../modules/mobile/mobile-sync.service.ts:34`
  - `.../modules/auth/auth.controller.ts:214`
  - `.../modules/auth/institutional-policy.controller.ts:42,44`
  - `.../modules/auth/org-modules.controller.ts:14,30`
  - `.../modules/cowork/cowork-usage.controller.ts:31`
  - `.../modules/system/system.controller.ts:159`
  - `.../modules/system/tenant-verification.controller.ts:12`
  - `.../modules/astrology/astrology.reports.controller.ts:194` (`getReportStatus`, inactive today because `user` is never set)
- **Interaction with #977.** All astrology jobs are created in the master org, so a customer whose token is scoped to another org gets 403 on their own PDF (availability, not a leak). OWNER/ADMIN of the master org can read every customer's PDF (birth details). Decide whether that is intended; if not, create the job in the caller's org or restrict by uploader only.
- **Low items left:** retention for FAILED `system_jobs` payloads; `is_public` record delete and UUID-spelling (case) tests for `uploaded_by`.

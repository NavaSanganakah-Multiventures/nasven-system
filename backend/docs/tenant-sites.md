# Tenant Sites — module reference

Status: **PARTIAL** (PR-1 of 4 — core data and API only. No renderer, no console UI,
no payment wiring yet.)

Separate product brand, separate domain, same repository and same API. Nothing in this
module may import from another module; shared code comes from `core/` only
(Rule 06 §3.3). CRM and other modules consume tenant events through the Rule 09
data-mesh pattern, never by joining `ts_*` tables.

## Tables (migration 0051)

| Table | Purpose |
|---|---|
| `ts_tenant_sites` | One row per tenant website: `org_id`, unique `slug`, optional `custom_domain`, `theme`, `content` JSONB, `status`, `is_verified` |
| `ts_site_revisions` | Immutable content history, `(site_id, revision_no)` unique |
| `ts_publish_queue` | Review queue: `QUEUED` → `APPROVED` / `REJECTED` |

Billing is **not** duplicated here. `subscription_plans` and `organization_subscriptions`
(migration 0013) are reused; this migration only adds `price_quarterly`.

Site `status`: `DRAFT` → `PENDING_REVIEW` → `PUBLISHED`, or `SUSPENDED` by the operator.

## Endpoints

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/api/v1/tenant-sites/public/sites/:slug` | none | Published sites only; 404 otherwise |
| GET | `/api/v1/tenant-sites/console/site` | JWT | Own site only; `org_id` from the token |
| PUT | `/api/v1/tenant-sites/console/site` | JWT | Updates draft, writes a revision |
| POST | `/api/v1/tenant-sites/console/site/publish` | JWT | Runs the publish gate, enqueues review |
| GET | `/api/v1/tenant-sites/ops/queue?state=QUEUED` | Superadmin | Review queue |
| POST | `/api/v1/tenant-sites/ops/queue/:id/decide` | Superadmin | `{ decision: "APPROVE" \| "REJECT", notes }` |

Tenant isolation rule: `org_id` is read from the verified JWT only. A body or header
value is never trusted, and every query carries `org_id` in its `WHERE`.

## Publish gate

`evaluatePublishGate()` in `tenant-sites.controller.ts`, checked in this order:

1. `SUSPENDED` → blocked (`SITE_SUSPENDED`), regardless of plan.
2. `is_verified = false` → blocked (`SITE_NOT_VERIFIED`).
3. No active subscription row with `module_scope IN ('TENANT_SITES','ALL_IN_ONE')`
   → `SUBSCRIPTION_REQUIRED`.
4. Plan feature `tenant_site_publish !== true` → `UPGRADE_REQUIRED`.
5. Otherwise allowed, and the site enters the review queue.

Covered by `backend/tests/test-tenant-sites-core.ts` (no database needed).

## Extraction trigger

This module stays inside `core-api` on one PostgreSQL. Split it out only when one of
these is actually true:

1. The product needs a deploy cadence independent of `core-api`.
2. Public renderer read load starts dominating the shared database.
3. The product is sold or licensed separately and its data must be portable.

Until then, one API, one database, prefixed tables.

## Not in this PR

Renderer and themes (PR-2), practitioner console UI and Razorpay subscription checkout
(PR-3), ops UI and moderation tooling (PR-4). `subscriptions` has no Razorpay wiring
today — subscription capture is new work in PR-3, not a reuse of the portal payment path.

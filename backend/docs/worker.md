# Async Heavy Compute Worker Pipeline Documentation

**Modules:** `/api/v1/jobs` (Node.js Core) & `/internal/jobs/dispatch` (Python FastAPI on Port 8000)  
**Brand:** NASVEN  
**Security:** Secured via `INTERNAL_WORKER_SECRET` header validation (`X-Internal-Secret`)  
**Storage Integration:** In-Built Dedicated VPS Dual-Zone Vault (`/var/nasven/storage`)  
**Status (`Rule 06 §4.5`, 2026-12-26):** `IMPLEMENTED` — `/api/v1/jobs` and `backend/services/heavy-worker/app/main.py` exist with tests in `backend/tests/test-heavy-worker-pipeline.ts` and `backend/tests/test-job-dispatch.ts`; live VPS worker health is not certified by this document.

---

## 1. Architectural Pipeline
1. **Zero Node.js Event Loop Blocking:** Node.js Core API offloads all CPU-heavy tasks (PDF rendering, OCR extraction, bulk CSV/Excel ingestion, deep Vedic calculations) to the Python 3.11+ FastAPI Heavy Worker.
2. **Atomic Dispatch (`POST /api/v1/jobs/dispatch`):**
   - Every producer (this route and the paid `POST /api/v1/astrology/reports/deep`) calls the one shared `createReportJob()` (`modules/jobs/jobs.create.ts`). It verifies payment for `ASTROLOGY_*` types (`requireDeepReportAccess`), resolves the caller's tenant (`resolveReportTenant`), sets `ownerUserId` from the verified caller and forces `isPublicReport: false` (client owner/public flags in any spelling are dropped), then counts the quota and inserts the PostgreSQL `system_jobs` row (`status: 'PENDING'`) in ONE transaction behind `pg_advisory_xact_lock` per organization, so concurrent requests cannot exceed a limit. `grep 'INSERT INTO system_jobs' backend/services/core-api/src` must show only `jobs.create.ts`.
   - The generic route accepts only the normalised allowlist `PDF_INVOICE`, `PDF_REPORT`, `BULK_IMPORT`, `OCR_EXTRACT` (NFKC, trimmed, case-folded). Astrology/paid types in any spelling answer `400 VALIDATION_FAILED`; even if that list regressed, `createReportJob()` still demands payment for them.
   - After COMMIT, Node.js fires an asynchronous, non-blocking HTTP request to the Python FastAPI worker (`POST http://127.0.0.1:8000/internal/jobs/dispatch`).
   - Node.js returns `HTTP 202 Accepted` immediately with the unique `jobId` and `statusEndpoint`.
3. **Background Execution:**
   - The Python FastAPI worker validates `X-Internal-Secret` and adds the task to `BackgroundTasks`.
   - The task runs independently with multi-worker concurrency.
4. **Internal Webhook Callback (`POST /api/v1/jobs/internal/callback`):**
   - Upon task completion or failure, the Python worker sends a authenticated callback to Node.js Core API.
   - Node.js updates PostgreSQL `system_jobs` to `status: 'COMPLETED'` or `FAILED`, recording `result`, `output_file_id`, and `error_message`.
5. **Live Polling & Inspection (`GET /api/v1/jobs/:job_id` & `GET /api/v1/jobs`):**
   - A job belongs to its owner (`payload.ownerUserId`), not to the organization. Only the owner (an active member of the job's organization) can list or read it; a same-org peer, another org, a revoked member, a token without an organization and legacy ownerless jobs get `404` (status) or an empty list. The one exception is a DB-verified superadmin. Responses are a minimal DTO without payload, result, error text or birth data.

---

## 2. API Endpoints

### 2.1 Dispatch Heavy Job (`POST /api/v1/jobs/dispatch`)

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/jobs/dispatch \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "jobType": "PDF_INVOICE",
    "payload": {
      "invoiceId": "INV-2026-0001",
      "customerName": "Shri Ram Infotech Solutions",
      "totalAmount": 70800.00
    }
  }'
```

**Success Response (HTTP 202 Accepted):**
```json
{
  "success": true,
  "message": "Job dispatched to background worker pipeline",
  "data": {
    "jobId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "status": "PENDING",
    "statusEndpoint": "/api/v1/jobs/f47ac10b-58cc-4372-a567-0e02b2c3d479"
  }
}
```

---

### 2.2 Check Job Status (`GET /api/v1/jobs/:job_id`)

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/jobs/f47ac10b-58cc-4372-a567-0e02b2c3d479 \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

**Success Response (HTTP 200 OK):** minimal DTO (owner only; `404` for anyone else)
```json
{
  "success": true,
  "data": {
    "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "type": "PDF_INVOICE",
    "status": "COMPLETED",
    "createdAt": "2026-11-06T02:28:11.000Z",
    "updatedAt": "2026-11-06T02:28:12.000Z",
    "outputFileId": null
  }
}
```

`outputFileId` is returned only to the job's owner (a superadmin viewing another user's job gets `null`). `payload`, `result`, `error_message` and `org_id` are no longer returned. Download via the storage routes.

---

### 2.3 List My Jobs (`GET /api/v1/jobs`)

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/jobs \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

**Success Response (HTTP 200 OK):** the caller's own jobs (up to 50; a superadmin sees up to 100 of all jobs), same DTO as 2.2
```json
{
  "success": true,
  "total": 1,
  "data": [
    {
      "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
      "type": "PDF_INVOICE",
      "status": "COMPLETED",
      "createdAt": "2026-11-06T02:28:11.000Z",
      "updatedAt": "2026-11-06T02:28:12.000Z",
      "outputFileId": null
    }
  ]
}
```

**API change classification (Rule 27):** routes and methods are unchanged, but the response of `GET /api/v1/jobs` and `GET /api/v1/jobs/:job_id` loses `payload`, `result`, `error_message`, `org_id` and renames `job_type`/`created_at`/`output_file_id` to `type`/`createdAt`/`outputFileId`, and peers in the same organization no longer see each other's jobs. This is a security fix for PII exposure (birth details and private report links). One in-repo consumer exists: the admin jobs telemetry view (`frontend/apps/admin/lib/system-telemetry-api.ts` `listJobs`, `components/admin/views/jobs-telemetry-view.tsx`) still reads `job_type` and `error_message`, so it needs a follow-up change to the new DTO; no mobile or SDK consumer exists. By the Rule 27 table this is response-semantics change, so the PR needs a Director decision on the classification; it is not claimed as `compatible` or `internal` here.

---

### 2.4 Internal Worker Claim and Callback

*Invoked strictly by the Python Heavy Worker. Both calls are authenticated (section 4.1). The claim comes first; the callback must carry the claim's token and attempt.*

**Claim (`POST /api/v1/jobs/internal/claim`)**, body `{"jobId": "<uuid>"}`. Answers `{"success": true, "state": "CLAIMED", "claimToken": "<64 hex>", "attempt": 1, "leaseSeconds": 300}`, or `state` `COMPLETED` / `FAILED` / `NOT_FOUND` (HTTP 200, the worker skips the job), or HTTP 409 `LEASE_HELD` (another attempt is running, the worker answers 503 so the queue retries).

**Release (`POST /api/v1/jobs/internal/release`)**, body `{"jobId": "<uuid>", "claimToken": "<64 hex>", "attempt": 1}`, same authentication as the callback. The worker calls it before answering 503 (object upload failed, or the callback was not delivered). Core clears `claim_token` and `lease_expires_at` of a `PENDING` job whose token and attempt match, so the queue's next delivery (10 s, 20 s) claims at once instead of meeting `LEASE_HELD` for 300 s. Answers `{"success": true, "released": true|false}`; `false` means the claim was already replaced or the job is final. The cleared token also fences out a late callback of the releasing attempt.

**Callback (`POST /api/v1/jobs/internal/callback`)**

```json
{
  "jobId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "status": "COMPLETED",
  "claimToken": "<token from the claim>",
  "attempt": 1,
  "result": {
    "file_name": "invoice_INV-1_f47ac10b-58cc-4372-a567-0e02b2c3d479_a1.pdf",
    "file_size": 2840,
    "sha256": "<64 hex, SHA-256 of the uploaded PDF>",
    "storage_key": "private/invoices/invoice_INV-1_f47ac10b-58cc-4372-a567-0e02b2c3d479_a1.pdf"
  },
  "outputFileId": null,
  "errorMessage": null
}
```

Success: HTTP 200 `{"success": true, "message": "Job status updated", "data": {...}}`. Rejections: 400 `STORAGE_KEY_REJECTED`, `FILE_NAME_MISMATCH`, `CHECKSUM_REQUIRED`, `SIZE_REQUIRED`; 409 `STALE_CLAIM`, `CHECKSUM_MISMATCH`; 401/403/503 for authentication (4.1).

---

## 3. Supported Job Types
| Job Type | Description | Output |
|---|---|---|
| `PDF_INVOICE` | GST Tax Invoice PDF generation | PDF file written to `/var/nasven/storage/private/invoices/` |
| `PDF_REPORT` | Custom Financial / Academic report | Branded PDF file |
| `BULK_IMPORT` | Bulk CSV/Excel student/contact ingestion | Summary statistics & validation error report |
| `OCR_EXTRACT` | Document and receipt optical character recognition | Extracted JSON text and confidence scores |
| `ASTROLOGY_DEEP_REPORT` | 50+ page comprehensive Vedic Horoscope | Detailed Mahadasha, transit, and gemstone payload |


## 4. Callback replay, claim and fencing

Each delivery first claims the job (`jobs.claim.ts`): one atomic UPDATE takes
the claim only while the job is `PENDING` and has no live lease (300 s), stores a
random fencing token, and bumps `attempt` (migration 0112). The attempt is part of
the output object key (`..._a<attempt>.pdf`), so an attempt never writes the key
of another one. A `COMPLETED` or `FAILED` job is never claimed, so a duplicate
or late delivery renders and uploads nothing. A crashed attempt is replaced when
its lease expires; the old token is then stale.

The callback (`jobs.callback.ts`, `jobs.callback-guard.ts`) locks the job row and
then: rejects a token or attempt that differs from the row (409 `STALE_CLAIM`,
also for a job already `COMPLETED`); treats `COMPLETED` as terminal (the same
callback again returns the stored row, another checksum is 409
`CHECKSUM_MISMATCH`); lets `FAILED` become `COMPLETED` only with the valid token;
requires `storage_key` to be exactly the key this job and attempt would produce
(`private/astrology_reports/horoscope_<jobId>_a<n>.pdf` or
`private/invoices/invoice_<id>_<jobId>_a<n>.pdf`, public zone only when the server
marked the report public), `file_name` equal to its last segment, and a 64-hex
`sha256` and positive `file_size`, which are recorded in `system_jobs.output_sha256`
and `output_size`. Media is registered once, in the same transaction. The
reconciler clears the token and bumps the attempt, so a late callback after the
sweep is rejected, and it skips jobs whose lease is still live. An `outputFileId`
from the worker is accepted only after the same `storage_key`, `file_name`, `sha256`
and `file_size` checks, and only when that media row is in the job's organization,
uploaded by the job's `ownerUserId` and stored under that same `storage_key`.
`sha256` and `file_size` are worker-attested: Core records what the worker reports
and does not read the object back (a HEAD or ETag comparison is possible later work;
the worker is the only writer of the attempt key, and R2 writes are no-overwrite). A failed database write rolls back the
new media row. No fallback to a global user or default tenant.

The worker (`app/main.py`) claims before it renders, skips on `COMPLETED`,
`FAILED` or unknown, answers 503 when the lease is held or Core cannot be asked,
hashes the PDF before upload, and never overwrites an existing R2 object
(`head_object` first, then upload). Object-store uploads are not atomic with the
callback: an attempt that crashes after the upload leaves an orphan object under
its own attempt key (cleanup is later work).

`BULK_IMPORT` and `OCR_EXTRACT` are not idempotent. With
`JOB_DISPATCH_MODE=cloud-tasks` Core refuses them (400 `JOB_TYPE_NOT_QUEUEABLE`) and
the worker run endpoint reports them FAILED without running.

### 4.1 Claim and callback authentication

Two independent checks, both required in `iam` mode. With
`JOB_DISPATCH_MODE=cloud-tasks` (`core/config/env.jobs.ts`) `iam` is the only mode:
`JOB_CALLBACK_AUTH=secret` is ignored by Core there, and `core_api_runtime.py` refuses
to render it.

1. Identity: `Authorization: Bearer <Google ID token>` of the worker runtime
   service account, audience = the Core URL, `email_verified`, email equal to
   `JOB_CALLBACK_WORKER_SA`. Verified against Google's JWKS
   (`core/security/google-id-token.ts`; a JWKS outage answers 503 so the worker
   retries; a token with an unknown `kid` refetches the keys once, at most once per
   60 s, so a Google key rotation does not reject valid tokens for up to an hour). Missing `JOB_CALLBACK_AUDIENCE` or `JOB_CALLBACK_WORKER_SA` rejects
   every call.
2. Application proof: `X-Callback-Signature` = hex HMAC-SHA256 of
   `jobId \n claimToken \n sha256(raw body)` keyed with `JOB_CALLBACK_SECRET`
   (falls back to `INTERNAL_WORKER_SECRET` only outside Cloud Tasks mode; the Core
   render requires `JOB_CALLBACK_SECRET` when `JOB_DISPATCH_MODE=cloud-tasks`, and it is in
   the worker's `protected_env`). It binds a request to one job, one
   claim and one body; the key is never sent. The claim call signs with an
   empty token.

`secret` mode (VPS direct path, no Google identity) checks only the signature.
`X-Internal-Secret` is no longer accepted on these two routes. Worker env:
`WORKER_CALLBACK_AUTH` (default `iam` when `WORKER_RUN_AUTH=iam`),
`WORKER_CALLBACK_AUDIENCE` (default `CORE_API_URL`), `JOB_CALLBACK_SECRET`.
The Cloud Scheduler routes (#978) use the same `google-id-token.ts`, so Core has one verifier.

Tests: `test-job-fencing.ts`, `test-job-callback-auth.ts`,
`test-job-callback-owner.ts` (offline); `test-worker-callback-replay.ts` with two
PostgreSQL sessions (claim race, callback race, replay, rollback; CI database
only); worker `test_run_endpoint.py`, `test_pdf_keys.py`, `test_callback_client.py`.

> Superseded in part on 2027-01-02 by "Cloud Tasks dispatch" below, for
> `JOB_DISPATCH_MODE=cloud-tasks` only (not deployed): a durable queue, object
> keys per job for astrology and invoice jobs, owner-based registration and a
> stale-PENDING sweep now exist in code. Still missing: idempotency for bulk
> import and OCR, and a deployed automatic scheduler for the sweep (the job is defined, paused). The direct (VPS)
> path is unchanged: it still accepts background work after HTTP 202 and has
> none of these guarantees. Do not cut over or retire the VPS based on the
> callback test alone.

## Cloud Tasks dispatch (JOB_DISPATCH_MODE)

`JOB_DISPATCH_MODE=direct` (default, also for any unknown value) keeps the VPS
path: Core posts to `/internal/jobs/dispatch` with `X-Internal-Secret`.
`JOB_DISPATCH_MODE=cloud-tasks` makes Core enqueue a Cloud Task named
`job-<jobId>` (REST, metadata-server token; duplicate = 409 = success). The task
carries an OIDC token for `CLOUD_TASKS_INVOKER_SA` and no shared secret, and
calls the worker's synchronous `POST /internal/jobs/run`. The worker then claims and
reports back with signed requests (section 4.1). Core env:
`GCP_PROJECT`, `CLOUD_TASKS_LOCATION`, `CLOUD_TASKS_QUEUE`,
`CLOUD_TASKS_INVOKER_SA`, `CLOUD_TASKS_WORKER_URL` (https). Worker env: `WORKER_RUN_AUTH` (`iam` or `secret`), `WORKER_OIDC_AUDIENCE`, `WORKER_EXPECTED_INVOKER_SA`,
`JOB_TIMEOUT_SECONDS` (below 300).

`/internal/jobs/run` returns 2xx once the outcome (COMPLETED or FAILED) reached
Core, and 503 only when the callback was not delivered, so the queue retries.
Output keys are per job and attempt (section 4), a COMPLETED job is skipped at
the claim, and a committed object is never overwritten. Bulk import and OCR are
not idempotent and are refused in this mode. An object-store upload failure (worker env
`WORKER_REQUIRE_UPLOAD=true`, set on Cloud Run because its disk is ephemeral)
is transient: no callback, 503, the queue retries. Any other execution error is
deterministic: the job is reported FAILED and not retried. The timeout cancels
the wait, not the worker thread, so a timed-out render can still finish in the
background. In `iam` mode the worker verifies the Google ID token in
`Authorization: Bearer` (`app/auth.py`): audience `WORKER_OIDC_AUDIENCE`,
`email_verified`, and `email` equal to `WORKER_EXPECTED_INVOKER_SA` (the Core
runtime account, rendered from the registry). The `X-CloudTasks-*` headers and
`X-Internal-Secret` are not accepted there; Cloud Run IAM `run.invoker` is only
the outer gate. Authentication runs before body validation and a 422 never
echo the input. Core uses `CLOUD_TASKS_WORKER_URL` for the queue target, so
`PYTHON_WORKER_URL` stays the VPS worker (kill switch).

Output owner rule: `payload.ownerUserId` is set by Core from the authenticated
caller (a client value is dropped). It must be an existing user but need not be
a member of the job's org (superadmin dispatch, astrology-auth customers, the
default org). `userId` / `uploadedBy` in a payload are client supplied and must
be members of the job's org. Otherwise the job is FAILED with "Output owner not
resolvable". Media access for an owner outside the org is still decided by the
storage access rules.

Stuck jobs: when every queue attempt fails without a callback the row stays
PENDING. `POST /api/v1/jobs/internal/reconcile` (OIDC, or with explicit `SCHEDULER_AUTH=secret` on a VPS the header `X-Internal-Secret` with `JOB_RECONCILE_SECRET`; body `{"olderThanMinutes": 60}`, at most 1 KB) marks such rows FAILED and clears
their fencing token, so a late callback is rejected. It only touches Cloud Tasks job types that a worker claimed and whose lease ended at least the floor ago (60 minutes by default, `JOB_RECONCILE_MIN_MINUTES`), never a job holding a live lease, and at most 100 rows per call. A row with no claim token (never claimed, or released) is failed only when untouched for the floor plus 120 minutes (180 by default), so a lost task stops counting as active quota. The worker's `INTERNAL_WORKER_SECRET` is never accepted there. The Cloud Scheduler job `nasven-job-reconcile` (every 5 minutes, OIDC) is defined in
`infrastructure/gcp/scheduler-runbook.md` but is created paused and not deployed;
until it is approved and resumed, run the sweep manually. With
`SCHEDULER_AUTH=oidc` the route takes a Google ID token and ignores secrets; an unset or unknown `SCHEDULER_AUTH` denies every call. Re-dispatching a job id inside Cloud Tasks' name
retention window returns 409 and is treated as success without running.

Modes at a glance:

| | `direct` (default) | `cloud-tasks` |
|---|---|---|
| Core calls | `POST {PYTHON_WORKER_URL}/internal/jobs/dispatch` | Cloud Tasks REST, task `job-<jobId>` |
| Auth to worker | `X-Internal-Secret` | Google OIDC as `CLOUD_TASKS_INVOKER_SA` (Cloud Run IAM, then verified in the worker) |
| Worker runs | `BackgroundTasks` after 202 | inside the request, then callback |
| Retries | Core retries wake-up 3 times | queue: 3 attempts, 10 s to 60 s backoff |

`JOB_DISPATCH_MODE`, `GCP_PROJECT`, `CLOUD_TASKS_LOCATION`, `CLOUD_TASKS_QUEUE`
and `CLOUD_TASKS_INVOKER_SA` are optional Core variables (registry:
`infrastructure/gcp/core-api-runtime.json`). API compatibility: internal (no
public route, request or response changed). Deploy, verification, kill switch
order and removal: `infrastructure/gcp/heavy-worker-runbook.md`.

Rollback: unset `JOB_DISPATCH_MODE` (or set `direct`), pause the queue, or
empty `PYTHON_WORKER_URL` (jobs then fail safely).

Offline tests: `backend/tests/test-job-dispatch-cloud-tasks.ts`,
`backend/tests/test-job-callback-owner.ts`,
`backend/tests/test-job-owner-payload-reconcile.ts`,
`backend/services/heavy-worker/tests/test_run_endpoint.py`,
`backend/services/heavy-worker/tests/test_pdf_keys.py`.

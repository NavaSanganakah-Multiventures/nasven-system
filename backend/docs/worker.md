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
   - Node.js inserts the initial job record into PostgreSQL `system_jobs` (`status: 'PENDING'`).
   - Node.js fires an asynchronous, non-blocking HTTP request to the Python FastAPI worker (`POST http://127.0.0.1:8000/internal/jobs/dispatch`).
   - Node.js returns `HTTP 202 Accepted` immediately with the unique `jobId` and `statusEndpoint`.
3. **Background Execution:**
   - The Python FastAPI worker validates `X-Internal-Secret` and adds the task to `BackgroundTasks`.
   - The task runs independently with multi-worker concurrency.
4. **Internal Webhook Callback (`POST /api/v1/jobs/internal/callback`):**
   - Upon task completion or failure, the Python worker sends a authenticated callback to Node.js Core API.
   - Node.js updates PostgreSQL `system_jobs` to `status: 'COMPLETED'` or `FAILED`, recording `result`, `output_file_id`, and `error_message`.
5. **Live Polling & Inspection (`GET /api/v1/jobs/:job_id` & `GET /api/v1/jobs`):**
   - Authorized clients can poll job progress or list past jobs for their tenant organization.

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

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "org_id": "0df0c883-9336-4d2c-8069-42b7cf53f18b",
    "job_type": "PDF_INVOICE",
    "status": "COMPLETED",
    "output_file_id": null,
    "payload": {
      "invoiceId": "INV-2026-0001",
      "customerName": "Shri Ram Infotech Solutions",
      "totalAmount": 70800.00
    },
    "result": {
      "file_path": "/var/nasven/storage/private/invoices/invoice_INV-2026-0001_1762412891.pdf",
      "file_name": "invoice_INV-2026-0001_1762412891.pdf",
      "file_size": 2840,
      "invoice_id": "INV-2026-0001",
      "customer_name": "Shri Ram Infotech Solutions"
    },
    "error_message": null,
    "created_at": "2026-11-06T02:28:11.000Z",
    "updated_at": "2026-11-06T02:28:12.000Z"
  }
}
```

---

### 2.3 List Organization Jobs (`GET /api/v1/jobs`)

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/jobs \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "total": 1,
  "data": [
    {
      "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
      "org_id": "0df0c883-9336-4d2c-8069-42b7cf53f18b",
      "job_type": "PDF_INVOICE",
      "status": "COMPLETED",
      "created_at": "2026-11-06T02:28:11.000Z"
    }
  ]
}
```

---

### 2.4 Internal Worker Callback (`POST /api/v1/jobs/internal/callback`)

*Invoked strictly by Python Heavy Worker with `X-Internal-Secret`.*

**Request Payload:**
```json
{
  "jobId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "status": "COMPLETED",
  "result": {
    "file_path": "/var/nasven/storage/private/invoices/invoice_INV-2026-0001_1762412891.pdf",
    "file_size": 2840
  },
  "outputFileId": null,
  "errorMessage": null
}
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Job status updated",
  "data": { "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "status": "COMPLETED" }
}
```

---

## 3. Supported Job Types
| Job Type | Description | Output |
|---|---|---|
| `PDF_INVOICE` | GST Tax Invoice PDF generation | PDF file written to `/var/nasven/storage/private/invoices/` |
| `PDF_REPORT` | Custom Financial / Academic report | Branded PDF file |
| `BULK_IMPORT` | Bulk CSV/Excel student/contact ingestion | Summary statistics & validation error report |
| `OCR_EXTRACT` | Document and receipt optical character recognition | Extracted JSON text and confidence scores |
| `ASTROLOGY_DEEP_REPORT` | 50+ page comprehensive Vedic Horoscope | Detailed Mahadasha, transit, and gemstone payload |


## 4. Callback replay and stateless migration gates

The internal callback retains its request/response format and authentication.
It locks the existing system_jobs row and transactionally registers media and
updates the result. Unknown jobs cannot create orphan media. Duplicate or late
callbacks after COMPLETED return the original record; a FAILED job can still
reconcile a later successful completion. A failed database write rolls back
the new media row. Output-file references must belong to the job organization;
a generated file can only be indexed for a member of that organization. No
fallback to a global user or default tenant.

Test: two disposable PostgreSQL sessions race callbacks, replay after lost
acknowledgement, reject cross-tenant output references and verify rollback
on failed result update. No production callback or actual file upload.

> Superseded in part on 2027-01-02 by "Cloud Tasks dispatch" below, for
> `JOB_DISPATCH_MODE=cloud-tasks` only (not deployed): a durable queue, object
> keys per job for astrology and invoice jobs, owner-based registration and a
> stale-PENDING sweep now exist in code. Still missing: idempotency for bulk
> import and OCR, and any automatic scheduler for the sweep. The direct (VPS)
> path is unchanged: it still accepts background work after HTTP 202 and has
> none of these guarantees. Do not cut over or retire the VPS based on the
> callback test alone.

## Cloud Tasks dispatch (JOB_DISPATCH_MODE)

`JOB_DISPATCH_MODE=direct` (default, also for any unknown value) keeps the VPS
path: Core posts to `/internal/jobs/dispatch` with `X-Internal-Secret`.
`JOB_DISPATCH_MODE=cloud-tasks` makes Core enqueue a Cloud Task named
`job-<jobId>` (REST, metadata-server token; duplicate = 409 = success). The task
carries an OIDC token for `CLOUD_TASKS_INVOKER_SA` and no shared secret, and
calls the worker's synchronous `POST /internal/jobs/run`. Core env:
`GCP_PROJECT`, `CLOUD_TASKS_LOCATION`, `CLOUD_TASKS_QUEUE`,
`CLOUD_TASKS_INVOKER_SA`, `CLOUD_TASKS_WORKER_URL` (https). Worker env: `WORKER_RUN_AUTH` (`iam` or `secret`), `WORKER_OIDC_AUDIENCE`, `WORKER_EXPECTED_INVOKER_SA`,
`JOB_TIMEOUT_SECONDS` (below 300).

`/internal/jobs/run` returns 2xx once the outcome (COMPLETED or FAILED) reached
Core, and 503 only when the callback was not delivered, so the queue retries.
Astrology and invoice output keys are per job (no timestamp), so a retry
overwrites the same object and Core ignores callbacks after COMPLETED. Bulk
import and OCR are not idempotent. An object-store upload failure (worker env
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
PENDING. `POST /api/v1/jobs/internal/reconcile` (header `X-Internal-Secret`,
body `{"olderThanMinutes": 30}`, minimum 15) marks such rows FAILED; a late
successful callback can still complete them. No scheduler is provisioned; run it
manually or attach one later. Re-dispatching a job id inside Cloud Tasks' name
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

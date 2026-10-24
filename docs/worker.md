# Async Heavy Compute Worker Pipeline Documentation

**Modules:** `/api/v1/jobs` (Node.js Core) & `/internal/jobs/dispatch` (Python FastAPI)  
**Brand:** NASVEN  
**Security:** Secured via `INTERNAL_WORKER_SECRET` header validation

---

## 1. Architectural Pipeline
1. Node.js Core API never executes CPU-heavy operations (PDF generation, OCR, bulk Excel/CSV, AI).
2. Client sends request to `POST /api/v1/jobs/dispatch`.
3. Node.js inserts a job in `system_jobs` (`status: 'PENDING'`), fires an asynchronous non-blocking HTTP call to Python FastAPI, and immediately returns `HTTP 202 Accepted` to the client.
4. Python FastAPI processes the background task, uploads the resulting file via the Storage Adapter, and notifies Node.js via `POST /api/v1/jobs/internal/callback`.
5. Node.js updates PostgreSQL job status to `'COMPLETED'` and broadcasts live status to client WebSockets.

---

## 2. API Endpoints

### 2.1 Dispatch Heavy Job (`POST /api/v1/jobs/dispatch`)

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/jobs/dispatch \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01" \
  -H "Content-Type: application/json" \
  -d '{
    "jobType": "PDF_INVOICE",
    "payload": {
      "invoiceId": "inv_1729780300_44f",
      "template": "gst_formal_v2"
    }
  }'
```

**Success Response (HTTP 202 Accepted):**
```json
{
  "success": true,
  "message": "Job dispatched to background worker pipeline",
  "data": {
    "jobId": "job_1729780500_8fa",
    "status": "PENDING",
    "statusEndpoint": "/api/v1/jobs/job_1729780500_8fa"
  }
}
```

---

### 2.2 Check Job Status (`GET /api/v1/jobs/:job_id`)

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/jobs/job_1729780500_8fa \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "job_1729780500_8fa",
    "orgId": "org_48ae92fc01",
    "jobType": "PDF_INVOICE",
    "status": "COMPLETED",
    "outputFileId": "file_1729780502_output",
    "result": {
      "processedAt": "2026-10-24T17:25:02Z",
      "summary": "Successfully completed PDF_INVOICE"
    }
  }
}
```

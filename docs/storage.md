# Unified Storage Adapter & Media Proxy Documentation

**Module:** `/api/v1/storage`  
**Brand:** NASVEN  
**Architecture:** Zero-Lock-In Storage Adapter (Zoho Catalyst File Store -> Linux VPS Local Disk)

---

## 1. Storage Isolation Principle
* Module business logic never invokes Zoho Catalyst SDKs directly.
* All uploads and downloads route via `src/core/adapters/storage.adapter.ts`.
* Controlled strictly via `.env` variable `STORAGE_DRIVER` (`catalyst_filestore` vs `local_disk`).
* Direct vendor URLs are never exposed to frontends; files stream exclusively through the secure proxy:
  `/api/v1/storage/files/:file_id`

---

## 2. API Endpoints

### 2.1 File Upload (`POST /api/v1/storage/upload`)
Uploads a binary file, saves to configured driver vault, and registers metadata in PostgreSQL `media_files`.

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/storage/upload \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "x-org-id: org_48ae92fc01" \
  -F "file=@invoice_receipt.pdf;type=application/pdf"
```

**Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "file_1729780000_a8bc12",
    "orgId": "org_48ae92fc01",
    "uploadedBy": "usr_99bf21ab45",
    "fileName": "invoice_receipt.pdf",
    "fileSize": 142050,
    "mimeType": "application/pdf",
    "storageDriver": "local_disk",
    "storageKey": "org_48ae92fc01/1729780000_invoice_receipt.pdf",
    "proxyUrl": "/api/v1/storage/files/file_1729780000_a8bc12",
    "createdAt": "2026-10-24T17:00:00.000Z"
  }
}
```

---

### 2.2 Secure File Proxy (`GET /api/v1/storage/files/:file_id`)
Streams the binary file directly with proper `Content-Type` and `Content-Disposition` headers.

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/storage/files/file_1729780000_a8bc12 \
  -o downloaded_file.pdf
```

---

### 2.3 Delete File (`DELETE /api/v1/storage/files/:file_id`)
Removes file binary from storage vault and deletes corresponding record.

**cURL Request:**
```bash
curl -X DELETE https://api.nasven.com/api/v1/storage/files/file_1729780000_a8bc12 \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

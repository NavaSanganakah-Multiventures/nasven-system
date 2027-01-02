# Unified Storage Adapter & Media Proxy Documentation

**Module:** `/api/v1/storage`  
**Brand:** NASVEN  
**Status:** **IMPLEMENTED** in the repository; production R2 configuration is not verified by this document.
**Architecture:** portable storage adapter — local VPS disk by default, optional Cloudflare R2.

## 1. Storage isolation and driver contract

- Storage module operations use `backend/services/core-api/src/core/adapters/storage.adapter.ts` and its driver interface.
- For the active Node VPS runtime, `STORAGE_DRIVER=local` is the default; `STORAGE_DRIVER=r2` selects the implemented R2 adapter when appropriately configured. The retired Workers runtime has a separate R2 adapter for portability. These are code-supported options, not a claim that R2 serves production media.
- Metadata driver values are `vps_local_disk` and `cloudflare_r2`, distinct from the configuration values.
- Local storage uses `STORAGE_VAULT_PATH`. Private files stream through the authenticated API. Public files can stream through the API or use an R2 public URL when configured; private files do not receive a public URL.
- The production topology is governed by repository Rules 00, 05 and 18.

## 2. API endpoints

### 2.1 File upload (`POST /api/v1/storage/upload`)

Requires authentication. Upload a multipart binary field named `file` and optionally `isPublic` (defaults to false). The maximum file size is 25 MiB. Metadata is stored in PostgreSQL `media_files`; the content type is determined from the uploaded bytes.

**Request example:**

```bash
curl -X POST https://api.nasven.com/api/v1/storage/upload \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -F "file=@invoice_receipt.pdf;type=application/pdf" \
  -F "isPublic=false"
```

**Success response (HTTP 201, illustrative metadata):**

```json
{
  "success": true,
  "data": {
    "id": "00000000-0000-4000-8000-000000000001",
    "org_id": "<organization-id>",
    "file_name": "invoice_receipt.pdf",
    "file_size": 142050,
    "mime_type": "application/pdf",
    "storage_driver": "vps_local_disk",
    "storage_key": "private/<organization-id>/1729780000_invoice_receipt.pdf",
    "is_public": false,
    "created_at": "2026-10-24T17:00:00.000Z",
    "isPublic": false,
    "url": "/api/v1/storage/files/00000000-0000-4000-8000-000000000001",
    "accessType": "AUTH_RESTRICTED_VAULT"
  }
}
```

The client should consume the returned `url`, not construct a vendor URL. For public uploads, `accessType` is `PUBLIC_STREAM`; the URL is the public API route or an appropriately configured direct public URL.

### 2.2 Public media (`GET /api/v1/storage/public/:file_id`)

Public-only endpoint; streams the stored bytes or redirects to a configured R2 public URL. Use publicly designated assets only.

### 2.3 Private media (`GET /api/v1/storage/files/:file_id`)

Requires authentication. Access is limited to the file's uploader/owner, an OWNER or ADMIN of the file's organization, or a database-verified superadmin. Membership and role are read from an active `organization_members` row for the file's organization, never from the JWT (the token's org may differ for a multi-org user), and the superadmin claim is re-checked against `users.is_superadmin`. A demoted or removed user, including the uploader, loses access at once instead of at token expiry. A `file_id` that is not a UUID returns `404 NOT_FOUND` before any database query. Another ordinary member of the same organization receives `403 UNAUTHORIZED_ACCESS`, as does any user of another organization. A record without `uploaded_by` is never organization-wide: only OWNER/ADMIN/superadmin reach it. Streams the binary with content headers.

```bash
curl -H "Authorization: Bearer <ACCESS_TOKEN>" \
  https://api.nasven.com/api/v1/storage/files/00000000-0000-4000-8000-000000000001 \
  -o downloaded_file.pdf
```

### 2.4 Delete file (`DELETE /api/v1/storage/files/:file_id`)

Requires authentication and the same policy as private download (owner, organization OWNER/ADMIN verified in the database, or database-verified superadmin; a non-UUID `file_id` returns `404 NOT_FOUND`). The controller invokes the configured vault adapter and removes the metadata record.

## 3. Repository evidence

- Driver selection and output types: `backend/services/core-api/src/core/adapters/storage/index.ts`.
- Route and response contract: `backend/services/core-api/src/modules/storage/storage.routes.ts` and `storage.controller.ts` in the same module.
- Policy: `storage.access.ts`; tests: `backend/tests/test-storage-private-access.ts`. Existing `backend/tests/test-security-storage-and-subscriptions.ts` covers the local adapter and public media handling; it does not certify live deployments or R2 configuration.

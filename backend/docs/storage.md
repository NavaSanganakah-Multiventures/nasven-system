# Unified Storage Adapter & Media Proxy Documentation

**Module:** `/api/v1/storage`  
**Brand:** NASVEN  
**Status:** **IMPLEMENTED** in the repository; production R2 configuration is not verified by this document.
**Architecture:** portable storage adapter — local VPS disk by default, optional Cloudflare R2.

## 1. Storage isolation and driver contract

- Storage module operations use `backend/services/core-api/src/core/adapters/storage.adapter.ts` and its driver interface.
- For the active Node VPS runtime, `STORAGE_DRIVER=local` is the default; `STORAGE_DRIVER=r2` selects the implemented R2 adapter when appropriately configured. The retired Workers runtime has a separate R2 adapter for portability. These are code-supported options, not a claim that R2 serves production media.
- Metadata driver values are `vps_local_disk` and `cloudflare_r2`, distinct from the configuration values.
- Local storage uses `STORAGE_VAULT_PATH`. With `STORAGE_DRIVER=local`, private files stream through the authenticated API. With `STORAGE_DRIVER=r2` they are never proxied: the API redirects to a short-lived presigned URL (section 4). Public files can stream through the API or use an R2 public URL when configured; private files do not receive a public URL.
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

Requires authentication. Access is limited to the file's uploader/owner, an OWNER or ADMIN of the file's organization, or a database-verified superadmin. Membership and role are read from an active `organization_members` row for the file's organization, never from the JWT (the token's org may differ for a multi-org user), and the superadmin claim is re-checked against `users.is_superadmin`. A demoted or removed user, including the uploader, loses access at once instead of at token expiry. A `file_id` that is not a UUID returns `404 NOT_FOUND` before any database query. Another ordinary member of the same organization receives `403 UNAUTHORIZED_ACCESS`, as does any user of another organization. A record without `uploaded_by` is never organization-wide: only OWNER/ADMIN/superadmin reach it.

After the policy passes, the response depends on the driver:

- `STORAGE_DRIVER=r2`: `302` to a presigned GET on the private bucket (lifetime at most 5 minutes, `response-content-disposition` and `response-content-type` set from the record, `Cache-Control: private, no-store`). `?redirect=0` returns `200 {"success":true,"data":{"url","expires_at"}}` instead. A record with `is_public=true` redirects to its permanent public URL. The API does not fetch or forward the bytes, and the presigned URL is never logged. A denied request gets `403`/`404` and no URL.
- `STORAGE_DRIVER=local` (VPS): streams the binary with content headers, as before.

Rule 27 classification: compatible. Only the R2 driver changes (`200` body to `302`), no in-repo client reads this route, and HTTP clients follow the redirect. Clients that send an `Authorization` header must not forward it to the R2 host (standard redirect behavior drops it across origins).

```bash
curl -H "Authorization: Bearer <ACCESS_TOKEN>" \
  https://api.nasven.com/api/v1/storage/files/00000000-0000-4000-8000-000000000001 \
  -o downloaded_file.pdf
```

### 2.4 Delete file (`DELETE /api/v1/storage/files/:file_id`)

Requires authentication and the same policy as private download (owner, organization OWNER/ADMIN verified in the database, or database-verified superadmin; a non-UUID `file_id` returns `404 NOT_FOUND`). The controller invokes the configured vault adapter and removes the metadata record.

## 3. Public uploads without a public bucket

With `STORAGE_DRIVER=r2` and no `R2_PUBLIC_BUCKET`, `POST /upload` with `isPublic=true` returns `503 PUBLIC_STORAGE_UNAVAILABLE` and stores nothing. Private uploads are unaffected. There is no fallback to the private bucket.

## 4. Two R2 buckets

| Zone | Key prefix | Bucket | Read path |
| --- | --- | --- | --- |
| public | `public/` | `R2_PUBLIC_BUCKET` | permanent link `R2_PUBLIC_BASE_URL/<storage_key>` (custom domain of this bucket only) |
| private | everything else (`private/`) | `R2_BUCKET` | owner check, then presigned GET (at most 5 minutes) |

`media_files.storage_key` keeps its zone prefix, so rows written before the split stay valid. The bucket is derived from the key prefix on every write, read and delete.

- `R2_PUBLIC_BUCKET` must differ from `R2_BUCKET`. `R2_PUBLIC_BASE_URL` requires `R2_PUBLIC_BUCKET` (Cloud Run registry validation).
- Private bucket: no custom domain, r2.dev disabled. Public bucket: only its custom domain, r2.dev disabled.
- API token: Object Read & Write on these two buckets only.
- Browser `fetch` of a presigned URL needs a CORS rule on the private bucket (`GET`, origins from `ALLOWED_ORIGINS`). Opening the link in a new tab does not.
- `R2_SINGLE_BUCKET_TRANSITIONAL=true` (VPS only, refused by the Cloud Run preflight) sends `public/` keys to `R2_BUCKET`, the old single-bucket layout. Use it only while an existing single-bucket VPS deployment is being moved, then unset it. Public objects in a bucket that also serves `private/` are exposed if public access is enabled on it.
- Heavy worker: `public/` keys go to `R2_PUBLIC_BUCKET`, all others (invoices, private reports) to `R2_BUCKET`. Without a public bucket a public report upload fails and the job fails (`WORKER_REQUIRE_UPLOAD`).
- Making an existing private file public has no API route today. It would need a copy into the public bucket and a new `media_files` row; that is not implemented.

### 4.1 Copying the VPS vault into R2

`infrastructure/scripts/vault-to-r2.py` copies `public/` into the public bucket and `private/` into the private bucket with the same keys. It reads the vault only and deletes nothing.

```bash
# credentials and bucket names come from the environment, never from arguments
export R2_BUCKET=... R2_PUBLIC_BUCKET=... R2_ACCOUNT_ID=... STORAGE_VAULT_PATH=/var/nasven/storage
read -rsp "R2_ACCESS_KEY_ID: " R2_ACCESS_KEY_ID; export R2_ACCESS_KEY_ID; echo
read -rsp "R2_SECRET_ACCESS_KEY: " R2_SECRET_ACCESS_KEY; export R2_SECRET_ACCESS_KEY; echo
python3 infrastructure/scripts/vault-to-r2.py                 # dry run (default, no network), writes the manifest
python3 infrastructure/scripts/vault-to-r2.py --apply         # copy and verify (needs: pip install boto3)
```

The manifest (`vault-to-r2-manifest.json`, mode 0600) lists key, size, sha256, bucket and status. Each copy is verified by downloading the object and comparing sha256. Existing identical objects are skipped, so the run can be repeated. An existing object with different content is reported as `conflict_different_content` and left alone. Exit code 1 means at least one file needs attention.

DB comparison (read-only, no DB credentials on the VPS): run in the Neon console SQL editor

```sql
SELECT storage_key FROM media_files WHERE storage_driver = 'vps_local_disk' ORDER BY storage_key;
```

save the result column to `db_keys.txt` (one key per line), then:

```bash
python3 infrastructure/scripts/vault-to-r2.py --compare-keys db_keys.txt
```

It lists DB rows whose file is not in the vault and vault files with no DB row. After the copy, change `storage_driver` for the copied rows in a separate, reviewed SQL step; this script does not touch the database.

## 5. Repository evidence

- Driver selection and output types: `backend/services/core-api/src/core/adapters/storage/index.ts`.
- Route and response contract: `backend/services/core-api/src/modules/storage/storage.routes.ts` and `storage.controller.ts` in the same module.
- Policy: `storage.access.ts`; tests: `backend/tests/test-storage-private-access.ts`, `backend/tests/test-storage-r2-buckets.ts` (two buckets, presigned GET, fail-closed), `backend/tests/test-vault-to-r2.py`, `backend/services/heavy-worker/tests/test_r2_buckets.py`. Existing `backend/tests/test-security-storage-and-subscriptions.ts` covers the local adapter and public media handling; it does not certify live deployments or R2 configuration.

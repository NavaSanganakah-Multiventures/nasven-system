# Sovereign Mobile Offline Sync API (`Rule 17`)

**Base URL:** `https://api.nasven.com/api/v1/mobile`  
**Apps Supported:** `astrology_offline` (the legacy non-Vedic `crm_offline` / `books_offline` targets are retired)  
**Status (`Rule 06 §4.5`):** IMPLEMENTED for the Phase D1 backend decoupling — no CRM/Books sync target or auto-link remains. The mobile-app repository rename and `sqlite_sync_queue.dart` cleanup are `PLANNED`.  
**Auth:** Short-lived JWT Access Token (`Authorization: Bearer <token>`) issued via `POST /api/v1/auth/login`  
**Optional Header:** `X-Device-ID: <device-uuid-or-id>` (recorded in `mobile_sync_records` and `sync_audit_logs`)

All responses use the NASVEN JSON envelope:
- Success: `{ "success": true, "data": { ... } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "..." } }`

Organizations are validated against the verified JWT (`user.orgId`) or verified in `organization_members` (returns `403 ORG_FORBIDDEN` on unauthorized org access).

---

## 1. `GET /api/v1/mobile/sync/status`

Returns active record counts, tombstone counts, and recent conflict audits for the bound organization and app.

- **Headers:** `Authorization: Bearer <token>`
- **Query Params:**
  - `app` (optional, default `astrology_offline`)
  - `orgId` (optional, defaults to active JWT `orgId`)
- **Success (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "orgId": "00000000-0000-0000-0000-000000000001",
    "appName": "astrology_offline",
    "totalRecords": 12,
    "activeRecords": 11,
    "deletedTombstones": 1,
    "conflictRecords": 0,
    "recentConflictAudits": []
  }
}
```
- **Errors:** `400 INVALID_APP` | `400 INVALID_ORG_ID` | `401 UNAUTHORIZED` | `403 ORG_FORBIDDEN`

---

## 2. `POST /api/v1/mobile/sync/push`

Pushes up to `100` client-generated `SyncEnvelope` mutations in an atomic PostgreSQL transaction.

- **Headers:**
  - `Authorization: Bearer <token>`
  - `Content-Type: application/json`
  - `X-Device-ID: <uuid>` (recommended for cross-device money collision detection)
- **Request Body:**
```json
{
  "app": "astrology_offline",
  "orgId": "00000000-0000-0000-0000-000000000001",
  "deviceId": "dev-android-01",
  "changes": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "table": "clients",
      "org_id": "00000000-0000-0000-0000-000000000001",
      "created_at": "2026-11-30T04:00:00.000Z",
      "updated_at": "2026-11-30T04:05:00.000Z",
      "sync_status": "PENDING",
      "is_deleted": 0,
      "payload": {
        "name": "राघव शर्मा",
        "dob": "1995-05-15",
        "tob": "10:30:00",
        "place_name": "Ujjain",
        "lat": 23.1765,
        "lon": 75.7885
      }
    }
  ]
}
```
- **Allowed `table` values:** `clients`, `consultations`, `reminders`, `astrologer_profile`. The retired `crm_contacts`, `crm_deals`, and `books_invoices` targets are rejected with `UNSUPPORTED_TABLE`.
- **Conflict & Mesh Rules (Rule 17 §4.3 & §5.1):**
  - **Permanent Deletion:** Once `is_deleted = true`, subsequent non-delete edits never resurrect the record.
  - **Last-Write-Wins (LWW):** Non-money records keep whichever timestamp (`updated_at`) is newer.
  - **Money Guard (`consultations` with `fee_paise > 0`):** Stale updates or cross-device fee changes are rejected (`rejected[]`) and recorded as `CONFLICT_FLAGGED` in `sync_audit_logs`.
  - **No CRM Auto-Link (Phase D1):** Synced `clients` envelopes stay in `mobile_sync_records` only; `crm_contact_id` is left `NULL` and no `crm_contacts` row is written. The legacy nullable column is dropped in Phase D4.
- **Success (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "accepted": ["550e8400-e29b-41d4-a716-446655440000"],
    "rejected": [],
    "serverTime": "2026-11-30T04:05:01.123456Z"
  }
}
```
- **Errors:** `400 INVALID_BODY` | `400 BATCH_TOO_LARGE` | `400 INVALID_APP` | `401 UNAUTHORIZED` | `403 ORG_FORBIDDEN`

---

## 3. `GET /api/v1/mobile/sync/pull`

Fetches remote changes strictly after `since` (server clock cursor) for the authenticated organization.

- **Headers:** `Authorization: Bearer <token>`
- **Query Params:**
  - `app` (optional, default `astrology_offline`)
  - `orgId` (optional, defaults to active JWT `orgId`)
  - `since` (optional ISO-8601 UTC timestamp returned as `serverTime` from prior sync)
  - `limit` (optional integer `1..200`, default `200`)
- **Success (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "changes": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "table": "clients",
        "org_id": "00000000-0000-0000-0000-000000000001",
        "created_at": "2026-11-30T04:00:00.000Z",
        "updated_at": "2026-11-30T04:05:00.000Z",
        "sync_status": "SYNCED",
        "is_deleted": 0,
        "payload": { "name": "राघव शर्मा" }
      }
    ],
    "serverTime": "2026-11-30T04:05:01.123456Z"
  }
}
```
- **Errors:** `400 INVALID_SINCE` | `400 INVALID_APP` | `401 UNAUTHORIZED` | `403 ORG_FORBIDDEN`

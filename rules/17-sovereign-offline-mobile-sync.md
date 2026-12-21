# Rule 17 — Sovereign Offline Mobile Architecture & Sync Protocol (स्वदेशी ऑफ़लाइन मोबाइल एवं संप्रभु सिंक संविधान)

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")

---

## 1. Mobile Repository Standard

1. **Offline release ownership — PARTIAL.** The approved external location
   is the private `NavaSanganakah-Multiventures/nasven-astrology-offline`
   repository. This checkout also contains `flutter/astrology-offline` and a
   Play upload workflow. Before a release, the Director must confirm one
   authoritative source, visibility and upload pipeline. Record the decision
   before moving source or changing publication settings. Keep the other
   pipeline from uploading a second build.
2. **Shared contracts stay in the monorepo (`mobile/`):**
   Reusable sync/API contracts and schema notes that both the app and backend
   need live under `mobile/packages/` (or `backend/docs/mobile*.md`). The backend
   side is `backend/services/core-api/src/modules/mobile`.
3. **New mobile apps default to the monorepo** under `mobile/apps/<app_name>`
   unless the Director approves a separate repository in writing. A separate
   repo must still consume the same `/api/v1/mobile/sync/*` contract and pass
   the same CI gates.

---

## 2. The 100% Offline-First Imperative (Air-Gapped Sovereign Design)

1. **Air-Gap Capability:**
   Every mobile application MUST be completely operational 100% offline from the moment of installation. A working internet connection or server ping is NEVER required for core functions.
2. **Local Sovereign Database (SQLite):**
   All business data, local client registries, calculation engines (e.g. Pure-Dart ephemeris, Swiss Ephemeris data files, Lagna, D1-D9 charts, Vimshottari dasha, Panchang), and cache reside entirely within the local SQLite database on the user's device.
3. **Sub-10ms Local Execution:**
   Creating a client consultation record, generating a horoscope, or drafting a session note executes in memory and local disk in under 10ms with zero network latency or spinner blocks.

---

## 3. Sovereign Cloud Sync Protocol (PLANNED for the offline app)

The offline build keeps sync hidden and has no network permission. The
following contract describes a future sync-enabled build only. It does not
authorize enabling network access in the offline release.

1. **Default Enabled State (`sync_enabled = true`):**
   - By default, Cloud Synchronization is turned **ON** upon application setup.
   - Benefit: Astrologers, consultants, and field personnel enjoy automatic background backup and real-time synchronization with the central NASVEN VPS backend (`https://api.nasven.com/api/v1/*`).
   - When network connectivity is detected, pending local changes automatically push to the server, and remote updates seamlessly merge down to the device.
2. **User Freedom & Absolute Sovereign Air-Gap Toggle (`sync_enabled = false`):**
   - The user retains supreme sovereign ownership of their data.
   - In App Settings, the user MUST be provided an explicit, transparent toggle: **"Cloud Sync / क्लाउड सिंक"**.
   - If the user turns Cloud Sync **OFF**:
     - The network sync subsystem is immediately and strictly locked.
     - **ZERO** background network calls, **ZERO** telemetry, **ZERO** heartbeat pings, **ZERO** analytics packets.
     - The app operates in a strictly isolated, 100% air-gapped sandbox. Data NEVER leaves the physical device unless the user explicitly turns sync back ON.

---

## 4. Bi-Directional Delta Sync & Conflict Resolution Law

1. **Universal Syncable Table Schema:**
   Every local SQLite table participating in synchronization must adhere to the standard envelope:
   ```sql
   id TEXT PRIMARY KEY,               -- UUID v4
   org_id TEXT NOT NULL,              -- Tenant isolation
   created_at TEXT NOT NULL,          -- ISO 8601 UTC
   updated_at TEXT NOT NULL,          -- ISO 8601 UTC
   sync_status TEXT DEFAULT 'PENDING',-- 'PENDING' | 'SYNCED' | 'CONFLICT'
   is_deleted INTEGER DEFAULT 0       -- Soft delete for remote propagation
   ```
2. **Delta Sync Protocol:**
   - Only records with `sync_status = 'PENDING'` or where `updated_at > last_sync_timestamp` are transmitted in sync payloads.
   - Large blobs, Swiss Ephemeris raw binary tables, and device-local UI state are excluded from cloud sync payloads.
3. **Deterministic Conflict Resolution:**
   - Client and server timestamps with monotonic vector sequencing resolve conflicting concurrent edits.
   - Default resolution: **Last-Write-Wins (LWW)** with an immutable audit log record stored in `sync_audit_logs`.
   - Critical financial or chart consultation collisions are flagged as `CONFLICT` and presented to the user in a non-destructive manual resolution drawer.
4. **Encrypted Wire Transit:**
   - Synchronization executes strictly over TLS 1.3 to `https://api.nasven.com`.
   - Authentication uses short-lived JWT access tokens with device UUID fingerprint verification.

---

## 5. Self-Contained Vedic Mobile & Billing Sync (`Phase D1 Decoupling`)

1. **Pure Astrology Consultation & Payment Mesh:**
   - Offline client consultations stored in `astrology_offline` sync solely to dedicated Vedic consultation/client records (`astrology_appointments` / `mobile_sync_records`) and core Razorpay billing tables under `org_id`.
   - Legacy coupling to `crm_contacts`, `crm_deals`, `books_invoices`, the former `crm_repository.dart` (now `consultation_client_repository.dart`), and the former `sqlite_sync_queue.dart` `books_invoices` special-casing was removed in Phase **D1** (`Rule 09 §2.4`). These non-Vedic sync targets MUST NOT be reintroduced; their nullable legacy columns were dropped in Phase D4 by migration `0060`.
2. **Unified Sovereign Identity:**
   - The user logs in with their universal NASVEN account credentials.
   - The mobile application binds to the active `org_id`.
   - If an astrologer switches organizations, local data for each organization is mathematically partitioned by `org_id` within the local SQLite storage.

---

## 6. Device Data Safety (डिवाइस डेटा सुरक्षा — अनिवार्य)

1. **Backups are sealed before they leave the app sandbox.**
   - A backup holds a client's name, date/time of birth and place — the most
     sensitive record the astrologer owns (Rule 02).
   - Every backup is encrypted with **AES-256-GCM** under a key derived from the
     user's passphrase with **PBKDF2-HMAC-SHA256** (per-file random salt, never
     stored). The envelope records only format, KDF, iterations, salt, nonce and
     MAC — no client data in clear text.
   - A wrong passphrase and a tampered file are the same failure: the restore is
     refused loudly, never partially applied.
   - Plaintext `.json` backups written by older builds are **read-only legacy**:
     they may be restored, never produced again.

2. **A chart belongs to the engine build that computed it.**
   - Every stored chart carries `engine_version`; `is_stale` is set when the app
     opens with a different build, and such a chart is recomputed on read.
   - A chart from another build is never displayed as current — the astrologer
     may already have printed and handed that report to a client.
   - An unreadable payload is marked stale as well: no payload is better than a
     wrong one.

3. **The dependency graph is pinned.** `pubspec.lock` is committed for every
   mobile app (an app is not a library), so a build and CI resolve exactly the
   versions that were tested.

4. **Reminders are local alarms, never a push service.**
   - A reminder is scheduled as an on-device notification at 09:00 local on its
     due date; nothing is sent to a server and no third-party push SDK is added.
   - The `reminders` table is the source of truth and the OS alarm queue is only
     a cache of it: the queue is rebuilt from the database on every app start and
     after every change, and re-armed on boot by the plugin's boot receiver.
   - A reminder that is done, undated, malformed or already past is not
     scheduled; a bad row is skipped, never allowed to crash the app.

5. **Sharing is user-initiated and scoped.**
   - A report leaves the device only when the astrologer taps share; there is no
     automatic upload, no background transfer and no third-party SDK.
   - PDFs are rendered by the platform's own print adapter, not by a pure-Dart
     PDF writer — Devanagari shaping is exactly what those get wrong (spike #212).
   - The share sheet is handed a `content://` URI from a FileProvider that
     exposes **only** the report cache directory, never the database or backups.

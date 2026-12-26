# Sovereign Disaster Recovery & Encrypted Backup Specification

**Module:** `/api/v1/system/backups`  
**Brand:** NASVEN  
**Parent Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**RBAC Permissions:** System Superadmin Only (`is_superadmin = true`)  
**Encryption Standard:** OpenSSL AES-256-CBC with PBKDF2 (100,000 Iterations)  
**Off-Site Vault:** Cloudflare R2 / S3-Compatible Object Storage  
**Status (`Rule 06 §4.5`, 2026-12-26):** `PARTIAL` — `/api/v1/system` backup routes and `backend/tests/test-backup-and-disaster-recovery.ts` exist; live restore drills and measured RTO are not certified by this document.  

---

## 1. Architectural & Compliance Protocol
* **Zero Third-Party Vendor Lock-In:** Independent of proprietary platform backup tools. Backups can be restored on ANY dedicated Linux VPS running Ubuntu.
* **Dual-Zone Coverage:** Archives PostgreSQL database (`nasven_db`), Storage Vault (`/var/nasven/storage`), Environment secrets (`.env`), and Cloudflare SSL certificates.
* **Recovery Time Objective (RTO) Target:** Designed to restore the backend Docker Compose stack (`api`, `heavy-worker`, `caddy`, `cloudflared`) and configuration backups; live restore drills and measured RTO are not yet recorded here.

---

## 2. API Endpoints

### 2.1 Get Backup Status
`GET https://api.nasven.com/api/v1/system/backups/status`

**Headers:**
```http
Authorization: Bearer <SUPERADMIN_ACCESS_TOKEN>
```

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "lastBackupAt": "2026-11-06T18:00:00.000Z",
    "lastSnapshotName": "nasven_snapshot_20261106_180000",
    "lastSizeFormatted": "142.5 MB",
    "totalSnapshots": 7,
    "r2Synced": true,
    "status": "COMPLETED"
  }
}
```

---

### 2.2 List Available Backup Snapshots
`GET https://api.nasven.com/api/v1/system/backups`

**Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 1,
    "snapshots": [
      {
        "snapshotName": "nasven_snapshot_20261106_180000",
        "filePath": "/var/nasven/backups/nasven_snapshot_20261106_180000.tar",
        "sizeBytes": 149422080,
        "sizeFormatted": "142.50 MB",
        "createdAt": "2026-11-06T18:00:00.000Z",
        "encryption": "AES-256-CBC"
      }
    ]
  }
}
```

---

### 2.3 Trigger Immediate Backup
`POST https://api.nasven.com/api/v1/system/backups/trigger`

**Success Response (HTTP 202 Accepted):**
```json
{
  "success": true,
  "data": {
    "message": "Encrypted backup process triggered successfully",
    "status": "QUEUED"
  }
}
```

---

## 3. Disaster Recovery Execution (New VPS Restore)

When provisioning a replacement VPS:
```bash
# Execute Sovereign 1-Command Restore
sudo bash infrastructure/scripts/vps-disaster-restore.sh [PATH_OR_PULL_R2]
```
Then update Cloudflare DNS A-Record to the new VPS IP.

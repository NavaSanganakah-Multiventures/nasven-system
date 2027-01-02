# Rule 11 — Sovereign Disaster Recovery & Encrypted Backups (आपदा पुनर्प्राप्ति संविधान)

> **आपदा सिद्धांत:** "VPS कभी भी नष्ट या क्रैश हो सकता है। केवल वही बैकअप वास्तविक है जिसे 5 मिनट में एक खाली सर्वर पर 1:1 रीस्टोर करके लाइव किया जा सके।"

> **Scope note (2027-01-02):** §1 to §5 describe the **current VPS baseline**, which is
> the rollback path and stays valid until the VPS is retired (Rule 05 §2.2 item 4).
> The managed-first target and the AWS backup role are in §6. Nothing in §6 is
> Built or Live; it does not replace §1 to §5 until the Director approves a
> restore drill on the managed target.

---

## 1. Sovereign 3-2-1 Backup Architecture

1. **3 Copies of Data:**
   - Primary: **Neon PostgreSQL** (`DATABASE_URL`) plus the live storage vault on the dedicated Linux VPS (`/var/nasven/storage`).
   - Local Archive: Latest 7-day snapshot cache on VPS (`/var/nasven/backups/`).
   - Off-Site Cloud Vault: Military-grade AES-256 encrypted snapshots stored in Cloudflare R2 (`nasven-backups/snapshots/`).
2. **2 Media Types:** Local NVMe disk + Cloudflare R2 S3-compatible Object Storage (Zero Egress fees, Zero vendor lock-in).
3. **1 Offsite Location:** Geographically independent of the VPS data center.

---

## 2. Complete Asset Coverage (चार अनिवार्य संपत्तियां)

हर बैकअप स्नैपशॉट (`nasven_snapshot_YYYYMMDD_HHMMSS.tar`) में निम्नलिखित 4 घटक शामिल होंगे:
1. **PostgreSQL Database:** Atomic `pg_dump` of the Neon database (सभी टेबल्स, माइग्रेशन्स, और इंडेक्स).
2. **Dual-Zone Storage Vault:** Full `/var/nasven/storage/` directory (`public/` और `private/`).
3. **Master Environment Secrets:** Production `.env` (JWT, DB passwords, Master secrets).
4. **Domain SSL Certificates:** Cloudflare Origin CA certs and keys (`/etc/ssl/nasven/`).

---

## 3. Zero-Knowledge Encryption Protocol (सैन्य-ग्रेड सुरक्षा)

1. **AES-256-CBC with PBKDF2:**
   - सभी आर्काइव्स `openssl enc -aes-256-cbc -salt -pbkdf2 -iter 100000` द्वारा एन्क्रिप्ट किए जाएंगे।
2. **Zero-Knowledge Key Storage:**
   - Master Decryption Passphrase को कभी भी Git रिपॉजिटरी या असुरक्षित क्लाउड में नहीं रखा जाएगा।
   - यदि कोई R2 बकेट को हैक भी कर ले, तो बिना पासफ़्रेज़ के बैकअप केवल अर्थहीन बाइनरी शोर (Noise) होगा।

---

## 4. Pull-Based 1-Command Restore Law (सुरक्षित बहाली नियम)

1. **No External Root SSH Keys:** इंटरनेट पर किसी भी थर्ड-पार्टी रनर में प्रोडक्शन VPS की स्थायी SSH Private Key स्टोर करना पूर्णतः प्रतिबंधित है।
2. **Sovereign Pull Restore:** नया VPS चालू होने पर बहाली अंदर से (Outbound Pull) की जाएगी:
   ```bash
   sudo bash infrastructure/scripts/vps-disaster-restore.sh [SNAPSHOT_PATH]
   ```
3. **5-Minute RTO (Recovery Time Objective):** स्क्रिप्ट स्वतः डेटाबेस, फाइल्स, SSL और सभी सक्रिय Vedic व Core Docker सेवाओं (`api`, `heavy-worker`, `caddy`, `cloudflared`) को चालू करेगी। *(Legacy CRM/Books/LMS PM2 apps retire in Phase D2.)*
4. **Cloudflare DNS Failover:** बहाली के बाद Cloudflare DNS A-Record को नए VPS IP पर स्विच करना ही अंतिम कदम होगा।

---

## 5. Verification & Monthly Restore Drills (मासिक परीक्षण)

1. बैकअप तभी वैध माना जाता है जब उसका रीस्टोर परीक्षण सफल हो चुका हो।
2. महीने के पहले शनिवार को बैकअप को सैंडबॉक्स्ड स्टेजिंग डेटाबेस (`nasven_staging_db`) पर रीस्टोर करके डेटा शुद्धता का परीक्षण अनिवार्य है।

---

## 6. Managed target and backup policy (added 2027-01-02, PLANNED)

Reason: the Core API is deployed on Cloud Run (Tested, no production traffic,
Rule 05 §2.2) while §1 to §5 assume every recovery starts from a new VPS. Both
must be stated so neither passes for the whole truth. Evidence: `infrastructure/SERVICE-MAP.md`.
Effective 2027-01-02; approval is the Director's merge.

1. **Baseline (current, still binding):** Neon PostgreSQL plus VPS vault, snapshot to
   R2, restore with `vps-disaster-restore.sh`, DNS switch to the new VPS. RTO and
   drill rules in §4 and §5 apply until cutover.
2. **Managed target (PLANNED):** the database stays Neon (PostgreSQL authoritative,
   Neon point-in-time recovery is the first line); files live in private R2
   (Rule 18 §2.1); the Core API and worker are redeployed from an immutable image
   through the reviewed workflows (Rule 05 §4.6); recovery is a redeploy plus a
   Cloudflare DNS or origin switch, not a server rebuild. No RTO is promised for
   the target until a drill has measured it.
3. **Backup copies:** R2 (encrypted, §3) is the primary off-site copy. A second
   copy in AWS S3 is allowed **only** under the AWS exception of Rule 00 §1.2:
   encrypted, with a **writer identity that cannot read or delete** and a
   separate **restore identity** that cannot write, lifecycle and object lock where
   offered, and a monthly restore drill (§5) that uses the restore identity.
4. **Backup verification and alert (the AWS exception):** a scheduled job
   (Lambda/EventBridge) may check that the newest manifest exists, its checksum
   matches and its age is within the limit, and publish an alert (SNS). It reads a
   manifest prefix only, holds no database or application credential, and does no
   restore. It duplicates no other platform's job and needs its own approval,
   IAM diff (Rule 28 B gate 5), budget cap and kill switch before anything is created.
5. **No backup is valid until a restore has succeeded** (§5). The passphrase rule
   of §3 applies to every copy. Any new backup location is a new service under
   `infrastructure/SERVICE-MAP.md` §5 change-control.

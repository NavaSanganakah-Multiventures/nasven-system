# Rule 11 — Sovereign Disaster Recovery & Encrypted Backups (आपदा पुनर्प्राप्ति संविधान)

> **आपदा सिद्धांत:** "VPS कभी भी नष्ट या क्रैश हो सकता है। केवल वही बैकअप वास्तविक है जिसे 5 मिनट में एक खाली सर्वर पर 1:1 रीस्टोर करके लाइव किया जा सके।"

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

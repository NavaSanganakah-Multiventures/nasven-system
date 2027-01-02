# VPS खाली करने की योजना (भाग 2): batch क्रम

**स्थिति:** PLAN ONLY। कोई कमांड अभी नहीं चली। हर batch के "चलाने के कमांड" केवल **संस्थापक/Director के अलग लिखित approval के बाद, exact diff दिखाकर** चलेंगे। Secret मान कभी कमांड में नहीं लिखे जाते (prompt पर paste, [gcp README](../infrastructure/gcp/README.md) §4 जैसा)।
**भाग 1:** [vps-retirement-plan.md](vps-retirement-plan.md) (inventory V01-V33, निर्णय, प्रश्न Q1-Q9); **भाग 1ख:** [लागत/IAM/rollback](vps-retirement-plan-costs.md); **भाग 3:** [delete checklist, cleanup, जोखिम](vps-retirement-plan-closeout.md)। चिह्न (R), (G), (A), (H), (F), UNVERIFIED वही हैं।
**संस्थापक निर्णय (2027-01-02, [भाग 1](vps-retirement-plan.md) §0):** staging नहीं (B10 स्थगित), repository public, calling stack retire। नीचे के batch इन्हीं के अनुसार बदले हैं।
**समय और downtime के आँकड़े** मेरे **अनुमान** हैं (अनसत्यापित), माप से बदलेंगे।

## 3. Batch क्रम (छोटे और पलटने योग्य)

**सुरक्षा-मानक (staging के बदले, हर production batch पर लागू):**

1. Cloud Run में नई revision हमेशा `--no-traffic --tag candidate` से; smoke tagged URL पर (positive और negative), उसके बाद ही traffic।
2. Traffic चरणबद्ध जहाँ संभव: 10%, निगरानी, फिर 100% (Core, worker)। जहाँ विभाजन संभव नहीं (DNS, webhook), path-वार canary और TTL कम।
3. हर batch में पहले और बाद की negative जाँच (बिना अधिकार पहुँच अस्वीकृत, दूसरे org का डेटा नहीं दिखता)।
4. हर batch में **एक-command rollback**: `gcloud run services update-traffic nasven-core-api --region asia-south1 --to-revisions <पिछली>=100`, या Cloudflare route/DNS पुराने VPS लक्ष्य पर (VPS rollback window तक चालू)।
5. DB migration से पहले Neon branch/backup और restore drill **अनिवार्य** (B5)।
6. नया feature flag OFF से शुरू, Scheduler jobs PAUSED, असली उपयोगकर्ता पर चालू करना अलग approval।

नियम: हर batch अलग approval, एक बार में एक बदलाव; विफलता पर रुकना। "Health हरा" काफ़ी नहीं: हर batch का **व्यवसायिक gate** नीचे लिखा है। क्रम का आधार: सुरक्षा पहले, डेटा फिर, compute फिर, traffic अंत में, VPS सबसे अंत में।

| # | Batch | मुख्य कारण | Downtime (अनुमान) |
|---|---|---|---|
| B0 | Read-only inventory पूरी करना | UNVERIFIED घटाना | शून्य |
| B1 | `main` पर ruleset, environments | (A) F-01, F-11 | शून्य |
| B2 | IAM/WIF सुधार (iam-before-after Step 0-5) | (A) F-02 से F-04 | शून्य |
| B3 | Monitoring, alerts, budget, log retention | (A) F-14, F-19; cutover की शर्त | शून्य |
| B4 | Secrets भरना, per-secret IAM | (A) F-09, F-20, F-21 | शून्य |
| B5 | DB: backup/branch, migrations 0112/0114/0115, product row | नया code इन पर टिका | शून्य (additive) |
| B6 | heavy-worker + Cloud Tasks (production, `--no-traffic`, flag OFF) | paid report का रास्ता | शून्य |
| B7 | Vault से R2 | Cloud Run disk अस्थायी | लिखने पर कुछ मिनट का freeze |
| B8 | Core की नई revision (अभी असली traffic नहीं); पूर्व-शर्त: `--no-traffic` deploy PR (C0, अनिवार्य) | नया paid gate code | शून्य |
| B9 | Scheduler jobs **तैयार पर PAUSED** (सक्रियण B11 के अंदर) | एक active writer नियम | शून्य |
| B10 | **स्थगित (संस्थापक निर्णय 2027-01-02)**: staging नहीं, ऊपर का सुरक्षा-मानक | cutover gates | शून्य |
| B10a | Mail path (SMTP V24, पहले B12h) | login/password-reset/2FA handlers सीधे mail भेजते हैं, इसलिए B11 से पहले | शून्य |
| B11 | Domain cutover और webhooks | असली migration | कुछ सेकंड (अनुमान) |
| B12 | बाक़ी VPS घटक (a से g; c, d, e N/A; f = calling stack retire) | VPS खाली करना | घटक-वार |
| B13 | Secrets rotation, पहुँच revoke | VPS पर बचे secrets | सत्र-पुनः-लॉगिन संभव |
| B14 | VPS delete (Oracle और GCP helper पहले ही हटे) | लक्ष्य | शून्य |

### B0. Read-only inventory (कोई live बदलाव नहीं)

**Approval:** संस्थापक तय करे कौन-सा तरीका चले। **समय:** लगभग 2 घंटे। **Downtime:** शून्य।

> **एक ही VPS:** केवल AWS Lightsail (Core API) बचा है; Oracle और GCP helper हट चुके (संस्थापक 2027-01-02), इसलिए B0 केवल इसी host पर।

1. **Google (read-only, हमेशा सुरक्षित):**
   ```bash
   export CLOUDSDK_CORE_PROJECT=nasven
   gcloud run services list --region asia-south1
   gcloud run jobs list --region asia-south1
   gcloud scheduler jobs list --location asia-south1
   gcloud compute instances list
   gcloud services list --enabled --filter="name:(cloudtasks OR cloudscheduler OR monitoring)"
   ```
2. **VPS पर (private operator पहुँच, provider console या SSH; output सार्वजनिक जगह न चिपकाएँ):**
   **सुझाया तरीका: नया workflow `vps-inventory.yml`** (Actions, `workflow_dispatch`, केवल `main` से, Director, `production` environment)। यह वही script pinned SSH (host key fingerprint secret `VPS_HOST_KEY_FINGERPRINT`, कोई TOFU नहीं) पर `bash -s` से चलाता है और output runner में **age public key से encrypt** करके केवल `vps-inventory-encrypted` artifact (`.age`, retention 1 दिन) अपलोड करता है। Public log में केवल exit status, आकार (bytes) और encrypted फ़ाइल का sha256 आता है, inventory की कोई पंक्ति नहीं। Private key repo के बाहर संस्थापक के पास है; `gh api .../actions/runs/<id>/artifacts` से artifact उतारकर `age -d -i key.txt -o b0.txt vps-inventory.age`। हाथ से चलाने का विकल्प:
   तैयार read-only script: `infrastructure/scripts/vps-readonly-inventory.sh` (`curl -fsSL` से उतारें, `less` से पढ़ें, फिर `bash vps-inv.sh > b0.txt 2>&1`; `b0.txt` को स्वयं पढ़कर ही निजी chat में चिपकाएँ, GitHub issue/PR/workflow में कभी नहीं; पूरे निर्देश script के header में हैं)। नीचे के commands हाथ से चलाने का विकल्प हैं।
   ```bash
   systemctl list-units --type=service --state=running --no-pager
   systemctl list-timers --all --no-pager
   crontab -l; sudo crontab -l
   sudo ss -lntup
   sudo docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'
   sudo docker volume ls
   sudo du -sh /var/nasven/storage /var/nasven/storage_staging /var/nasven/backups
   sudo find /var/nasven/storage -type f | wc -l
   sudo wg show; sudo ls /etc/ssl/nasven; sudo ufw status
   ```
   ये कमांड UNVERIFIED का बड़ा हिस्सा बंद करते हैं (V04, V06, V08 से V11, V13, V14, V16 से V20)। केवल देखते हैं, कुछ नहीं बदलते। **V29 इनसे बंद नहीं होता:** `VPS_DEPLOY_ENABLED` GitHub Actions का repository variable है (`.github/workflows/deploy-vps.yml:21-24,32`), host commands उसे नहीं दिखा सकते। उसका मान Director GitHub Settings, Secrets and variables, Actions, Variables में खुद देखे (या Director की अनुमति से `gh variable list`) और संस्थापक को केवल `true` या `false` बताए। rollback images का host पक्ष `docker ps` से केवल आंशिक दिखता है; पूरा पक्ष B11 से पहले `vps-image-audit.yml` (चरण 5) से जाँचा जाता है।
3. **Cloudflare:** dashboard में DNS (`api` का record और प्रकार), Workers routes, Access, R2 buckets देखें। `cloudflare-inspect.yml` इस batch में **नहीं**: repo public रहेगी (संस्थापक निर्णय), उसका log सार्वजनिक है और वह DNS `content` तथा origin की जाँच छापता है (`.github/workflows/cloudflare-inspect.yml:57-90`); dashboard ही।
4. **Payment dashboards:** Razorpay और Zoho Payments में webhook URL की सूची (स्क्रीनशॉट में secret न आए)।
5. **GitHub Actions workflows: कौन-सा क्या देता है**
   - `vps-diagnose.yml`: इसका log सार्वजनिक है (repo public) और `repair-env` VPS `.env` **लिखता** है (`vps-diagnose.yml:5-6,51-62`)। **B0 और कोई भी live inventory public workflow से नहीं**, चरण 2 के private operator commands से। यह workflow केवल तब, जब output में संवेदनशील जानकारी (host, port, path, env नाम) न हो, और केवल `diagnose` के साथ, approval पर।
   - `vps-image-audit.yml`: inventory **नहीं** देता। केवल चार निश्चित service-status लेबल छापता है (`infrastructure/vps/IMAGE-AUDIT-SAFETY.md:14-17`), Director approval और `production` environment चाहिए। इसे **B11 से ठीक पहले** rollback images की तैयारी जाँचने के लिए (separate approval) चलाएँ।
   - `vps-inventory.yml`: ऊपर वाला encrypted-output मार्ग; public log में inventory नहीं जाती।
   - **इस task में कोई workflow नहीं चलाया गया।**
6. **Catalyst (read-only):** Production environment और AppSail/Functions की सूची वही (AppSail 0, Functions 0); QuickML सूची के लिए कंसोल या नया scope। Credits/billing केवल कंसोल में (API नहीं)।

**बाद का gate:** भाग 1 §1 की हर UNVERIFIED पंक्ति या तो भरी जाए या "अब भी अज्ञात, जोखिम स्वीकार" लिखी जाए। **Rollback:** लागू नहीं।

### B1. GitHub: `main` की सुरक्षा (audit Batch 1, F-01, F-11)

**Approval:** Director। **समय:** 30 मिनट। **Downtime:** शून्य; पर direct push बंद होंगे।

- पहले (read-only): `gh api repos/NavaSanganakah-Multiventures/nasven-system/branches/main --jq .protected` अपेक्षित `false`।
- कमांड: ruleset पहले `disabled` में बनाएँ, जाँचें, फिर `active`:
  ```bash
  gh api repos/NavaSanganakah-Multiventures/nasven-system/rulesets --method POST --input .github/rulesets/main-ci.json
  ```
  (फ़ाइल `enforcement` मान बदलकर; अतिरिक्त: 1 approval, CODEOWNERS, force-push और delete बंद, (A) Batch 1)। Environments: `production`, `secrets-admin` पर `prevent_self_review` तभी जब दूसरा approver खाता हो।
- बाद (positive): `branches/main --jq .protected` = `true`; `gh api repos/NavaSanganakah-Multiventures/nasven-system/rules/branches/main` में required checks और pull-request नियम।
- Negative: एक परीक्षण branch से PR के बिना merge संभव नहीं (ruleset सूची में `non_fast_forward` और `deletion`)।
- Gate: अगला सामान्य PR CI के साथ merge हो सके।
- Rollback: ruleset को `enforcement: disabled` करना, फिर `DELETE /rulesets/<id>`।
- जोखिम: केवल एक reviewer होने से self-review अटकना ((A) F-11): दूसरा खाता या लिखित अपवाद संस्थापक तय करे।

### B2. IAM/WIF सुधार (audit Batch 2 से 5)

**Approval:** हर step पर अलग। **समय:** 60 से 90 मिनट। **Downtime:** शून्य (deploy pipeline बीच में रुकेगा)।

- कमांड और पूरा क्रम `infrastructure/gcp/iam-before-after.md` में, पंक्ति 98-172 (Step 0 snapshot, Step 1 provider mapping, Step 2 per-scope bindings जोड़ना, Step 3 पुराने WIF members हटाना, Step 4 Core deployers को project-wide से service-level पर, Step 5 worker पहली बार)। यहाँ दोहराया नहीं गया ताकि दो सच न बनें।
- पहले-बाद (read-only): उसी फ़ाइल का "Verification" खंड (पंक्ति 173-222): जैसे project में deployer पर `run.admin` खोजना (अपेक्षित: खाली), repo-wide `principalSet` खोजना (खाली), Policy Troubleshooter से negative (`CANNOT_ACCESS`)। Troubleshooter API अभी बंद है ((A) F-U6); enable करना नया API है, अलग approval।
- Positive gate: एक approved `deploy-core` production run सफल (deploy + smoke)।
- Rollback: Step 0 का snapshot `set-iam-policy` से (etag बदला हो तो नया snapshot लेकर केवल हटाए bindings वापस; कभी चौड़ा grant नहीं)।
- बाद में (अलग batch, निर्णय चाहिए): Firebase admin SA का project-wide TokenCreator और key, `secrets@` दूसरे project का शर्त-रहित access, default compute SA का Editor ((A) Batch 7, F-05 से F-07)। **पहले उपयोग खोजें, फिर हटाएँ।**

### B3. Monitoring, alerts, budget, logs

**Approval:** Director (नए resources और खर्च)। **समय:** 2 घंटे। **Downtime:** शून्य।

- अभी: कोई alert policy, channel, uptime check नहीं; budget ₹2000 केवल alert ((A) F-14)।
- बनाना (Cloud Monitoring): Core के लिए 5xx दर, 401/403 उछाल, p95 latency, uptime check (`/live` बार-बार, `/health` कम); `infrastructure/monitoring/alerts.yml:9-60` की छह शर्तें इनमें उतारें (WebhookFailuresSpiking, DbPoolSaturated आदि log-based metric से)। Notification channel: संस्थापक का ईमेल/chat (संस्थापक चुनेगा)।
- Budget: चेतावनी के साथ एक खर्च-सीमा कार्रवाई (kill switch) तय करना; budget खर्च रोकता नहीं, इसलिए सीमा पार होने पर Pub/Sub से Cloud Run को 0 instance पर ले जाने का स्वचालन **वैकल्पिक** और अलग approval।
- Log retention `_Default` 30 से 90 दिन ((A) F-19), छोटा खर्च।
- Positive: परीक्षण alert पहुँचे (जानबूझकर एक 5xx-दर alert का परीक्षण)। Negative: बिना अधिकार वाला व्यक्ति policy नहीं बदल सके। Gate: cutover (B11) से पहले alert सिद्ध।
- Rollback: policies delete।

### B4. Secrets

**Approval:** Director। **समय:** 2 से 3 घंटे। **Downtime:** शून्य।

- अभी: production के 51 secrets में से 21 में 0 versions (जैसे `gemini-api-key`, `ai-key-encryption-secret`, `zoho-mail-*`, `google-oauth-*`; `livekit-*` **नहीं भरे जाएँगे**, retire), staging के 50 secrets बेकार हैं और नया staging नहीं बनेगा ((A) F-21)। `ADMIN_ALLOWED_IPS` का असली सूची-मान बाक़ी (`infrastructure/gcp/README.md:178`)।
- कदम: (1) VPS `.env` से **नाम** (मान नहीं) मिलाकर तय करें कि Cloud Run को कौन-से मान चाहिए; (2) prompt पर paste करने वाला `add()` सहायक (`infrastructure/gcp/README.md:95-102`) से version जोड़ें; (3) `API_PUBLIC_URL`, `ALLOWED_ORIGINS`, `ACCOUNT_LOGIN_URL` की असली मान VPS `.env` से मिलान (`README.md:123,179`); (4) per-secret `secretAccessor` जोड़कर फिर prefix-शर्त हटाना ((A) Batch 6 का सुरक्षित क्रम: जोड़ना, नई revision उठाकर जाँचना, तब हटाना; core deploy workflow 100% traffic देता है, इसलिए यह कदम Cloud Run के असली traffic-रहित रहते ही करें)।
- पहले-बाद: `gcloud secrets versions list <name>` (केवल गिनती/स्थिति); `gcloud secrets get-iam-policy <name>` में केवल इच्छित SA। Negative: `nasven-core-prod-run` का `worker/migration/backup` secrets पर पहुँच न होना।
- Gate: नई Core revision सभी mounted secrets के साथ उठे और `/health` हरा।
- Rollback: project policy का snapshot।

### B5. Database

**Approval:** Director। **समय:** 1 घंटा (+ restore drill 2 घंटे)। **Downtime:** शून्य (additive; पर पुराने VPS code के साथ संगतता पहले Neon branch पर जाँचें)।

- पहले (read-only): Neon में PITR स्थिति, नवीनतम backup की तारीख; production में migrations की वर्तमान संख्या; `SELECT` से उत्पाद पंक्ति `astro_deep_report` (migration `0106_astro_deep_report_product.sql`) मौजूद है या नहीं, और `payment_products` में उसका `notes.report_units`।
- कदम: (1) Neon का नया branch/backup बनाएँ और उस पर **restore drill** (Rule 11 §5), staging के बदले यही सुरक्षा; (2) उसी branch पर migrations `0112_system_jobs_claim_fencing.sql`, `0114_quickml_usage_ledger.sql`, `0115_report_entitlement_units.sql` लगाकर पूरा test suite (paid, unpaid, owner, same-org दूसरा, दूसरा-org); (3) पुराना VPS Core इसी schema के साथ चलता रहे यह branch पर सिद्ध; (4) तब production में एक मार्ग से (मौजूदा `db-migrate.yml`, जो production lock साझा करता है, `db-migrate.yml:1-4`); (5) यदि `astro_deep_report` पंक्ति या `report_units` गायब हो तो अलग, समीक्षित data-fix (exact SQL diff संस्थापक को दिखाकर)।
- Backfill का ध्यान: 0115 मौजूदा PAID पंक्तियों को कुल 2 इकाई देता है (migration टिप्पणी, `0115_report_entitlement_units.sql:1-12`); यह संस्थापक के "एक भुगतान = 2 रिपोर्ट" नियम के भीतर है।
- पहले-बाद: `system_jobs` में नए columns (`claim_token`, `lease_expires_at`, `attempt`); `payment` तालिका की नई इकाई columns; पुराने rows अपरिवर्तित (row-count समान)। Negative: VPS Core का `/health` और एक असली लॉगिन अब भी हरा।
- Rollback: migrations **forward-only**; विफलता पर Neon PITR से branch पर वापसी और forward-fix। कोई DROP नहीं।

### B6. heavy-worker और Cloud Tasks (सीधे production, सुरक्षा-मानक के साथ)

**Approval:** हर चिह्नित कदम पर अलग ([FOUNDER APPROVAL])। **समय:** लगभग 4 घंटे। **Downtime:** शून्य (VPS worker चलता रहे)।

- कमांड और क्रम `infrastructure/gcp/heavy-worker-runbook.md` §3-4 (पंक्ति 53-140), पर runbook के "पहले staging" की जगह **production** (`--env production`, service `nasven-heavy-worker`, queue `nasven-jobs`, संस्थापक निर्णय 2027-01-02): API चालू, accounts/queue/IAM, service एक बार placeholder image से, secrets prompt पर, **Deploy Heavy Worker to Cloud Run** (`--no-traffic`, tagged smoke, फिर traffic), और Core में `JOB_DISPATCH_MODE` **`direct` ही रहे** (flag OFF)। `cloud-tasks` पर बदलना अलग approval और पहले टेस्ट खातों के जॉब से, फिर सीमित उपयोगकर्ता।
- पहले-बाद (read-only): `gcloud run services get-iam-policy nasven-heavy-worker --region asia-south1` में `allUsers` **नहीं**; `gcloud tasks queues describe nasven-jobs --location asia-south1`।
- Positive: identity token के साथ `/health` 200; एक सिंथेटिक हिंदी Deep Report PDF शुरू से अंत तक (R2 में नई object, sha256 मिलान, owner-only download)। Negative: बिना identity `/health` और `/internal/jobs/run` 401/403; दोहराया callback (replay) job नहीं बदलता (`worker-callback-replay.yml`); timeout/OOM पर job FAILED और दोबारा प्रयास सही।
- मापन (मान्यता बदलने के लिए): PDF का active समय और peak memory (लागत गणना की "20 s" को बदलेगा)।
- Rollback (एक command): Core में `JOB_DISPATCH_MODE=direct` (VPS worker); queue pause; worker की पिछली revision पर traffic (`heavy-worker-runbook.md:4-5`)।

### B7. Vault से R2 (डेटा)

**Approval:** Director, और Q4 का आकार मिलने के बाद। **समय:** आकार पर निर्भर (UNVERIFIED); 50 GB मानें तो copy कुछ घंटे। **Downtime:** अंतिम delta के समय लिखना कुछ मिनट रोकना।

- पहले (read-only): B0 से फ़ाइल संख्या और आकार; private/public prefix का अनुपात। **दो buckets** बनाएँ: private (`R2_BUCKET`, public access बंद) और public (`R2_PUBLIC_BUCKET`, केवल custom domain `R2_PUBLIC_BASE_URL`); एक token जिसे केवल इन दो buckets का Object Read & Write हो; CORS (यदि browser से presigned GET): देखें `infrastructure/gcp/README.md` §4 और `backend/docs/storage.md` §4।
- तरीका: R2 adapter का key layout VPS के साथ byte-for-byte समान है (`backend/services/core-api/src/core/adapters/storage/storage.r2.ts:5-6`), इसलिए **पहले VPS पर ही** `STORAGE_DRIVER=r2` पर जाएँ, Cloud Run cutover से अलग:
  1. `python3 infrastructure/scripts/vault-to-r2.py` (डिफ़ॉल्ट dry run, network नहीं), फिर `--apply`: `public/` → public bucket, `private/` → private bucket, वही key, हर फ़ाइल का sha256 download करके मिलान, manifest में key/size/sha256/bucket/status (credentials केवल environment में; [storage.md §4.1](../backend/docs/storage.md))। असली copy संस्थापक को दिखाकर।
  2. दोबारा वही `--apply` चलाएँ: सब `skipped_identical` आना चाहिए, और exit 0। साथ में Neon console से `media_files.storage_key` निकालकर `--compare-keys db_keys.txt` से DB और vault का अंतर शून्य।
  3. छोटा write-freeze, अंतिम delta copy, VPS `.env` में `STORAGE_DRIVER=r2`, Core restart (मार्ग: मौजूदा `vps-secrets-sync.yml` या private SSH)।
  4. पुराना vault **read-only** रखें (rollback)।
- Positive: नई फ़ाइल R2 में बने; पुरानी निजी फ़ाइल presigned URL (5 मिनट तक) से owner को मिले (`302`); public फ़ाइल `R2_PUBLIC_BASE_URL/<key>` से खुले। Negative: दूसरा user/दूसरा org वही फ़ाइल न पाए; private prefix public domain पर न खुले (वहाँ 404); `R2_PUBLIC_BUCKET` न हो तो public upload 503।
- Rollback: `STORAGE_DRIVER=local`। इससे पहले नई फ़ाइलें (R2 में ही लिखी गईं) वापस लानी होंगी: `rclone copy r2:<bucket> /var/nasven/storage --checksum --immutable --dry-run`, फिर असली copy (संस्थापक को दिखाकर), और `rclone check r2:<bucket> /var/nasven/storage --one-way` से अंतर शून्य। यह जाँच पास होने से पहले `local` पर न लौटें।

### B8. Core की नई revision (अभी कोई traffic नहीं)

**Approval:** Director (`production` environment approval)। **समय:** 1 घंटा। **Downtime:** शून्य।

- अभी: Cloud Run पर पुरानी revision `00002` (commit `30b9a525`, main से पीछे), 100% traffic उसी पर ((A) F-13, F-22)।
- कदम: `core-api-vars` में नए keys (Cloud Tasks, scheduler OIDC, R2) का नया version; फिर **Deploy Core API to Cloud Run** (production)। **ध्यान:** यह workflow `gcloud run deploy` से नई revision पर तुरंत 100% Cloud Run traffic भेज देता है और smoke केवल `/live` और `/health` है (`.github/workflows/deploy-core-cloud-run.yml:157-202`); विफलता पर पिछली revision पर वापसी। staging न होने से यह workflow वैसे नहीं चलेगा: **पहले अलग छोटा code PR (C0)** जो `--no-traffic --tag candidate` से deploy करे, tagged URL पर व्यवसायिक smoke चलाए और तभी 10% फिर 100% traffic दे (worker workflow में यही पैटर्न है, `heavy-worker-runbook.md:126`)। C0 के बिना B8 नहीं चलेगा।
- Positive: `/live`, `/health`, और व्यवसायिक smoke: paid gate (unpaid को रिपोर्ट नहीं), 1 भुगतान = 2 PDF, 3रा अस्वीकृत, owner-only download। Negative: बिना token admin route 401/403; `*.run.app` सीधे protected route अस्वीकृत (Rule 02 §11.4)।
- Rollback: traffic पिछली revision पर (`gcloud run services update-traffic nasven-core-api --region asia-south1 --to-revisions <rev>=100`)।

### B9. Cloud Scheduler jobs तैयार, PAUSED (सक्रियण यहाँ नहीं)

**Approval:** Director। **समय:** 1 घंटा। **Downtime:** शून्य।

**क्यों सक्रियण B11 में:** `getSchedulerAdapter()` Node timer चुनता है जब तक `PLATFORM` `cloud-run` न हो (`backend/services/core-api/src/core/adapters/scheduler/index.ts:34-41`), और VPS compose में `PLATFORM: vps` है (`docker-compose.yml:20,96`)। VPS का timer बिना code बदलाव बंद नहीं होता, और `PLATFORM=cloud-run` VPS पर रखना preflight/storage/worker जाँचें भी बदलता है। scheduler runbook भी कहता है कि VPS timer पर असर नहीं (`scheduler-runbook.md:5`)। इसलिए Cloud Run पर ticks चालू करने से cutover से पहले **दो लेखक** बनते। साथ ही B9 पर Cloud Run Core में mail path (B10a) और अन्य integrations नहीं हैं (Zoho Mail secrets में 0 versions), इसलिए production outbox वहाँ चलाना असुरक्षित है।

- **पूर्व-शर्त code PR (C0, अभी नहीं):** Node scheduler बंद करने का स्पष्ट switch (उदाहरण `SCHEDULER_DRIVER=off`, नाम PR में तय), default मौजूदा व्यवहार, Rule 18 §5.3 के अनुरूप (एक ही जगह चुनाव), test सहित। इसके बिना B11 का scheduler चरण नहीं चलेगा।
- अभी केवल: `infrastructure/gcp/scheduler-runbook.md` §4 (पंक्ति 72-110): `bootstrap.sh --component scheduler --env production apply` (jobs **PAUSED** बनती हैं), और Core में `SCHEDULER_AUTH=oidc` के audience/SA। **Resume नहीं।** Manual `gcloud scheduler jobs run` भी यहाँ नहीं; पहला run B11 के सक्रियण चरण में (पहले केवल `nasven-job-reconcile`, निगरानी के साथ)।
- Gate: jobs `PAUSED` दिखें (read-only `gcloud scheduler jobs list`), Core के `scheduler.auth_denied` शून्य।
- Rollback: jobs delete (कभी resume नहीं हुईं, इसलिए कोई असर नहीं)।

### B10. Staging: स्थगित (संस्थापक निर्णय 2027-01-02)

कोई staging service, Neon staging branch या staging secrets नहीं बनेंगे। इसकी जगह ऊपर का **सुरक्षा-मानक** हर batch में है: `--no-traffic` candidate revision, tagged-URL smoke और load की छोटी जाँच (p95, 5xx), चरणबद्ध traffic, एक-command rollback, और DB पर Neon branch/restore drill। [Rule 05](../rules/05-deployment.md) §2.2 का "staging proof" gate इसी से पूरा माना जाए, यह संस्थापक निर्णय है; Rule 05 का शब्द-संशोधन C1 में। फिर staging चाहिए तो नए निर्णय से।

### B10a. Mail path (SMTP, V24; पहले B12h)

**Approval:** Director। **समय:** 1 से 2 घंटे। **Downtime:** शून्य।

**क्यों B11 से पहले:** `password-reset.service.ts` और `two-factor-challenge.ts` सीधे `MailerService` इस्तेमाल करते हैं (`backend/services/core-api/src/modules/auth/`, request path में सीधी कॉल; हर handler का सिंक/async होना पूरा UNVERIFIED)। B11 के बाद असली login/reset traffic Cloud Run पर आएगा, और वहाँ mail path न हो तो ये flows टूटेंगे।

- काम: Zoho Mail path (Secret Manager में secrets भरकर) से Cloud Run Core (नई revision, traffic नहीं) पर test mail; candidate revision (tagged URL, `--no-traffic`) पर test खाते से password reset और 2FA का end-to-end।
- Gate: test mail पहुँचे; विफलता पर error साफ़ (चुप नहीं)। पुराना SMTP host rollback window तक चालू।
- Rollback: पुराना SMTP host/secret पर लौटना; Cloud Run पर असली traffic अभी नहीं है।

### B11. Domain cutover और webhooks

**Approval:** Director, और [Rule 05](../rules/05-deployment.md) §2.2 के **सभी gates** (staging-proof की जगह सुरक्षा-मानक) (DNS, IAM, secrets के अलग approval भी)। **समय:** 2 घंटे सक्रिय + निगरानी। **Downtime:** कुछ सेकंड (अनुमान, TTL पर निर्भर)।

- पहले gate: B1 से B10a पूरे (B10 स्थगित); `vps-image-audit.yml` से rollback images की जाँच (B0 देखें); DNS/`api` का वर्तमान record दर्ज; TTL कम करना।
- मार्ग: Cloud Run की asia-south1 में domain mapping नहीं है, इसलिए **Cloudflare से proxy** (Worker route जो Host header ठीक करके Cloud Run तक भेजे) या global Load Balancer (स्थायी मासिक खर्च) ([gcp README](../infrastructure/gcp/README.md) §8)। अनुशंसा: Worker proxy (कोई नया स्थायी खर्च नहीं), Cloudflare Access (service token) और Core में `Cf-Access-Jwt-Assertion` का अपना सत्यापन ([Rule 02](../rules/02-security.md) §11.3)। Client IP Cloud Run पर कैसे दिखेगा यह UNVERIFIED (candidate revision पर जाँचें), इसलिए admin IP allowlist को एकमात्र नियंत्रण न मानें (§11.4)।
- **Direct-origin bypass बंद:** `*.run.app` URL से protected route का negative test (401/403) या ingress प्रतिबंध; नतीजा दर्ज।
- कदम (path-वार canary, Worker proxy पर पहले 10% फिर 100% जहाँ संभव): पहले पढ़ने वाले routes (`/health`, सार्वजनिक), फिर login, अंत में **भुगतान और webhook एक साथ** (हर workflow का एक ही active writer, `rules/05-deployment.md:118-120`)। Razorpay/Zoho में URL वही (hostname वही), इसलिए dashboard बदलाव नहीं; पहले test mode में signature और replay।
- पहले-बाद (read-only): Cloudflare DNS/route का snapshot; Cloud Run request_count और 5xx (Monitoring); VPS के request logs में गिरावट (`cloudflared` logs, `sudo docker compose logs --tail=50 cloudflared`)।
- Health gates: 24 घंटे p95 और 5xx सीमा के भीतर; शून्य webhook विफलता; पहली असली भुगतान-रिपोर्ट निर्बाध; लागत अनुमान के भीतर।
- **अंतरिम स्वामित्व (B11 से सक्रियण तक):** Cloud Run request संभालता है (mail B10a से उपलब्ध), पर outbox और सभी scheduler ticks केवल VPS Node timer चलाता है; Cloud Scheduler jobs PAUSED रहती हैं। यानी हर समय एक ही active writer।
- **Scheduler सक्रियण (B11 का अंतिम चरण, "एक active writer"):** केवल जब (1) C0 code PR deploy हो चुका हो, (2) असली traffic Cloud Run पर हो और 24 घंटे gates हरे हों, (3) B10a (mail) पूरा हो चुका हो (B11 से पहले ही हो जाता है), और (4) outbox के जो handlers Cloud Run पर चलेंगे उनकी सूची code से read-only जाँचकर दर्ज हो (आज UNVERIFIED; जो handler चल नहीं सकता उसका event VPS के बजाय रुके नहीं, यह जाँच)। क्रम: पहले VPS Core पर Node timer off (C0 switch, restart), निगरानी में outbox बैकलॉग स्थिर; फिर जाँच कि कोई event 2 बार संसाधित नहीं (lease, migration 0112 का `system_jobs` और outbox के लिए अलग सबूत); फिर jobs `resume`। Rollback: jobs `pause`, VPS पर timer on (switch पलटना)। बीच के अंतराल में outbox देर से चलेगा, खोएगा नहीं (events तालिका में रहते हैं)।
- **Rollback window:** 14 दिन (मेरा प्रस्ताव, संस्थापक तय करे)। इस दौरान VPS, tunnel, पुराना vault (read-only) और `VPS_DEPLOY_ENABLED` का रास्ता चालू रहें। Rollback: Cloudflare route/DNS पुराने tunnel लक्ष्य पर; webhooks वही hostname पर लौटते हैं।

### B12. बाक़ी VPS घटक (अलग-अलग छोटे batch)

हर एक अलग approval और अलग rollback।

| Batch | काम | Gate और rollback |
|---|---|---|
| B12a | Caddy/panel domains को Cloudflare पर (V04, V06); panel की domain सूची export | हर domain: redirect/TLS/origin-bypass test; पुराना DNS record वापस (TTL कम) |
| B12b | Backup Job (`pg_dump`, encrypted) + R2 + restore drill (V13); वैकल्पिक AWS S3/Lambda verify | **restore सफल** होने से पहले VPS timer बंद न हो; दो identities |
| B12c | Prometheus हटाना (V14); helper (V15) **N/A, हटा** | नया Cloud Monitoring uptime alert सिद्ध (पुराना monitor नहीं रहा, इसलिए जल्दी) |
| B12d | Cowork (V21): **Oracle हटा (N/A)**; संस्थापक तय करे Cloud Run पर लाना या स्थगित। लाना हो तो runtime का निर्णय, Neon checkpoint, private Cloud Run | **अवरुद्ध** जब तक निर्णय/runtime न हो; synthetic thread, approval/resume, दोहरा tool-effect शून्य; Oracle rollback लागू नहीं |
| B12e | Vishtuti (V22): **N/A (Oracle हटा)**; model बचा है या नहीं अज्ञात | Q7 का निर्णय |
| B12f | **Calling stack retire** (V16 से V19, संस्थापक निर्णय 2027-01-02): **पूर्व-शर्त:** C5 code PR deploy और सत्यापित हो (`/consultations/:id/call/token` तय switch से 404/503, UI छिपाना; `LIVEKIT_URL` खाली करना switch नहीं है, और secret हटने से मिलने वाला 500 भरोसेमंद बंदी नहीं)। उसके बाद ही; फिर DNS `livekit.` record और Caddy block, ports (7880, 7881, 3478, 5349, 50000-60000 UDP, 51820, 8088) बंद, coturn/LiveKit/Asterisk stop, WireGuard peers down, `nasven-system-*-livekit-*` और ARI secrets revoke/destroy | Gate: call endpoint C5 के switch से बंद (प्रतिक्रिया बाहर से जाँची), UI में call नहीं, ports बंद (बाहर से जाँच), DNS record नहीं, किसी secret का उपयोग नहीं। Rollback: stop की गई सेवाएँ window तक config से फिर चालू (वापसी नई योजना से); call recordings मिलीं तो delete से पहले संस्थापक को सूची |
| B12g | Scraper (V20) | स्थगित, या isolated Cloud Run Job + egress deny |

### B13. Secrets rotation और VPS पहुँच revoke

**Approval:** Director। **समय:** 3 से 4 घंटे। **Downtime:** JWT/OIDC key बदलने पर सत्र समाप्त (अनुमान: उपयोगकर्ता दोबारा login)।

- क्रम: Secret Manager में नया version, नई Core revision pinned, सत्यापन, तब पुराना revoke। जो VPS `.env` में रहे: JWT और refresh secrets, OIDC private key, DB password (Neon role), R2 keys, internal worker secret, `ADMIN_EMERGENCY_KEY`, tunnel token, Cloudflare API token, Razorpay/Zoho webhook और API secrets, `BACKUP_PASSPHRASE` (सावधानी: बदलने पर पुराने backups पढ़ने के लिए पुराना passphrase अलग रखना या फिर से encrypt करना; retention तक)।
- Revoke: VPS की SSH keys; tunnel token; GitHub secrets `VPS_*`, और बचे हुए मृत `ORACLE_*`, `GCP_*` (host हट चुके, केवल secret हटाना) (रजिस्ट्री: `rules/24-github-actions-secrets-mandatory.md`); `VPS_DEPLOY_ENABLED` चर; sync identity `nasven-github-sync` की ज़रूरत पर पुनर्विचार ((A) F-10)।
- Gate: पुराने मान से Core का कोई प्रमाणीकरण सफल नहीं (negative); नए से सब सफल।
- Rollback: rotation के बाद पुराने मान लौटाए नहीं जाते; विफलता पर नया version ही सुधारें।

### B14. VPS delete (Oracle और GCP helper पहले ही हटे)

**Approval:** Director, **[भाग 3](vps-retirement-plan-closeout.md) §4 की पूरी checklist** के बाद ही। **समय:** 1 घंटा। **Downtime:** शून्य (कोई traffic नहीं)।

- कदम: (1) instance **stop**, 7 दिन देखना (प्रस्ताव); (2) अंतिम encrypted snapshot कितने दिन रखना है संस्थापक तय करे (snapshot में `.env` की प्रति होती है, इसलिए secret की तरह संभालें); (3) delete: Lightsail instance, static IP, snapshots, Lightsail firewall; (4) Cloudflare में `api` tunnel record और tunnel हटाना; (5) WireGuard keys नष्ट; (6) billing/budget रिपोर्ट से शून्य खर्च सत्यापन।
- Gate (read-only): provider console में कोई चालू instance, static IP, snapshot, storage बाक़ी नहीं; अगला पूरा बिल चक्र।
- Rollback: **नहीं** (अपरिवर्तनीय), इसलिए यही अंतिम और अलग approval।

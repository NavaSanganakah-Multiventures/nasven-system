# VPS खाली करने की योजना (भाग 2): batch क्रम, delete checklist, code cleanup, जोखिम

**स्थिति:** PLAN ONLY। कोई कमांड अभी नहीं चली। हर batch के "चलाने के कमांड" केवल **संस्थापक/Director के अलग लिखित approval के बाद, exact diff दिखाकर** चलेंगे। Secret मान कभी कमांड में नहीं लिखे जाते (prompt पर paste, [gcp README](../infrastructure/gcp/README.md) §4 जैसा)।
**भाग 1:** [vps-retirement-plan.md](vps-retirement-plan.md) (inventory V01-V33, निर्णय, प्रश्न Q1-Q9)। चिह्न (R), (G), (A), (H), (F), UNVERIFIED वही हैं।
**समय और downtime के आँकड़े** मेरे **अनुमान** हैं (अनसत्यापित), माप से बदलेंगे।

## 3. Batch क्रम (छोटे और पलटने योग्य)

नियम: हर batch अलग approval, एक बार में एक बदलाव; विफलता पर रुकना। "Health हरा" काफ़ी नहीं: हर batch का **व्यवसायिक gate** नीचे लिखा है। क्रम का आधार: सुरक्षा पहले, डेटा फिर, compute फिर, traffic अंत में, VPS सबसे अंत में।

| # | Batch | मुख्य कारण | Downtime (अनुमान) |
|---|---|---|---|
| B0 | Read-only inventory पूरी करना | UNVERIFIED घटाना | शून्य |
| B1 | `main` पर ruleset, environments | (A) F-01, F-11 | शून्य |
| B2 | IAM/WIF सुधार (iam-before-after Step 0-5) | (A) F-02 से F-04 | शून्य |
| B3 | Monitoring, alerts, budget, log retention | (A) F-14, F-19; cutover की शर्त | शून्य |
| B4 | Secrets भरना, per-secret IAM | (A) F-09, F-20, F-21 | शून्य |
| B5 | DB: backup/branch, migrations 0112/0114/0115, product row | नया code इन पर टिका | शून्य (additive) |
| B6 | heavy-worker + Cloud Tasks (staging, फिर prod) | paid report का रास्ता | शून्य |
| B7 | Vault से R2 | Cloud Run disk अस्थायी | लिखने पर कुछ मिनट का freeze |
| B8 | Core की नई revision (अभी असली traffic नहीं) | नया paid gate code | शून्य |
| B9 | Scheduler सक्रिय | scale-to-zero का विकल्प | शून्य |
| B10 | Staging निर्णय और proof | cutover gates | शून्य |
| B11 | Domain cutover और webhooks | असली migration | कुछ सेकंड (अनुमान) |
| B12 | बाक़ी VPS घटक (a से f) | VPS खाली करना | घटक-वार |
| B13 | Secrets rotation, पहुँच revoke | VPS पर बचे secrets | सत्र-पुनः-लॉगिन संभव |
| B14 | VPS, Oracle, helper delete | लक्ष्य | शून्य |

### B0. Read-only inventory (कोई live बदलाव नहीं)

**Approval:** संस्थापक तय करे कौन-सा तरीका चले। **समय:** लगभग 2 घंटे। **Downtime:** शून्य।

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
   ये कमांड UNVERIFIED का बड़ा हिस्सा बंद करते हैं (V04, V06, V08 से V11, V13, V14, V16 से V20, V29)। केवल देखते हैं, कुछ नहीं बदलते।
3. **Cloudflare:** dashboard में DNS (`api` का record और प्रकार), Workers routes, Access, R2 buckets देखें। वैकल्पिक: `cloudflare-inspect.yml` (read-only, कुछ नहीं लिखता), पर इसका log **सार्वजनिक** है (repo public है, (A) F-12) और यह DNS `content` तथा origin की जाँच छापता है (`.github/workflows/cloudflare-inspect.yml:57-90`); इसलिए dashboard बेहतर।
4. **Payment dashboards:** Razorpay और Zoho Payments में webhook URL की सूची (स्क्रीनशॉट में secret न आए)।
5. **GitHub Actions workflows: कौन-सा क्या देता है**
   - `vps-diagnose.yml`: action `diagnose` read-only inventory का **आंशिक** स्रोत है (pm2, docker, listeners, Caddy, cert-dir नाम, env का SET/UNSET, health, vault permissions)। **सावधानी:** इसका log सार्वजनिक है, और `repair-env` विकल्प VPS `.env` **लिखता** है (`vps-diagnose.yml:5-6,51-62`)। यह cron, timers, lsyncd, WireGuard, coturn, LiveKit, Asterisk और vault आकार **नहीं** देखता। इसे संस्थापक approval के बाद ही, केवल `diagnose` के साथ। मेरी सलाह: चरण 2 के private कमांड इससे बेहतर और सुरक्षित हैं।
   - `vps-image-audit.yml`: inventory **नहीं** देता। केवल चार निश्चित service-status लेबल छापता है (`infrastructure/vps/IMAGE-AUDIT-SAFETY.md:14-17`), Director approval और `production` environment चाहिए। इसे **B11 से ठीक पहले** rollback images की तैयारी जाँचने के लिए (separate approval) चलाएँ।
   - **इस task में दोनों नहीं चलाए गए।**
6. **Catalyst (read-only):** Production environment और AppSail/Functions की सूची वही (AppSail 0, Functions 0); QuickML सूची के लिए कंसोल या नया scope। Credits/billing केवल कंसोल में (API नहीं)।

**बाद का gate:** भाग 1 §1 की हर UNVERIFIED पंक्ति या तो भरी जाए या "अब भी अज्ञात, जोखिम स्वीकार" लिखी जाए। **Rollback:** लागू नहीं।

### B1. GitHub: `main` की सुरक्षा (audit Batch 1, F-01, F-11)

**Approval:** Director। **समय:** 30 मिनट। **Downtime:** शून्य; पर direct push बंद होंगे।

- पहले (read-only): `gh api repos/NavaSanganakah-Multiventures/nasven-system/branches/main --jq .protected` अपेक्षित `false`।
- कमांड: ruleset पहले `disabled` में बनाएँ, जाँचें, फिर `active`:
  ```bash
  gh api repos/NavaSanganakah-Multiventures/nasven-system/rulesets --method POST --input .github/rulesets/main-ci.json
  ```
  (फ़ाइल `enforcement` मान बदलकर; अतिरिक्त: 1 approval, CODEOWNERS, force-push और delete बंद, (A) Batch 1)। Environments: `production`, `secrets-admin` पर `prevent_self_review` तभी जब दूसरा approver खाता हो; `staging` पर admin bypass बंद।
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

- अभी: production के 51 secrets में से 21 में 0 versions (जैसे `gemini-api-key`, `ai-key-encryption-secret`, `livekit-*`, `zoho-mail-*`, `google-oauth-*`), staging के सभी 50 खाली ((A) F-21)। `ADMIN_ALLOWED_IPS` का असली सूची-मान बाक़ी (`infrastructure/gcp/README.md:178`)।
- कदम: (1) VPS `.env` से **नाम** (मान नहीं) मिलाकर तय करें कि Cloud Run को कौन-से मान चाहिए; (2) prompt पर paste करने वाला `add()` सहायक (`infrastructure/gcp/README.md:95-102`) से version जोड़ें; (3) `API_PUBLIC_URL`, `ALLOWED_ORIGINS`, `ACCOUNT_LOGIN_URL` की असली मान VPS `.env` से मिलान (`README.md:123,179`); (4) per-secret `secretAccessor` जोड़कर फिर prefix-शर्त हटाना ((A) Batch 6 का सुरक्षित क्रम: जोड़ना, नई revision उठाकर जाँचना, तब हटाना; core deploy workflow 100% traffic देता है, इसलिए यह कदम Cloud Run के असली traffic-रहित रहते ही करें)।
- पहले-बाद: `gcloud secrets versions list <name>` (केवल गिनती/स्थिति); `gcloud secrets get-iam-policy <name>` में केवल इच्छित SA। Negative: `nasven-core-prod-run` का `worker/migration/backup` secrets पर पहुँच न होना।
- Gate: नई Core revision सभी mounted secrets के साथ उठे और `/health` हरा।
- Rollback: project policy का snapshot।

### B5. Database

**Approval:** Director। **समय:** 1 घंटा (+ restore drill 2 घंटे)। **Downtime:** शून्य (additive; पर पुराने VPS code के साथ संगतता पहले Neon branch पर जाँचें)।

- पहले (read-only): Neon में PITR स्थिति, नवीनतम backup की तारीख; production में migrations की वर्तमान संख्या; `SELECT` से उत्पाद पंक्ति `astro_deep_report` (migration `0106_astro_deep_report_product.sql`) मौजूद है या नहीं, और `payment_products` में उसका `notes.report_units`।
- कदम: (1) Neon का नया branch/backup बनाएँ और उस पर **restore drill** (Rule 11 §5); (2) उसी branch पर migrations `0112_system_jobs_claim_fencing.sql`, `0114_quickml_usage_ledger.sql`, `0115_report_entitlement_units.sql` लगाकर पूरा test suite (paid, unpaid, owner, same-org दूसरा, दूसरा-org); (3) पुराना VPS Core इसी schema के साथ चलता रहे यह branch पर सिद्ध; (4) तब production में एक मार्ग से (मौजूदा `db-migrate.yml`, जो production lock साझा करता है, `db-migrate.yml:1-4`); (5) यदि `astro_deep_report` पंक्ति या `report_units` गायब हो तो अलग, समीक्षित data-fix (exact SQL diff संस्थापक को दिखाकर)।
- Backfill का ध्यान: 0115 मौजूदा PAID पंक्तियों को कुल 2 इकाई देता है (migration टिप्पणी, `0115_report_entitlement_units.sql:1-12`); यह संस्थापक के "एक भुगतान = 2 रिपोर्ट" नियम के भीतर है।
- पहले-बाद: `system_jobs` में नए columns (`claim_token`, `lease_expires_at`, `attempt`); `payment` तालिका की नई इकाई columns; पुराने rows अपरिवर्तित (row-count समान)। Negative: VPS Core का `/health` और एक असली लॉगिन अब भी हरा।
- Rollback: migrations **forward-only**; विफलता पर Neon PITR से branch पर वापसी और forward-fix। कोई DROP नहीं।

### B6. heavy-worker और Cloud Tasks

**Approval:** हर चिह्नित कदम पर अलग ([FOUNDER APPROVAL])। **समय:** staging 3 घंटे, फिर production 2 घंटे। **Downtime:** शून्य (VPS worker चलता रहे)।

- कमांड और क्रम `infrastructure/gcp/heavy-worker-runbook.md` §3-4 (पंक्ति 53-140): `ENABLE_CLOUD_TASKS_API=1 bash infrastructure/gcp/bootstrap.sh --component worker --env staging apply` (API चालू), accounts/queue/IAM बनाना, service एक बार placeholder image से बनाना, secrets का prompt पर भरना, **Deploy Heavy Worker to Cloud Run** (पहले staging), फिर Core staging को `JOB_DISPATCH_MODE=cloud-tasks` पर लगाना।
- पहले-बाद (read-only): `gcloud run services get-iam-policy nasven-heavy-worker-staging --region asia-south1` में `allUsers` **नहीं**; `gcloud tasks queues describe nasven-jobs-staging --location asia-south1`।
- Positive: identity token के साथ `/health` 200; एक सिंथेटिक हिंदी Deep Report PDF शुरू से अंत तक (R2 में नई object, sha256 मिलान, owner-only download)। Negative: बिना identity `/health` और `/internal/jobs/run` 401/403; दोहराया callback (replay) job नहीं बदलता (`worker-callback-replay.yml`); timeout/OOM पर job FAILED और दोबारा प्रयास सही।
- मापन (मान्यता बदलने के लिए): PDF का active समय और peak memory (लागत गणना की "20 s" को बदलेगा)।
- Rollback: Core में `JOB_DISPATCH_MODE=direct` (VPS worker); queue pause; पिछली revision पर traffic (`heavy-worker-runbook.md:4-5`)। Production queue/service उसी क्रम में (staging के बाद)।

### B7. Vault से R2 (डेटा)

**Approval:** Director, और Q4 का आकार मिलने के बाद। **समय:** आकार पर निर्भर (UNVERIFIED); 50 GB मानें तो copy कुछ घंटे। **Downtime:** अंतिम delta के समय लिखना कुछ मिनट रोकना।

- पहले (read-only): B0 से फ़ाइल संख्या और आकार; private/public prefix का अनुपात; R2 bucket में अलग bucket और scoped token (`infrastructure/gcp/README.md:104`)।
- तरीका: R2 adapter का key layout VPS के साथ byte-for-byte समान है (`backend/services/core-api/src/core/adapters/storage/storage.r2.ts:5-6`), इसलिए **पहले VPS पर ही** `STORAGE_DRIVER=r2` पर जाएँ, Cloud Run cutover से अलग:
  1. `rclone copy /var/nasven/storage r2:<bucket> --checksum --immutable --dry-run`, फिर असली copy (कमांड संस्थापक को दिखाकर)।
  2. `rclone check /var/nasven/storage r2:<bucket> --one-way` से अंतर शून्य।
  3. छोटा write-freeze, अंतिम delta copy, VPS `.env` में `STORAGE_DRIVER=r2`, Core restart (मार्ग: मौजूदा `vps-secrets-sync.yml` या private SSH)।
  4. पुराना vault **read-only** रखें (rollback)।
- Positive: नई फ़ाइल R2 में बने; पुरानी निजी फ़ाइल presigned URL से owner को मिले। Negative: दूसरा user/दूसरा org वही फ़ाइल न पाए; private prefix सीधे public URL से न खुले।
- Rollback: `STORAGE_DRIVER=local` (vault read-only प्रति से; नई फ़ाइलें R2 में, मिलान करके वापस copy)।

### B8. Core की नई revision (अभी कोई traffic नहीं)

**Approval:** Director (`production` environment approval)। **समय:** 1 घंटा। **Downtime:** शून्य।

- अभी: Cloud Run पर पुरानी revision `00002` (commit `30b9a525`, main से पीछे), 100% traffic उसी पर ((A) F-13, F-22)।
- कदम: `core-api-vars` में नए keys (Cloud Tasks, scheduler OIDC, R2) का नया version; फिर **Deploy Core API to Cloud Run** (production)। **ध्यान:** यह workflow `gcloud run deploy` से नई revision पर तुरंत 100% Cloud Run traffic भेज देता है और smoke केवल `/live` और `/health` है (`.github/workflows/deploy-core-cloud-run.yml:157-202`); विफलता पर पिछली revision पर वापसी। चूँकि Cloud Run पर असली traffic अभी लगभग नहीं है ((A) F-22), यह स्वीकार्य है, पर उपयोगकर्ता traffic आने के बाद के लिए **अलग छोटा code PR** चाहिए जो `--no-traffic --tag candidate` से deploy करे और व्यवसायिक smoke के बाद ही traffic दे (worker workflow में यही पैटर्न है, `heavy-worker-runbook.md:126`)।
- Positive: `/live`, `/health`, और व्यवसायिक smoke: paid gate (unpaid को रिपोर्ट नहीं), 1 भुगतान = 2 PDF, 3रा अस्वीकृत, owner-only download। Negative: बिना token admin route 401/403; `*.run.app` सीधे protected route अस्वीकृत (Rule 02 §11.4)।
- Rollback: traffic पिछली revision पर (`gcloud run services update-traffic nasven-core-api --region asia-south1 --to-revisions <rev>=100`)।

### B9. Cloud Scheduler सक्रिय

**Approval:** Director। **समय:** 1 घंटा। **Downtime:** शून्य।

- कमांड `infrastructure/gcp/scheduler-runbook.md` §4 (पंक्ति 72-110): `bootstrap.sh --component scheduler --env production apply` (jobs **PAUSED** बनती हैं), Core में `SCHEDULER_AUTH=oidc` और audience/SA, नई Core revision, एक हाथ से `gcloud scheduler jobs run nasven-job-reconcile --location asia-south1`, फिर resume।
- Gate: दोहराया tick से दोहरा असर नहीं (lease); overdue alert (B3); Core के `scheduler.auth_denied` शून्य। **"एक active writer":** जब Cloud Run tick चले, VPS का in-process timer बंद हो (रोकने का मार्ग: VPS Core में `PLATFORM` के अनुसार; UNVERIFIED कि live में timer चल रहा है), नहीं तो दो लेखक।
- Rollback: jobs pause; VPS timer वापस।

### B10. Staging निर्णय और proof

**Approval:** Director (नया resource: staging service, Neon branch)। **समय:** 3 से 4 घंटे। **Downtime:** शून्य।

- निर्णय: [Rule 05](../rules/05-deployment.md) §2.2 के cutover gates को staging smoke और load proof चाहिए, इसलिए **न्यूनतम staging बनाना अनुशंसित** (min 0, idle ₹0): Neon staging branch (masked डेटा), `nasven-core-api-staging` (`heavy-worker-runbook.md:94` का एक-बार का bootstrap), staging secrets नए मान से (prod मान कॉपी नहीं, `infrastructure/gcp/README.md:129`)।
- परीक्षण: login/OIDC, भुगतान और webhook (test fixtures पर replay), रिपोर्ट, admin guard, FCM, mail; सीमित load (p95, 5xx), लागत। सबूत PR/issue में।
- Rollback: staging service और branch delete।

### B11. Domain cutover और webhooks

**Approval:** Director, और [Rule 05](../rules/05-deployment.md) §2.2 के **सभी gates** (DNS, IAM, secrets के अलग approval भी)। **समय:** 2 घंटे सक्रिय + निगरानी। **Downtime:** कुछ सेकंड (अनुमान, TTL पर निर्भर)।

- पहले gate: B1 से B10 पूरे; `vps-image-audit.yml` से rollback images की जाँच (B0 देखें); DNS/`api` का वर्तमान record दर्ज; TTL कम करना।
- मार्ग: Cloud Run की asia-south1 में domain mapping नहीं है, इसलिए **Cloudflare से proxy** (Worker route जो Host header ठीक करके Cloud Run तक भेजे) या global Load Balancer (स्थायी मासिक खर्च) ([gcp README](../infrastructure/gcp/README.md) §8)। अनुशंसा: Worker proxy (कोई नया स्थायी खर्च नहीं), Cloudflare Access (service token) और Core में `Cf-Access-Jwt-Assertion` का अपना सत्यापन ([Rule 02](../rules/02-security.md) §11.3)। Client IP Cloud Run पर कैसे दिखेगा यह UNVERIFIED, इसलिए admin IP allowlist को एकमात्र नियंत्रण न मानें (§11.4)।
- **Direct-origin bypass बंद:** `*.run.app` URL से protected route का negative test (401/403) या ingress प्रतिबंध; नतीजा दर्ज।
- कदम (path-वार canary): पहले पढ़ने वाले routes (`/health`, सार्वजनिक), फिर login, अंत में **भुगतान और webhook एक साथ** (हर workflow का एक ही active writer, `rules/05-deployment.md:118-120`)। Razorpay/Zoho में URL वही (hostname वही), इसलिए dashboard बदलाव नहीं; पहले test mode में signature और replay।
- पहले-बाद (read-only): Cloudflare DNS/route का snapshot; Cloud Run request_count और 5xx (Monitoring); VPS के request logs में गिरावट (`cloudflared` logs, `sudo docker compose logs --tail=50 cloudflared`)।
- Health gates: 24 घंटे p95 और 5xx सीमा के भीतर; शून्य webhook विफलता; पहली असली भुगतान-रिपोर्ट निर्बाध; लागत अनुमान के भीतर।
- **Rollback window:** 14 दिन (मेरा प्रस्ताव, संस्थापक तय करे)। इस दौरान VPS, tunnel, पुराना vault (read-only) और `VPS_DEPLOY_ENABLED` का रास्ता चालू रहें। Rollback: Cloudflare route/DNS पुराने tunnel लक्ष्य पर; webhooks वही hostname पर लौटते हैं।

### B12. बाक़ी VPS घटक (अलग-अलग छोटे batch)

हर एक अलग approval और अलग rollback।

| Batch | काम | Gate और rollback |
|---|---|---|
| B12a | Caddy/panel domains को Cloudflare पर (V04, V06); panel की domain सूची export | हर domain: redirect/TLS/origin-bypass test; पुराना DNS record वापस (TTL कम) |
| B12b | Backup Job (`pg_dump`, encrypted) + R2 + restore drill (V13); वैकल्पिक AWS S3/Lambda verify | **restore सफल** होने से पहले VPS timer बंद न हो; दो identities |
| B12c | Prometheus/Kuma/helper हटाना (V14, V15) | नया uptime alert सिद्ध; helper का असली स्थान ढूँढकर (यहाँ `nasven` project में कोई compute नहीं) |
| B12d | Cowork/Oracle (V21, V23): runtime का निर्णय, Neon checkpoint, private Cloud Run | **अवरुद्ध** जब तक runtime चुना न जाए; synthetic thread, approval/resume, दोहरा tool-effect शून्य; Oracle rollback |
| B12e | Vishtuti (V22): model R2 में, Oracle बंद | Q7 का निर्णय; model का checksum |
| B12f | LiveKit/coturn/Asterisk/WireGuard (V16 से V19) | Q1, Q2 के बाद: LiveKit Cloud परीक्षण या feature स्थगित; WireGuard peers का traffic शून्य |
| B12g | Scraper (V20) | स्थगित, या isolated Cloud Run Job + egress deny |
| B12h | SMTP (V24) | Zoho Mail path से test mail; पुराना SMTP host window तक |

### B13. Secrets rotation और VPS पहुँच revoke

**Approval:** Director। **समय:** 3 से 4 घंटे। **Downtime:** JWT/OIDC key बदलने पर सत्र समाप्त (अनुमान: उपयोगकर्ता दोबारा login)।

- क्रम: Secret Manager में नया version, नई Core revision pinned, सत्यापन, तब पुराना revoke। जो VPS `.env` में रहे: JWT और refresh secrets, OIDC private key, DB password (Neon role), R2 keys, internal worker secret, `ADMIN_EMERGENCY_KEY`, tunnel token, Cloudflare API token, Razorpay/Zoho webhook और API secrets, `BACKUP_PASSPHRASE` (सावधानी: बदलने पर पुराने backups पढ़ने के लिए पुराना passphrase अलग रखना या फिर से encrypt करना; retention तक)।
- Revoke: VPS, Oracle, GCP host की SSH keys; tunnel token; GitHub secrets `VPS_*`, `ORACLE_*`, `GCP_*` (रजिस्ट्री: `rules/24-github-actions-secrets-mandatory.md`); `VPS_DEPLOY_ENABLED` चर; sync identity `nasven-github-sync` की ज़रूरत पर पुनर्विचार ((A) F-10)।
- Gate: पुराने मान से Core का कोई प्रमाणीकरण सफल नहीं (negative); नए से सब सफल।
- Rollback: rotation के बाद पुराने मान लौटाए नहीं जाते; विफलता पर नया version ही सुधारें।

### B14. VPS, Oracle, GCP helper delete

**Approval:** Director, **§4 की पूरी checklist** के बाद ही। **समय:** 1 घंटा। **Downtime:** शून्य (कोई traffic नहीं)।

- कदम: (1) instance **stop**, 7 दिन देखना (प्रस्ताव); (2) अंतिम encrypted snapshot कितने दिन रखना है संस्थापक तय करे (snapshot में `.env` की प्रति होती है, इसलिए secret की तरह संभालें); (3) delete: Lightsail instance, static IP, snapshots, Lightsail firewall; Oracle instance; GCP helper; (4) Cloudflare में `api` tunnel record और tunnel हटाना; (5) WireGuard keys नष्ट; (6) billing/budget रिपोर्ट से शून्य खर्च सत्यापन।
- Gate (read-only): provider console में कोई चालू instance, static IP, snapshot, storage बाक़ी नहीं; अगला पूरा बिल चक्र।
- Rollback: **नहीं** (अपरिवर्तनीय), इसलिए यही अंतिम और अलग approval।

## 4. VPS delete की अंतिम checklist (हर पंक्ति के साथ प्रमाण दर्ज)

आधार: handoff §10 और [Rule 05](../rules/05-deployment.md) §2.2 खंड 4।

| # | शर्त | प्रमाण/जाँच |
|---|---|---|
| 1 | VPS पर traffic शून्य: लगातार 14 दिन (प्रस्ताव) और कम से कम एक पूरा मासिक बिलिंग चक्र (लगभग 31 दिन) | Cloudflare analytics + VPS के Caddy/tunnel/API logs में केवल health; B0 वाले कमांड दोहराना |
| 2 | कोई cron, timer, process, पोर्ट, domain, webhook, DNS निर्भरता नहीं | `systemctl list-timers`, `crontab -l`, `ss -lntup`, DNS की पूरी सूची में VPS लक्ष्य शून्य, Razorpay/Zoho dashboards |
| 3 | डेटा R2/Neon में, checksum सहित | `rclone check` शून्य अंतर; Neon backup और PITR |
| 4 | Restore drill सफल (DB और vault), नई जगह पर | drill रिपोर्ट (Rule 11 §5); RTO मापा हुआ |
| 5 | Backup का नया मार्ग चल रहा, alert सिद्ध | पिछले 7 बैकअप की तारीखें; परीक्षण alert |
| 6 | हर secret rotate, VPS `.env` में कुछ वैध नहीं | B13 का negative test |
| 7 | SSH, tunnel token, `.env` revoke | provider में authorized keys; tunnel हटा |
| 8 | GitHub से VPS secrets और workflows हटे (या अक्षम) | `gh api repos/NavaSanganakah-Multiventures/nasven-system/actions/secrets` के **नाम** (मान नहीं) में `VPS_*`, `ORACLE_*`, `GCP_*` नहीं |
| 9 | LiveKit/coturn/Asterisk का लिखित मार्ग या स्थगन | संस्थापक का लिखित निर्णय (Q1, Q2) |
| 10 | Cowork checkpoint और Vishtuti model सुरक्षित/निर्णीत | export के checksum; Q5, Q7 |
| 11 | Billing बंद (Lightsail, static IP, snapshots) | provider billing, अगला बिल चक्र |
| 12 | **Oracle** host: V21, V22 खाली, डेटा export, SSH revoke | उपरोक्त 3, 7, 10 |
| 13 | **GCP helper host**: नया uptime alert सिद्ध, host का असली स्थान मिला और हटा | Monitoring alert परीक्षण; console में instance शून्य |
| 14 | रोलबैक विंडो पूरी, Director का लिखित "delete" approval | PR/issue में रिकॉर्ड |

## 5. Code और docs की सफ़ाई (सब "बाद के PR", अभी कोई बदलाव नहीं)

**कब:** cutover और rollback window **पूरी होने के बाद** ही (B11 + 14 दिन), ताकि rollback रास्ता न टूटे। हर PR छोटा (Rule 08: 400 पंक्ति, 8 फ़ाइल), हर एक में SERVICE-MAP का संबंधित भाग।

| PR | कब | क्या हटाना/बदलना (फ़ाइल-वार) |
|---|---|---|
| C1 docs | B11 के ठीक बाद | `rules/03-infrastructure-vps.md` (VPS को एकमात्र backend host बताने वाले खंड पुनर्लिखित, §0, §2 ports, §3 Caddy, §4, §5, §7 helper), `rules/05-deployment.md` (§2 VPS मार्ग, §2.2 खंड 2), `rules/11-disaster-recovery.md` (§1-5 का VPS baseline), `rules/18-runtime-portability.md` §6, `rules/24-github-actions-secrets-mandatory.md` (VPS/ORACLE/GCP secrets की सूची), `rules/00-SAMVIDHAN.md` §1.2, `infrastructure/DEPLOYMENT-PORTABILITY.md`, `infrastructure/SECRET-MANAGER-MIGRATION.md` (VPS credential delivery), `AI_INSTRUCTIONS.md`, `AGENTS.md`, `infrastructure/docker/README.md`, `infrastructure/vps/README.md` |
| C2 workflows | window के बाद | हटाएँ: `deploy-vps.yml`, `vps-secrets-sync.yml`, `vps-diagnose.yml`, `vps-image-audit.yml` (+ `infrastructure/scripts/prepare-vps-image-audit.sh`, `summarize-vps-image-audit.sh`, `validate-image-audit-inputs.sh`, `check-rollback-images.sh`, `docker-image-rollback.sh` और उनके `backend/tests/test-*image*.sh`), `secrets-sync.yml` (retired Worker), `tunnel-config.yml`, `mesh-wireguard.yml`, `gcp-ops.yml` (crewai/SSH), `uptime-monitor.yml`, `deploy-cowork.yml` और `deploy-vishtuti.yml` (Oracle बंद होने पर)। बदलें: `cloudflare-inspect.yml` (origin जाँच वाला हिस्सा हटाना), `db-migrate.yml` (शीर्ष की VPS पंक्ति), `secrets-check.yml` (हटाए secrets के नाम), `release-check.yml` और `workflow-policy.yml` (जहाँ VPS workflows नामित हों, जाँचकर) |
| C3 infra | window के बाद | हटाएँ/archive: `infrastructure/pm2/`, `infrastructure/caddy/`, `infrastructure/vps/`, `infrastructure/mesh-network/`, `infrastructure/coturn/`, `infrastructure/livekit/` (LiveKit Cloud होने पर), `infrastructure/vishtuti/`, `infrastructure/scraper/` (स्थगित तो archive), `infrastructure/monitoring/uptime-kuma/`, `infrastructure/backups/full-vps/` और पुराने `nasven-backup-engine.sh`, `r2-backup.sh` (नया Job आने पर), `infrastructure/cloud-run/` (पहले से deprecated, archive)। `infrastructure/scripts/`: हटाएँ `auto-deploy.sh`, `docker-deploy.sh`, `remote-deploy.sh`, `setup-vps.sh`, `setup-coturn.sh`, `setup-livekit.sh`, `setup-staging.sh`, `setup-instant-replication.sh`, `clone-prod-to-staging.sh`, `sync-vps-env.sh`, `vps-*.sh`, `vps-verify-sync.ts`, `pack-app-secrets.py`, `system/` (सब), `node22-runtime.sh` (उपयोग जाँचकर); **रखें** `migrate-db.sh` (यदि Cloud Run Job उसे चलाए)। `infrastructure/monitoring/alerts.yml` को नए Monitoring policy के स्रोत-दस्तावेज़ में बदलकर |
| C4 compose और code | window के बाद, Rule 18 (portability) के संशोधन सहित | `docker-compose.yml` से `caddy`, `cloudflared`, `postgres` (`local-db`) और उनके volumes हटाकर केवल स्थानीय विकास के लिए `api` + `heavy-worker` (आज `PLATFORM: vps` env हटे)। Core: `PYTHON_WORKER_URL` का loopback:8000 वाला default (`core/config/env.ts:152`) और `direct` dispatch मार्ग हटाना (kill switch की ज़रूरत न रहने पर), `SCHEDULER_AUTH=secret` (VPS-only) मोड, in-process `scheduler.node.ts` (स्थानीय विकास के लिए रखना है या नहीं संस्थापक तय करे), local-vault storage driver को production में अस्वीकार रखना (preflight पहले से `cloud-run-preflight.ts:75`)। `modules/hosting/` (Caddy apply) Q8 के निर्णय पर। `modules/telephony/livekit.controller.ts` **रखें** (token बनाता है) |

**नई स्पष्ट संरचना (कौन-सा module किस platform पर):**

| Module/कार्य | Platform |
|---|---|
| `backend/services/core-api` | Cloud Run (`nasven-core-api`) |
| `backend/services/heavy-worker` | Cloud Run private + Cloud Tasks |
| `backend/services/heavy-worker/langgraph_cowork` | Cloud Run private (runtime निर्णय के बाद); इसे `heavy-worker` के नीचे से अलग `backend/services/cowork` में ले जाना अलग PR |
| `frontend/apps/*` | Cloudflare Workers |
| Migration/backup | Cloud Run Jobs |
| Tick | Cloud Scheduler |
| Files | Cloudflare R2 (private) |
| DB | Neon |
| Secrets | Secret Manager + WIF |
| Logs/alerts | Cloud Logging/Monitoring (+ वैकल्पिक AWS alert) |
| AI | Gemini/Vertex (मुख्य); QuickML (मापा, default OFF) |
| Media | LiveKit Cloud या स्थगित |

## 6. खुले जोखिम, संस्थापक के निर्णय और UNVERIFIED सूची

### 6.1 जोखिम (जो योजना बदल सकते हैं)

| जोखिम | प्रभाव | कमी |
|---|---|---|
| `main` पर कोई protection नहीं, WIF चौड़ा ((A) F-01, F-02) | कोई भी बदलाव बिना review | B1, B2 पहले |
| असली traffic अब भी VPS पर; Cloud Run पर 7 दिन में लगभग 30 अनुरोध ((A) F-22) | cutover का पहला असली परीक्षण | canary, path-वार |
| Cloud Run `allUsers` invoker + ingress `all` ((A) F-13) | सुरक्षा पूरी तरह app-स्तर auth पर | Cloudflare Access + token सत्यापन + negative test |
| Google GenAI credits का दायरा UNVERIFIED | Cloud Run खर्च ग्राहक को सीधे | budget सीमा और kill switch (B3) |
| Cowork runtime अनिर्णीत | B12d अवरुद्ध, Oracle टिका | निर्णय अलग PR/ADR में |
| LiveKit/Asterisk की live स्थिति अज्ञात | VPS अटका रह सकता है | Q1, Q2 |
| Vault आकार अज्ञात | B7 का समय/लागत | B0 |
| Restore कभी सिद्ध नहीं | delete असुरक्षित | B5 और B12b के drills |
| Neon DB role/URL rotation से सत्र-व्यवधान | थोड़ा downtime | B13 में योजना के साथ |
| Rule 08 सीमा (दो plan फ़ाइलें + SERVICE-MAP) | review कठिन | PR विभाजन या लिखित अपवाद |

### 6.2 संस्थापक के निर्णय (प्राथमिकता-क्रम में)

1. **B0 कैसे चले:** private operator कमांड (सलाह) बनाम `vps-diagnose.yml` (`diagnose`), और कौन पहुँच देगा।
2. **Q1 LiveKit** अभी या स्थगित; **Q2 Asterisk** live है या नहीं (दोनों VPS को पूरी तरह हटाने का निर्णय तय करते हैं)।
3. **Rule 08:** इस plan PR को विभाजित करना या लिखित अपवाद।
4. **Q3 panel domains** की live सूची; **Q4 vault** का आकार और retention।
5. **Q5 Cowork** threads और runtime का निर्णय (licensed Agent Server बनाम custom)।
6. **Q7 Vishtuti** रखें या संग्रह; **Q6 scraper**; **Q8 panel module**।
7. Rollback window की लंबाई (प्रस्ताव 14 दिन + एक मासिक चक्र) और दूसरा approver खाता (B1)।
8. Google credits का दायरा (कंसोल में देखकर बताना), और खर्च-सीमा के स्वचालन पर सहमति (B3)।
9. Q9 दूसरा स्वतंत्र uptime channel चाहिए या नहीं।

### 6.3 UNVERIFIED सूची और उसे बंद करने की विधि

| UNVERIFIED तथ्य | बंद करने की विधि |
|---|---|
| Traffic असल में कहाँ (api DNS, Cloud Run बनाम VPS) | Cloudflare dashboard में DNS/route (B0.3); Cloud Run request_count |
| Panel domains की live सूची, Caddy का वास्तविक config | B0.2 (`ls /etc/ssl/nasven`, Caddy validate) |
| PM2 frontend entries चल रही हैं या नहीं | B0.2 (`ss -lntup`, `docker ps`) |
| local PG/staging/replication में डेटा | B0.2 और table-गणना (private) |
| Vault आकार और फ़ाइल संख्या | B0.2 (`du`, `find`) |
| Backup timer, Prometheus, coturn, LiveKit, scraper असल में चल रहे हैं | B0.2 (`systemctl list-timers`, `docker ps`) |
| Asterisk/WireGuard live | B0.2 (`wg show`, सेवा सूची) और Q2 |
| GCP helper host का स्थान (यहाँ `nasven` में कोई compute नहीं) | दूसरे projects की सूची या संस्थापक से |
| SMTP का असली host | VPS `.env` में केवल **नाम/host** देखना (मान नहीं छापना) |
| Razorpay/Zoho webhook URL | dashboards |
| `VPS_DEPLOY_ENABLED` का मान | GitHub Actions variables (नाम/मान दोनों केवल Director देखे) |
| Google GenAI और Catalyst credits का दायरा/तारीख | Google Cloud Billing और Catalyst console (API नहीं) |
| LiveKit Cloud की वर्तमान शर्तें/TURN | LiveKit के आधिकारिक दस्तावेज़ से जाँच |
| R2, Cloud Monitoring, Secret Manager की दरें | प्रकाशित pricing पेज, फिर पहले 30 दिन का billing export |
| Cloud Run पर client IP कैसे दिखेगा | staging में परीक्षण (Rule 02 §11.4) |
| Cowork checkpoint का स्थान/आकार | Oracle host पर private जाँच |

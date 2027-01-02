# VPS खाली करने की योजना (भाग 1): inventory और प्रति-सेवा platform निर्णय

**स्थिति:** PLAN ONLY। इस फ़ाइल से कोई cloud, VPS, DNS, IAM, secret या खर्च नहीं बदलता। हर live कदम अलग Director approval के बाद ही चलेगा (exact diff दिखाकर)।
**तारीख:** 2027-01-02। **आधार:** `main` @ `dd29c094`। **अन्य भाग:** [1ख लागत/IAM/rollback](vps-retirement-plan-costs.md), [2 batch क्रम](vps-retirement-plan-batches.md), [3 delete checklist, cleanup, जोखिम](vps-retirement-plan-closeout.md)।
**भाषा और सीमा:** इसमें कोई secret, token, IP, project/org number, पूरा service-account email या PAN/TAN नहीं है, और न जोड़ा जाए ([Rule 19](../rules/19-no-secrets-in-repo.md), [Rule 24](../rules/24-github-actions-secrets-mandatory.md))।

## 0. संस्थापक के निर्णय (2027-01-02) और प्रमाण-चिह्न

संस्थापक का कथन: "Staging wala kam nahin chahie abhi; repository ko public hi rahane do; calling ke liye LiveKit, cable storage, SIP nahin chahie।" इस योजना में अर्थ:

1. **Staging अभी नहीं।** हर batch सीधे production पर, पर [भाग 2](vps-retirement-plan-batches.md) §3 का **सुरक्षा-मानक** लागू (`--no-traffic` revision, tagged smoke, चरणबद्ध traffic, एक-command rollback; Neon branch/backup और restore drill अनिवार्य)। नया staging resource नहीं बनेगा (V09 केवल हटेगा)।
2. **Repository public रहेगी।** इसलिए live inventory (B0) और कोई भी संवेदनशील output public workflow log में नहीं; encrypted-output workflow `vps-inventory.yml` या private operator commands से। `vps-diagnose.yml` और `cloudflare-inspect.yml` केवल ऐसे output के लिए जिसमें संवेदनशील जानकारी न हो।
3. **Calling stack retire, migrate नहीं:** LiveKit (V18), coturn (V19), SIP/Asterisk/PBX (V17), और उन्हीं के लिए बना WireGuard mesh (V16)। "cable storage" को **call recording storage** पढ़ा गया है (यह व्याख्या PR में लिखी है; संस्थापक गलत हो तो बताएँ)। Consultation-call feature बंद; `plan/stateless-compute.md:102` (LiveKit के लिए एक VPS) इस निर्णय से **superseded** है।
4. **केवल एक VPS बचा है (संस्थापक का कथन 2027-01-02):** AWS Lightsail, जिस पर Core API चलता है। **Oracle VPS** (Cowork LangGraph और Vishtuti) और **GCP helper VPS** (Uptime Kuma) **delete हो चुके हैं**, इसलिए योजना में उनके batches/checklist पंक्तियाँ "N/A (हटाया जा चुका)" हैं और उनसे जुड़े workflows/code/docs "मृत रास्ते" के रूप में [भाग 3](vps-retirement-plan-closeout.md) §5 की सफ़ाई सूची में हैं। (G) GCP `nasven` project में पहले से कोई compute instance नहीं मिला; Oracle का live सत्यापन नहीं हुआ, यह केवल संस्थापक का कथन है।

संस्थापक का लक्ष्य: VPS खाली करके हटाना, और हर सेवा के लिए सही platform चुनना। नियम: एक कार्य, एक platform ([SERVICE-MAP](../infrastructure/SERVICE-MAP.md) §4)।

| चिह्न | अर्थ |
|---|---|
| (R) | इस repo की फ़ाइल, `path:line`, `main` @ `dd29c094`। फ़ाइल का होना cloud की आज की स्थिति नहीं बताता |
| (G) | Google Cloud read-only जाँच, 2027-01-02 (services, jobs, scheduler, compute की सूची इस run में दोबारा चलाई) |
| (A) | 2027-01-02 का read-only audit (`F-xx` क्रमांक), repo के बाहर रखा गया |
| (H) | 2027-01-01 का handoff, आज दोबारा सत्यापित नहीं |
| (F) | संस्थापक का कथन, राशि/तारीख अनसत्यापित |
| **UNVERIFIED** | live स्थिति अज्ञात; बंद करने की विधि भाग 3 §6 में |

**मुख्य निष्कर्ष (सारांश):**

1. VPS पर repo के प्रमाण से **33 घटक** हैं (नीचे §1)। इनमें से **18 की live स्थिति UNVERIFIED** है, क्योंकि live host पर कोई जाँच नहीं हुई (SSH निषेध)।
2. Cloud Run पर 7 दिन में लगभग 30 अनुरोध आए ((A) F-22), इसलिए असली traffic अब भी VPS पर माना जाए (अंतिम ज्ञात (H)); DNS प्रमाण अभी नहीं है ((A) F-U7)।
3. `main` में heavy-worker + Cloud Tasks और Cloud Scheduler का code और runbook merge हैं (merge `b1312f4a`, `124e2418`), पर **कुछ deploy नहीं हुआ** ((G): Cloud Run पर केवल `nasven-core-api`, Jobs 0, Scheduler jobs 0)।
4. **कोई VPS घटक Catalyst AppSail की कसौटी पर खरा नहीं उतरता** (§2.3)। इसलिए VPS हटाने में Catalyst की कोई अनिवार्य भूमिका नहीं है। QuickML अलग AI-कार्य है (default OFF) और VPS retirement से बंधा नहीं।
5. सबसे कठिन: Cowork LangGraph। उसका runtime Oracle पर था और Oracle अब नहीं है, इसलिए **Cowork आज चल रहा है या नहीं अज्ञात है**; Cloud Run पर लाना या स्थगित रखना संस्थापक का निर्णय है ([भाग 3](vps-retirement-plan-closeout.md) §6.1 जोखिम)। Calling stack (LiveKit/coturn/Asterisk/mesh) retire होगा, migrate नहीं।
6. **Rule 08 (400 पंक्ति, 8 फ़ाइल) और विभाजन:** पूरी योजना एक PR में रखने से सीमा पार होती, इसलिए सामग्री 4 फ़ाइलों में बाँटी गई (भाग 1, 1ख, 2, 3; हर एक 45 से 215 पंक्ति) और कुल 5 फ़ाइलें बदली हैं (SERVICE-MAP सहित)। यह एक local commit है। Push के समय **क्रमबद्ध (stacked) PR** बनें, हर एक 400 पंक्ति से नीचे: PR-A = भाग 1 + SERVICE-MAP (लगभग 200 पंक्ति), PR-B = भाग 1ख + भाग 2 (लगभग 255), PR-C = भाग 3 (लगभग 100)। फ़ाइलों के बीच लिंक हैं, इसलिए PR इसी क्रम में merge हों। यदि संस्थापक एक PR चाहें तो Rule 08 का उनका **लिखित अपवाद** चाहिए (निर्णय संस्थापक का)।

## 1. VPS की पूरी inventory

VPS = AWS Lightsail (2 vCPU, 2 GB RAM, 60 GB SSD, प्रति माह $12 मूल्य, `infrastructure/vps/README.md:4,44`)। Oracle host और GCP helper host **delete हो चुके** (संस्थापक 2027-01-02); नीचे उनकी पंक्तियाँ ऐतिहासिक संदर्भ के लिए हैं और "हटाया जा चुका" चिह्नित हैं। "निर्भर" स्तंभ बताता है कि इसके बंद होने पर क्या टूटेगा।

| ID | घटक | क्या करता है | डेटा-वर्ग | निर्भर | प्रमाण |
|---|---|---|---|---|---|
| V01 | Core API container `api` | Hono API, auth, payment, webhook, loopback:3000 | PII, भुगतान, secret | सभी frontends, मोबाइल, webhooks, heavy-worker callback | `docker-compose.yml:27-53`; `Dockerfile:1-24`; PM2 legacy `infrastructure/pm2/ecosystem.config.js:19-28` |
| V02 | heavy-worker `heavy-worker` | FastAPI + WeasyPrint: PDF, OCR, import; loopback:8000, 1 worker, semaphore 2 | PII (जन्म-विवरण, रिपोर्ट) | V01 (`PYTHON_WORKER_URL`), vault, R2 | `docker-compose.yml:55-83`; `backend/services/heavy-worker/Dockerfile:8-60`; `backend/services/heavy-worker/app/main.py:137,147,172`; PM2 `ecosystem.config.js:97-110` |
| V03 | `migrate` one-shot | हर VPS release पर schema migration, Neon सीधा | आंतरिक (schema) | V01 release; `db-migrate.yml` भी | `docker-compose.yml:85-99`; `.github/workflows/db-migrate.yml:1-6` |
| V04 | Caddy + hosting panel | 80/443, panel से बना Caddyfile, Origin CA certs, `hosting_domains` तालिका; helper से reload | सार्वजनिक; TLS private keys (secret) | panel domains की सूची (UNVERIFIED), V18 का `livekit.` subdomain | `docker-compose.yml:101-111`; `infrastructure/caddy/Caddyfile:1-5` (11 domain block: पंक्ति 37, 46, 57, 68, 79, 90, 99, 108, 119, 130, 141); `backend/services/core-api/src/modules/hosting/hosting.caddy.service.ts:193`; `infrastructure/scripts/system/0007_install_hosting_panel_helper.sh:1-13`; `rules/03-infrastructure-vps.md:59-67` |
| V05 | `cloudflared` tunnel | `api.nasven.com` को VPS की loopback:3000 से जोड़ता (बाहर जाने वाला tunnel) | secret (tunnel token) | DNS का `api` record, webhooks | `docker-compose.yml:113-121`; `infrastructure/docker/README.md:25`; `.github/workflows/tunnel-config.yml:1-8` |
| V06 | Frontend PM2 entries (legacy) | admin 3100, site 3001, navasanganakah 3002, yagya 3105, astrology 3104 | सार्वजनिक | V04 के panel blocks | `ecosystem.config.js:32-95`; Rule 03 कहता है VPS कोई frontend नहीं चलाता `rules/03-infrastructure-vps.md:17-19,52-57`; `infrastructure/scripts/docker-deploy.sh:192-195` इन्हें हटाता है। Caddyfile से विरोध: live में कुछ चलता है या नहीं UNVERIFIED |
| V07 | Host legacy: PM2, systemd, swap, Docker | bootstrap का बचा हुआ host काम | आंतरिक | कोई नहीं (V01 तक compose ले चुका) | `infrastructure/vps/README.md:25-28,100-101`; `infrastructure/scripts/system/0001_*.sh`, `0010_*.sh`, `0013_*.sh` |
| V08 | Local PostgreSQL (legacy) | compose `local-db` profile और host PG; production नहीं | PII (यदि पुराना डेटा बचा हो) | कोई नहीं (Neon authoritative) | `docker-compose.yml:123-139`; `infrastructure/vps/README.md:25`; `rules/03-infrastructure-vps.md:14-16`। पुराना डेटा बचा है या नहीं UNVERIFIED |
| V09 | Staging DB/storage (VPS) | `nasven_staging_db`, `/var/nasven/storage_staging`, port 3001 sandbox | PII (prod clone का जोखिम) | `clone-prod-to-staging.sh` | `infrastructure/scripts/setup-staging.sh:16-22`; `infrastructure/scripts/system/0004_setup_staging_and_cdc_sync.sh:1-18` |
| V10 | Replication और cron sync | lsyncd, logical replication, हर 5 मिनट cron sync दूसरे VPS को | PII | दूसरा target VPS (UNVERIFIED कि है) | `infrastructure/scripts/system/0005_setup_instant_lsyncd_and_logical_replication.sh:15-16`; `infrastructure/scripts/vps-cron-sync.sh:5`; `rules/03-infrastructure-vps.md:97-99,113` |
| V11 | Storage vault | `/var/nasven/storage` bind mount; private PDFs और public media | PII, निजी रिपोर्टें | V01, V02, backups | `docker-compose.yml:23,43,73`; `backend/services/core-api/src/core/config/env.ts:160-166`; `backend/services/core-api/src/core/adapters/storage/index.ts:47-50`। आकार UNVERIFIED |
| V12 | In-process scheduler | `setInterval` से outbox/events; Cloud Run पर बंद | आंतरिक | event outbox | `backend/services/core-api/src/core/adapters/scheduler/scheduler.node.ts:5,21`; `.../scheduler/index.ts:38` |
| V13 | Backups | रात 02:30 IST systemd timer (full-VPS), `pg_dump` + vault + `.env` + certs, AES-256 से R2 | PII, secret (`.env` प्रति) | R2 bucket, `BACKUP_PASSPHRASE` | `infrastructure/backups/full-vps/systemd/nasven-full-backup.timer:5`; `infrastructure/backups/nasven-backup-engine.sh:1-34`; `infrastructure/backups/r2-backup.sh:1-37`; `infrastructure/CORE-BACKUP-HOST-GUARD.md:1-10`। timer असल में चालू है या नहीं UNVERIFIED |
| V14 | Prometheus + alert rules | loopback:3000 `/metrics` scrape; 6 alerts (API down, 5xx, p95, DB pool, mock store, webhook) | आंतरिक | कोई alert-receiver (UNVERIFIED) | `infrastructure/monitoring/prometheus.yml:18-29`; `infrastructure/monitoring/alerts.yml:9-60`। compose में सेवा नहीं, चलता है या नहीं UNVERIFIED |
| V15 | GCP helper VPS (Uptime Kuma), **हटाया जा चुका (संस्थापक 2027-01-02)** | बाहरी uptime monitor, loopback:3001, कोई prod secret नहीं | आंतरिक | alert चैनल | `rules/03-infrastructure-vps.md:108-127`; `infrastructure/monitoring/uptime-kuma/docker-compose.yml:11-15`; `.github/workflows/uptime-monitor.yml:1-8`। (G) `nasven` project में कोई compute instance नहीं, इसलिए host किसी और project में है या है ही नहीं: UNVERIFIED |
| V16 | WireGuard mesh | AWS hub और GCP node के बीच private link (UDP 51820) | आंतरिक, secret (keys) | V17 (ARI), V15 | `infrastructure/mesh-network/README.md:7-14`; `.github/workflows/mesh-wireguard.yml:1-11` |
| V17 | Asterisk/PBX | SIP/ARI (port 8088); repo में केवल scripts और secrets-नाम, Core code में ARI उपयोग नहीं मिला | PII (call), secret | V16 | `infrastructure/mesh-network/README.md:12,64-65`; `.github/workflows/gcp-ops.yml:5,77-83` (`remove-asterisk` purge action है); `rules/24-github-actions-secrets-mandatory.md:134-136`। live में है या नहीं UNVERIFIED |
| V18 | LiveKit server | WebRTC signaling 7880, TCP 7881, UDP 50000-60000; Core केवल token बनाता है | PII (consultation media) | V04 `livekit.` block, V19, consultation feature | `infrastructure/livekit/livekit.yaml:6-11`; `infrastructure/caddy/Caddyfile:79-87`; `backend/services/core-api/src/modules/telephony/livekit.controller.ts:12,67`; `infrastructure/scripts/system/0002_setup_livekit_server.sh:140`। Secret Manager में LiveKit keys के 0 versions ((A) F-21) और `required:false` (`infrastructure/gcp/core-api-runtime.json:72-77`): Cloud Run पर यह feature अभी बंद है। VPS पर असल उपयोग UNVERIFIED |
| V19 | coturn (TURN/STUN) | TURN 3478/5349, relay ports 50000-60000 | आंतरिक | V18 | `infrastructure/coturn/turnserver.conf:5-9`; `infrastructure/scripts/setup-coturn.sh:62`। चालू है या नहीं UNVERIFIED |
| V20 | Scraper (Crawl4AI) | client-work के लिए Chromium scraper, loopback:11235, 3 GB memory सीमा | आंतरिक (client की public साइटें) | `modules/client-work` | `infrastructure/scraper/docker-compose.yml:29-39`; `infrastructure/scraper/README.md:1-12`। मुख्य compose में नहीं, चालू है या नहीं UNVERIFIED |
| V21 | Cowork LangGraph (Oracle), **हटाया जा चुका (संस्थापक 2027-01-02)** | agent graphs, port 2024, केवल Core caller; checkpoint अपनी store में | PII, उपयोगकर्ता की AI keys (Core में encrypted) | V01 (`COWORK_LANGGRAPH_URL`) | `.github/workflows/deploy-cowork.yml:1-11`; `backend/services/heavy-worker/langgraph_cowork/README.md:1-8`; `.../docker-compose.oracle.yml` (ports `2024:2024`)। Checkpoint का वास्तविक स्थान और आकार UNVERIFIED |
| V22 | Vishtuti model server (Oracle), **हटाया जा चुका (संस्थापक 2027-01-02)** | अपना CPU model, OpenAI-style API port 2025, `/opt/vishtuti/models`, RAM सीमा 2 GB | आंतरिक (research) | V21 | `infrastructure/vishtuti/vishtuti.service:1-16`; `.github/workflows/deploy-vishtuti.yml:1-24` |
| V23 | Oracle host, **हटाया जा चुका (संस्थापक 2027-01-02)** | V21 और V22 का host | secret (ORACLE_* SSH) | V21, V22 | `.github/workflows/deploy-cowork.yml:56-64,108-112` |
| V24 | Email/SMTP | VPS पर nodemailer; default host loopback, असली host `.env` में | PII, secret | verification/OTP/रसीद mail | `backend/services/core-api/src/core/config/env.ts:194-197`; `backend/services/core-api/src/core/adapters/mail/index.ts:1-9`। Zoho Mail secrets के 0 versions ((A) F-21)। live SMTP host UNVERIFIED |
| V25 | Payment webhooks | `/webhook/razorpay`, `/razorpay/astrology`, `/zoho`; HMAC से प्रमाणित, VPS के tunnel से आते हैं | भुगतान | Razorpay और Zoho dashboards के URL | `backend/services/core-api/src/modules/payments/webhooks.routes.ts:3-9`। dashboards के URL UNVERIFIED |
| V26 | DNS और domains | Cloudflare zone, `api` tunnel record, frontends Workers पर | सार्वजनिक | सब | `.github/workflows/cloudflare-inspect.yml:11-90`; `.github/workflows/tunnel-config.yml:1-8`; `rules/03-infrastructure-vps.md:52-57`। Records UNVERIFIED ((A) F-U7) |
| V27 | VPS `.env` (secrets का दूसरा स्रोत) | GitHub secrets से VPS `.env` में बनता और sync होता | secret | V01, V02, V05 | `.github/workflows/deploy-vps.yml:110-118`; `.github/workflows/vps-secrets-sync.yml:1-4`; `infrastructure/scripts/sync-vps-env.sh:4-8`; `infrastructure/scripts/docker-deploy.sh:12-17` |
| V28 | SSH और CI पहुँच | VPS_* SSH keys GitHub में (ORACLE_*, GCP_* अब मृत, केवल हटाने हैं); diagnose/ops workflows | secret | deploy, diagnose, mesh, gcp-ops, uptime workflows | `.github/workflows/deploy-vps.yml:110-117,331`; `.github/workflows/vps-diagnose.yml:33-37`; `.github/workflows/gcp-ops.yml:1-11`; `.github/workflows/mesh-wireguard.yml:1-11` |
| V29 | Rollback images और VPS deploy path | पिछली Docker images; `VPS_DEPLOY_ENABLED` से बंद आपात deploy | आंतरिक | rollback | `.github/workflows/deploy-vps.yml:21-24,32`; `.github/workflows/vps-image-audit.yml:1-11`; `infrastructure/vps/IMAGE-AUDIT-SAFETY.md:1-23`। चर का मान UNVERIFIED (`rules/05-deployment.md:114`) |
| V30 | Host firewall और egress | ufw/Lightsail firewall, scraper egress deny (Oracle security list: हटाया जा चुका) | आंतरिक | V20, V21, V22 | `infrastructure/scraper/egress-firewall.sh`; `.github/workflows/deploy-cowork.yml:8-11`; AWS firewall UNVERIFIED |
| V31 | Worker secrets sync (Cloudflare) | retired backend Worker को secrets भेजता; VPS नहीं, पर VPS-युग का अवशेष | secret | retired Worker | `.github/workflows/secrets-sync.yml:1-30`; `rules/03-infrastructure-vps.md:20-22` |
| V32 | Docker images और build cache | API/worker images, volumes `caddy_data`, `caddy_config`, `nasven_pgdata` | आंतरिक | V01-V05 | `docker-compose.yml:141-144` |
| V33 | System-script ledger | `system_script_executions` तालिका, one-time setup का रिकॉर्ड | आंतरिक | `setup-vps.sh` | `infrastructure/vps/README.md:30-34`; `rules/03-infrastructure-vps.md:93-96` |

**VPS पर नहीं (इसलिए हटाने में शामिल नहीं):** सभी frontends (Cloudflare Workers, `rules/03-infrastructure-vps.md:17-19`), Neon PostgreSQL, Firebase FCM (Core के भीतर), Catalyst (खाते में AppSail 0, Functions 0, QuickML 0 LLM endpoint, 1 RAG configuration, केवल Development environment: `research/catalyst-findings.md`)।

## 2. प्रति-सेवा platform निर्णय

### 2.1 निर्णय तालिका (क्या, कहाँ, क्यों)

"क्यों नहीं" में तीन कसौटियाँ बार-बार आती हैं: AppSail की सीमा (30 s प्रति request, 2 GB memory, stateless; [SERVICE-MAP](../infrastructure/SERVICE-MAP.md) §2), UDP/SIP का HTTP पर न चल पाना, और Lambda का production compute न होना ([Rule 00](../rules/00-SAMVIDHAN.md) §1.2)।

| ID | वर्तमान | लक्ष्य | क्यों यही, क्यों दूसरा नहीं | निर्भरता और approval |
|---|---|---|---|---|
| V01 | VPS container | **Cloud Run `nasven-core-api`** (बना और smoke-tested, नया `main` code deploy बाक़ी) + Cloudflare proxy/Access | Core HTTP API है, Cloud Run सिद्ध ((G) service मौजूद)। AppSail पर दूसरा Core दोहराव होगा और 30 s सीमा। Lambda वर्जित | Secrets, DB migrations, worker, R2, scheduler पहले (batch B2-B10a); cutover approval अलग ([Rule 05](../rules/05-deployment.md) §2.2 gates) |
| V02 | VPS container | **Private Cloud Run `nasven-heavy-worker` + Cloud Tasks** (code `main` में, deploy नहीं) | WeasyPrint + Devanagari fonts, 2 vCPU/4 GiB, timeout 300 s (`infrastructure/gcp/heavy-worker-runbook.md:35`)। AppSail: memory/समय कसौटी पर अनिश्चित और आधार image अलग; Lambda: image/समय सीमा और नया platform | Cloud Tasks API enable, worker SA, R2 keys, Core callback fencing (migration 0112); हर कदम [FOUNDER APPROVAL] |
| V03 | VPS one-shot | **एक ही मार्ग**: पहले मौजूदा `db-migrate.yml` (Neon सीधा, manual), फिर Cloud Run Job `nasven-migrate` (नया, अलग SA) | Schema बदलना run-to-completion कार्य है; startup पर migration असुरक्षित (`infrastructure/gcp/README.md:176`)। दो मार्ग नहीं | Job बनाना नया resource, अलग approval; तब `db-migrate.yml` का शीर्षक बदलेगा (`db-migrate.yml:1-2` अभी VPS को स्वामी कहता है) |
| V04 | Caddy + panel | **Cloudflare** DNS/proxy/Workers Routes और Redirect rules; TLS Cloudflare Universal SSL (origin certs अनावश्यक) | Frontends पहले से Cloudflare Workers पर। Caddy host-निर्भर है। **panel module का भविष्य संस्थापक प्रश्न:** apply helper VPS के बिना चल नहीं सकता | Panel domains की live सूची (प्रश्न Q3); हर domain का redirect/TLS/rollback |
| V05 | VPS container | **हटाना** (cutover के बाद), tunnel token revoke | Cloud Run public service को tunnel नहीं चाहिए। Rollback window में ही रहेगा | Cloud Run traffic स्थिर और window पूरी |
| V06 | PM2 entries | **हटाना**; जो Workers पर नहीं, पहले Workers पर लाना | Rule 03 VPS पर frontend नहीं चाहता। Caddyfile (`Caddyfile:46-141`) में ports दिखते हैं, यह विरोध live जाँच से सुलझेगा | B0 में जाँच; कोई frontend VPS पर निकला तो अलग PR |
| V07 | host | **VPS के साथ हटेगा** | managed runtime में host रखरखाव नहीं चाहिए | VPS delete (B14) |
| V08 | local PG | **हटाना** (पहले डेटा-रहित होना सिद्ध) | Neon ही authoritative ([SERVICE-MAP](../infrastructure/SERVICE-MAP.md) §4.9) | B0 में table-count जाँच; बचा डेटा हो तो एक बार Neon से मिलान, फिर delete |
| V09 | VPS staging | **हटाना**; नया staging नहीं (संस्थापक निर्णय 2027-01-02, B10 स्थगित) | उसकी जगह production में [सुरक्षा-मानक](vps-retirement-plan-batches.md) | delete से पहले V08 जैसी डेटा-जाँच (prod क्लोन हो सकता है) |
| V10 | lsyncd/replication | **बंद** | कोई दूसरा VPS बचेगा नहीं; एक DB सत्य | V11, V13 मार्ग बदलने के बाद |
| V11 | VPS disk | **Cloudflare R2 (private bucket, छोटी अवधि की presigned access)** | Cloud Run disk स्थायी नहीं (`infrastructure/gcp/README.md:104`); preflight `STORAGE_DRIVER=r2` माँगता है (`cloud-run-preflight.ts:75`); एक store। GCS/Stratus दूसरा सत्य बनेंगे; AppSail stateless | वास्तविक आकार (Q4), checksum-सहित copy, freeze window; पहले Core cutover से (B7) |
| V12 | in-process timer | **Cloud Scheduler दो jobs** (`nasven-outbox-tick` हर मिनट, `nasven-job-reconcile` हर 5 मिनट) | scale-to-zero पर timer नहीं चलता; code/runbook तैयार (`infrastructure/gcp/scheduler-runbook.md:11-16`)। Catalyst Job Scheduling Zoho-side कार्य के लिए है, दोहराव होगा | Jobs PAUSED बनती हैं; Core का OIDC config पहले (B9) |
| V13 | systemd timer | **Neon PITR/branch + Cloud Run Job (pg_dump, encrypted) → R2**; vault पहले ही R2 में। AWS S3 दूसरी प्रति और Lambda जाँच **वैकल्पिक** ([Rule 11](../rules/11-disaster-recovery.md) §6) | VPS cron हटेगा; backup तभी असली जब restore सिद्ध। AWS केवल अलग writer/restore identity के साथ; Catalyst Stratus केवल parked दूसरी प्रति | Job बनाना और AWS दोनों नए resource, अलग approval; restore drill अनिवार्य |
| V14 | Prometheus | **Cloud Monitoring alert policies + Cloud Run built-in metrics + Cloud Logging** | VPS host के साथ जाएगा; `/metrics` loopback-only है (`prometheus.yml:3`) जो Cloud Run पर scrape नहीं होगा। दर (alerts.yml) नए policies में उतारनी होंगी | नए alerts/channels = नया खर्च, Director approval (B3) |
| V15 | GCP helper | **N/A: हटाया जा चुका।** नया बाहरी uptime Cloud Monitoring uptime check से अब भी चाहिए (पुराना monitor नहीं रहा)। मूल प्रस्ताव: **हटाना**; बाहरी uptime Cloud Monitoring uptime check से। स्वतंत्र दूसरा channel (Cloudflare health check या AWS SNS alert) **संस्थापक प्रश्न** | helper सिर्फ़ monitor है, standby नहीं (`rules/03-infrastructure-vps.md:108-127`) | Uptime सिद्ध होने पर ही; host का असली स्थान पहले खोजना |
| V16 | WireGuard | **Retire (संस्थापक निर्णय 2027-01-02)** | केवल Asterisk और helper के लिए; managed IAM में mesh अनावश्यक | peer traffic शून्य; V15 के बाद |
| V17 | Asterisk/SIP/PBX | **Retire (संस्थापक निर्णय 2027-01-02)**; migrate नहीं | calling stack नहीं चाहिए; Core में ARI उपयोग नहीं मिला | B12f; call recordings/config delete से पहले उपयोग खोजना |
| V18 | VPS LiveKit (और call recording storage) | **Retire (संस्थापक निर्णय 2027-01-02)**; LiveKit Cloud भी नहीं। Consultation-call feature बंद (`LIVEKIT_URL` खाली, endpoint fail-closed, UI छिपाना) | संस्थापक को calling नहीं चाहिए; `plan/stateless-compute.md:102` इससे superseded | B12f, code cleanup C5; live में call recording मिले तो delete से पहले संस्थापक को दिखाना |
| V19 | coturn | **Retire (संस्थापक निर्णय 2027-01-02)** | TURN केवल LiveKit के लिए | V18 के साथ |
| V20 | scraper | **स्थगित** (feature freeze); ज़रूरत हो तो isolated Cloud Run Job, egress में private/metadata deny | 3 GB memory (`scraper/docker-compose.yml:33`) AppSail की 2 GB सीमा से ऊपर; SSRF जोखिम (`scraper/README.md:14-28`) | उपयोग होता है या नहीं (प्रश्न Q6) |
| V21 | Oracle | **N/A: Oracle हटा; Cowork का निर्णय संस्थापक का (Cloud Run पर लाना या स्थगित)।** मूल प्रस्ताव: **Private Cloud Run LangGraph service + Neon checkpoint**, Cloud Tasks से resume। **अभी अवरुद्ध:** runtime चुनना बाक़ी (licensed Agent Server बनाम custom HTTP runtime), `.../CLOUD-RUN-PORT-REHEARSAL.md:27-38` | लंबा/streaming agent; AppSail कसौटी 4 पर विफल; QuickML केवल inference | प्रश्न Q5 (पुराने threads रखने हैं?) और runtime का अलग निर्णय |
| V22 | Oracle | **N/A: हटाया जा चुका; model बचा है या नहीं अज्ञात।** मूल प्रस्ताव: **स्थगित/संग्रह**: model R2 में सुरक्षित, Oracle बंद। चालू रखना हो तो Cloud Run CPU service | अपना model QuickML/Gemini से नहीं चलता; SSE + state AppSail कसौटी पर विफल; feature freeze | प्रश्न Q7 (Vishtuti चालू रखना है?) |
| V23 | Oracle host | **N/A: हटाया जा चुका** | दूसरा VPS रखना लक्ष्य के विरुद्ध | checkpoint/model export, traffic शून्य |
| V24 | VPS SMTP | **Zoho Mail** (मौजूदा adapter का HTTPS API मार्ग या public submission SMTP) Core से, Secret Manager में credentials | VPS loopback SMTP Cloud Run पर नहीं। Catalyst में अलग mail सेवा जोड़ना दोहराव | असली host जानना (B0), Zoho Mail secrets भरना (अभी 0 versions) |
| V25 | tunnel से webhook | **वही hostname `api.nasven.com`**, Cloud Run Core के पीछे; dashboard URL बदलने की ज़रूरत नहीं | hostname न बदलने से Razorpay/Zoho dashboards छुए बिना cutover। Catalyst Signals भुगतान webhook का दोहराव होगा | replay/signature test; cutover में ही (B11) |
| V26 | Cloudflare | **Cloudflare ही रहेगा** (DNS, proxy, Workers, R2, Access) | पहले से स्वामी; cutover में `api` का लक्ष्य बदलेगा | DNS token न्यूनतम अधिकार |
| V27 | VPS `.env` | **Secret Manager एकमात्र स्रोत**; VPS `.env` और sync workflows हटेंगे; rotation | secrets का दोहराव समाप्त; (A) F-10 जोखिम घटता है | Rotation B13 में |
| V28 | SSH keys | **revoke** और GitHub secrets हटाना | VPS न रहने पर कोई SSH पहुँच नहीं | B13 |
| V29 | rollback/deploy path | rollback window तक रखना, फिर हटाना | यही आपात वापसी है | window पूरी होने पर |
| V30 | firewall | **VPS के साथ हटेगा**; Cloud Run ingress और Cloudflare Access से बदलेगा | बाहरी खुले ports ख़त्म | B14 |
| V31 | Worker secrets sync | **हटाना** (retired Worker) | उद्देश्य समाप्त | अलग cleanup PR |
| V32-V33 | images, ledger | **VPS के साथ हटेगा**; अंतिम encrypted snapshot पहले | कोई सेवा नहीं | B14 |

### 2.2 लागत, डेटा/secret सीमा, IAM, kill switch, rollback

सभी 33 ID के लिए पंक्तियाँ अलग फ़ाइल में हैं (Rule 08 के कारण): [vps-retirement-plan-costs.md](vps-retirement-plan-costs.md) (भाग 1ख)।

### 2.3 AppSail कसौटी का माप: VPS के कौन-से कार्य क्यों नहीं

| कार्य | AppSail क्यों नहीं | कसौटी (SERVICE-MAP §2) |
|---|---|---|
| Core API | दूसरा Core बनेगा; 30 s सीमा | 8, 1 |
| heavy-worker | PDF/OCR का समय और memory, मापा नहीं | 1, 2, 6 |
| Cowork LangGraph | streaming/SSE, checkpoint state | 3, 4 |
| Vishtuti | SSE, model files (state), RAM सीमा 2 GB पर ही | 2, 3, 4 |
| scraper | Chromium 3 GB | 2, 4 |
| LiveKit/coturn/Asterisk | retire (UDP/SIP/RTP वैसे भी नहीं चलते) | 4 |
| migrate, backup | run-to-completion, लंबा | 1, 4 |
| scheduler tick | यह trigger है, compute नहीं | 8 |

**निष्कर्ष:** कोई VPS कार्य AppSail पर नहीं जाता। AppSail का एकमात्र सूचीबद्ध उम्मीदवार QuickML gateway है, जो VPS का कार्य नहीं और माप (कसौटी 6) के बिना नहीं चलेगा। Catalyst में Production environment अभी नहीं है और उसे बनाना संस्थापक approval है। इसलिए संस्थापक की "Catalyst भी उपयोग करें" इच्छा VPS retirement के मार्ग पर बाध्य नहीं है: QuickML को अलग, मापे हुए, default-OFF pilot की तरह चलाया जाए ([quickml runbook](../backend/docs/quickml-runbook.md)), और Catalyst credits VPS के काम में न खपाए जाएँ।

### 2.4 संस्थापक से तय करवाने योग्य प्रश्न (जो योजना बदलते हैं)

Q1 (LiveKit) और Q2 (Asterisk) संस्थापक ने 2027-01-02 को तय कर दिए (retire); क्रमांक यथावत रखे हैं।

| # | प्रश्न | कौन-सा निर्णय बदलता है |
|---|---|---|
| Q3 | Panel-managed domains की live सूची (और हर एक का स्थान) | V04, V06: हर domain का Cloudflare में लक्ष्य |
| Q4 | Vault का आकार और पुरानी निजी फ़ाइलों की retention | V11: copy समय, R2 लागत, kill/freeze window |
| Q5 | (Oracle हटा) Cowork के पुराने threads/checkpoints रखने हैं या नए से शुरू? | V21: export/migration बनाम नई शुरुआत |
| Q6 | Scraper (client-work) का उपयोग हो रहा है? | V20: स्थगन बनाम Cloud Run Job |
| Q7 | Vishtuti: Oracle हट चुका; अब इसे Cloud Run पर लाना है या छोड़ना? | V22 |
| Q8 | Panel module (Core का hosting admin feature) रखना है? | V04 और code cleanup |
| Q9 | Cloudflare के पीछे Core के लिए दूसरा स्वतंत्र uptime channel चाहिए? (GCP helper हट चुका) | V15: Cloud Monitoring के अलावा क्या |

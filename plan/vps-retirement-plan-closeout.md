# VPS खाली करने की योजना (भाग 3): delete checklist, code cleanup, जोखिम और निर्णय

**स्थिति:** PLAN ONLY, कोई बदलाव नहीं। **अन्य भाग:** [भाग 1](vps-retirement-plan.md), [भाग 1ख](vps-retirement-plan-costs.md), [भाग 2](vps-retirement-plan-batches.md)। चिह्न और ID वही हैं।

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
| 8 | GitHub से VPS secrets और workflows हटे (या अक्षम) | `gh api repos/NavaSanganakah-Multiventures/nasven-system/actions/secrets` के **नाम** (मान नहीं) में `VPS_*`, और मृत `ORACLE_*`, `GCP_*` नहीं |
| 9 | Calling stack (LiveKit, coturn, Asterisk, WireGuard) बंद, ports बंद, secrets revoke | B12f का gate; संस्थापक निर्णय 2027-01-02 |
| 10 | Cowork/Vishtuti: **N/A (Oracle हटा)**; केवल संस्थापक का Cowork निर्णय दर्ज | Q5, Q7 |
| 11 | Billing बंद (Lightsail, static IP, snapshots) | provider billing, अगला बिल चक्र |
| 12 | **Oracle** host: N/A (हटाया जा चुका, संस्थापक 2027-01-02) | लागू नहीं |
| 13 | **GCP helper host**: N/A (हटाया जा चुका); नया Cloud Monitoring uptime alert सिद्ध | Monitoring alert परीक्षण |
| 14 | रोलबैक विंडो पूरी, Director का लिखित "delete" approval | PR/issue में रिकॉर्ड |

## 5. Code और docs की सफ़ाई (सब "बाद के PR", अभी कोई बदलाव नहीं)

**कब:** runtime को छूने वाला हर बदलाव cutover और rollback window **पूरी होने के बाद** ही (B11 + 14 दिन), ताकि rollback रास्ता न टूटे। **एकमात्र अपवाद C1 (docs/rules):** वह runtime, workflow या config को नहीं छूता, इसलिए B11 के बाद हो सकता है, पर शर्तों के साथ: (1) नया पाठ "VPS rollback window (B11 + 14 दिन) तक चालू" साफ़ लिखे और rollback के VPS चरण, ports और `VPS_DEPLOY_ENABLED` का वर्णन window तक **हटाए नहीं**, (2) उन्हें हटाने वाला अंतिम docs सुधार window के बाद अलग छोटे PR में। हर PR छोटा (Rule 08: 400 पंक्ति, 8 फ़ाइल), हर एक में SERVICE-MAP का संबंधित भाग।

| PR | कब | क्या हटाना/बदलना (फ़ाइल-वार) |
|---|---|---|
| C0 code (पूर्व-शर्त, B11 से पहले) | B9/B11 से पहले | Node scheduler बंद करने का switch (`backend/services/core-api/src/core/adapters/scheduler/index.ts`, env schema, test); साथ में `--no-traffic --tag candidate` वाला Core deploy (`.github/workflows/deploy-core-cloud-run.yml`) |
| C1 docs | B11 के बाद (ऊपर का अपवाद); rollback वर्णन हटाना window के बाद | `rules/03-infrastructure-vps.md` (VPS को एकमात्र backend host बताने वाले खंड पुनर्लिखित, §0, §2 ports, §3 Caddy, §4, §5, §7 helper), `rules/05-deployment.md` (§2 VPS मार्ग, §2.2 खंड 2), `rules/11-disaster-recovery.md` (§1-5 का VPS baseline), `rules/18-runtime-portability.md` §6, `rules/24-github-actions-secrets-mandatory.md` (VPS/ORACLE/GCP secrets की सूची), `rules/00-SAMVIDHAN.md` §1.2, `infrastructure/DEPLOYMENT-PORTABILITY.md`, `infrastructure/SECRET-MANAGER-MIGRATION.md` (VPS credential delivery), `AI_INSTRUCTIONS.md`, `AGENTS.md`, `infrastructure/docker/README.md`, `infrastructure/vps/README.md` |
| C2 workflows | window के बाद | हटाएँ: `deploy-vps.yml`, `vps-secrets-sync.yml`, `vps-diagnose.yml`, `vps-image-audit.yml` (+ `infrastructure/scripts/prepare-vps-image-audit.sh`, `summarize-vps-image-audit.sh`, `validate-image-audit-inputs.sh`, `check-rollback-images.sh`, `docker-image-rollback.sh` और उनके `backend/tests/test-*image*.sh`), `secrets-sync.yml` (retired Worker), `tunnel-config.yml`, `gcp-ops.yml` (crewai/SSH, GCP helper हट चुका), `uptime-monitor.yml` (GCP helper वाला हिस्सा; Cloud Monitoring आने पर पूरा), `deploy-cowork.yml`, `deploy-vishtuti.yml` और `probe-cowork-langgraph.yml` (Oracle हट चुका: **अब मृत रास्ते**, window की प्रतीक्षा नहीं, चाहें तो पहले), और `vps-inventory.yml` (B0 पूरा होने पर)। बदलें: `cloudflare-inspect.yml` (origin जाँच वाला हिस्सा हटाना), `db-migrate.yml` (शीर्ष की VPS पंक्ति), `secrets-check.yml` (हटाए secrets के नाम), `release-check.yml` और `workflow-policy.yml` (जहाँ VPS workflows नामित हों, जाँचकर) |
| C3 infra | window के बाद | हटाएँ/archive: `infrastructure/pm2/`, `infrastructure/caddy/`, `infrastructure/vps/`, `infrastructure/vishtuti/` (मृत), `infrastructure/scraper/` (स्थगित तो archive), `infrastructure/monitoring/uptime-kuma/`, `infrastructure/backups/full-vps/` और पुराने `nasven-backup-engine.sh`, `r2-backup.sh` (नया Job आने पर), `infrastructure/cloud-run/` (पहले से deprecated, archive)। `infrastructure/scripts/`: हटाएँ `auto-deploy.sh`, `docker-deploy.sh`, `remote-deploy.sh`, `setup-vps.sh`, `setup-staging.sh`, `setup-instant-replication.sh`, `clone-prod-to-staging.sh`, `sync-vps-env.sh`, `vps-*.sh`, `vps-verify-sync.ts`, `pack-app-secrets.py`, `system/` (सब), `node22-runtime.sh` (उपयोग जाँचकर); **रखें** `migrate-db.sh` (यदि Cloud Run Job उसे चलाए)। `infrastructure/monitoring/alerts.yml` को नए Monitoring policy के स्रोत-दस्तावेज़ में बदलकर |
| C4 compose और code | window के बाद, Rule 18 (portability) के संशोधन सहित | `docker-compose.yml` से `caddy`, `cloudflared`, `postgres` (`local-db`) और उनके volumes हटाकर केवल स्थानीय विकास के लिए `api` + `heavy-worker` (आज `PLATFORM: vps` env हटे)। Core: `PYTHON_WORKER_URL` का loopback:8000 वाला default (`core/config/env.ts:152`) और `direct` dispatch मार्ग हटाना (kill switch की ज़रूरत न रहने पर), `SCHEDULER_AUTH=secret` (VPS-only) मोड, in-process `scheduler.node.ts` (स्थानीय विकास के लिए रखना है या नहीं संस्थापक तय करे), local-vault storage driver को production में अस्वीकार रखना (preflight पहले से `cloud-run-preflight.ts:75`)। `modules/hosting/` (Caddy apply) Q8 के निर्णय पर। `modules/telephony/` का हटना C5 में |
| C5 calling retire (संस्थापक निर्णय 2027-01-02) | **B12f की पूर्व-शर्त:** code (`/consultations/:id/call/token` पर तय switch से 404/503 और test, क्योंकि आज `LIVEKIT_URL` खाली करना बेअसर और 503 शाखा अप्राप्य है; UI छिपाना), बाक़ी window के बाद | (खोज: `grep -rniE "livekit\|coturn\|asterisk\|sip\|webrtc" --include=*.{ts,tsx,py,yml,yaml,md,json} -l`; हर फ़ाइल हटाने से पहले जाँचें, `sip`/`asterisk` के झूठे मिलान हैं, जैसे `check-runtime-purity.ts`, `skills/frontend-a11y/SKILL.md`)। **Core:** `modules/telephony/livekit.controller.ts`, `livekit.token.ts`, `modules/astrology/astrology.routes.ts` (import और `/consultations/:id/call/token`), `core/config/env.ts` (`LIVEKIT_*`), `core/db/mock-plan-seeds.ts` (`live_webrtc_classes`), `infrastructure/gcp/core-api-runtime.json` (`LIVEKIT_*`), `backend/tests/test-telephony-livekit.ts` और `package.json` का `test:telephony-livekit`, `test-gcp-core-api-runtime.py`, `test-turnstile-delivery.py` (`LIVEKIT_URL`)। **Frontend:** `frontend/apps/consult/components/CallJoin.tsx`, `CallRoom.tsx`, `apps/consult/package.json` और lock (livekit client), `apps/admin/components/admin/views/vps-ports-view.tsx`, `apps/admin/lib/vps-topology.ts`, `modals/edit-plan-modal.tsx` (`livekit_classroom`), `apps/nasven-site/components/ArchitectureSection.tsx` (कथन)। **Workflows:** `mesh-wireguard.yml` (हटाना); `gcp-ops.yml`, `gcp-secrets.yml`, `secrets-check.yml`, `deploy-vps.yml`, `vps-secrets-sync.yml`, `secrets-sync.yml`, `tunnel-config.yml` से `LIVEKIT_*`/`ASTERISK_*` हटाना; `backend/scripts/ci/prepare-worker-deploy.ts`, `sync-worker-secrets.ts` से `LIVEKIT_*`। **Infra:** `docker-compose.yml` (Asterisk टिप्पणी/सेवा), `infrastructure/livekit/`, `coturn/`, `mesh-network/`, `scripts/setup-coturn.sh`, `setup-livekit.sh`, `system/0002_setup_livekit_server.sh`, `0010_setup_swap_for_low_ram.sh` और `vps-sync.sh` (संदर्भ), `pack-app-secrets.py`, `backups/full-vps/*` (संदर्भ), `infrastructure/cloud-run/README.md`, `deploy-track-a.sh`, `infrastructure/gcp/README.md`, `infrastructure/vps/README.md`, Caddyfile का `livekit.` block। **Secrets:** Secret Manager `nasven-system-*-livekit-*`, GitHub `LIVEKIT_*`, `ASTERISK_ARI_*`, coturn shared secret। **Docs:** `rules/00, 02, 03, 05, 07, 18, 19, 24`, `AI_INSTRUCTIONS.md`, `GEMINI.md`, `README.md`, `docs/secrets.md`, `docs/secrets-backup.md`, `backend/docs/lms.md`, `panel.md`, `subscriptions.md`, और `plan/` की फ़ाइलें: `stateless-compute.md:102` (LiveKit के लिए VPS) को **superseded by founder decision 2027-01-02** नोट करना (इस PR में नहीं, Rule 08), `cloud-run-migration-plan.md`, `cloudflare-workers-hindi.md`, `frontend-and-infrastructure-roadmap.md`, `catalyst-appsail-quickml-execution-plan.md`, `universal-subscription-and-smtp-plan.md`, `security-audit-2026-12-13.md`। **ध्यान:** `livekit_classroom` (LMS live class) भी यही LiveKit उपयोग करती है; retire में वह भी बंद होगी, संस्थापक गलत पाएँ तो B12f से पहले बताएँ |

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
| Media/calling | Retired (संस्थापक निर्णय 2027-01-02) |

## 6. खुले जोखिम, संस्थापक के निर्णय और UNVERIFIED सूची

### 6.1 जोखिम (जो योजना बदल सकते हैं)

| जोखिम | प्रभाव | कमी |
|---|---|---|
| `main` पर कोई protection नहीं, WIF चौड़ा ((A) F-01, F-02) | कोई भी बदलाव बिना review | B1, B2 पहले |
| असली traffic अब भी VPS पर; Cloud Run पर 7 दिन में लगभग 30 अनुरोध ((A) F-22) | cutover का पहला असली परीक्षण | canary, path-वार |
| Cloud Run `allUsers` invoker + ingress `all` ((A) F-13) | सुरक्षा पूरी तरह app-स्तर auth पर | Cloudflare Access + token सत्यापन + negative test |
| Google GenAI credits का दायरा UNVERIFIED | Cloud Run खर्च ग्राहक को सीधे | budget सीमा और kill switch (B3) |
| **Cowork का runtime (LangGraph) Oracle पर था और Oracle हट चुका**; Cowork आज चल रहा है या नहीं अज्ञात; `COWORK_LANGGRAPH_URL` मृत endpoint हो सकता है | Cowork सुविधा टूटी हो सकती है; checkpoint/threads शायद खो गए | Core logs से उपयोग जाँचना; **निर्णय संस्थापक का**: Cloud Run पर लाना (B12d, runtime चुनकर) या स्थगित रखना और endpoint/UI fail-closed करना |
| Calling/live-class का कोई सक्रिय उपयोगकर्ता (LiveKit `livekit_classroom` सहित) | retire से उनका काम बंद | B12f से पहले B0 से उपयोग जाँचना, संस्थापक को बताना |
| Repo public है | diagnostic/inventory output और PR टिप्पणियाँ सार्वजनिक | B0 private commands से; workflows में केवल असंवेदनशील output; gitleaks |
| Staging नहीं | cutover में पहला असली परीक्षण production पर | सुरक्षा-मानक (भाग 2 §3): `--no-traffic`, 10% फिर 100%, एक-command rollback, Neon branch/restore drill |
| Vault आकार अज्ञात | B7 का समय/लागत | B0 |
| Restore कभी सिद्ध नहीं | delete असुरक्षित | B5 और B12b के drills |
| Neon DB role/URL rotation से सत्र-व्यवधान | थोड़ा downtime | B13 में योजना के साथ |
| Rule 08 सीमा | 4 plan फ़ाइलें + SERVICE-MAP; review कठिन हो सकता है | stacked PR A/B/C (भाग 1 §0 बिंदु 6) या लिखित अपवाद |

### 6.2 संस्थापक के निर्णय (प्राथमिकता-क्रम में)

1. **B0 कैसे चले:** encrypted `vps-inventory.yml` (सलाह, private key संस्थापक के पास) बनाम private operator कमांड; `vps-diagnose.yml` नहीं (public log)।
2. (तय: Q1 LiveKit, Q2 Asterisk, staging: भाग 1 §0।) संस्थापक केवल यह पुष्टि करें कि "cable storage" = call recording storage और LMS live class भी बंद होंगी।
3. **Rule 08:** plan को stacked PR A/B/C में भेजना (सुझाव) या लिखित अपवाद।
4. **Q3 panel domains** की live सूची; **Q4 vault** का आकार और retention।
5. **Cowork:** Oracle हट चुका, इसलिए Cloud Run पर लाना या स्थगित रखना (लाना हो तो runtime: licensed Agent Server बनाम custom); Q5 threads।
6. **Q7 Vishtuti** रखें या संग्रह; **Q6 scraper**; **Q8 panel module**।
7. Rollback window की लंबाई (प्रस्ताव 14 दिन + एक मासिक चक्र) और दूसरा approver खाता (B1)।
8. Google credits का दायरा (कंसोल में देखकर बताना), और खर्च-सीमा के स्वचालन पर सहमति (B3)।
9. Q9 दूसरा स्वतंत्र uptime channel चाहिए या नहीं (GCP helper हट चुका)।

### 6.3 UNVERIFIED सूची और उसे बंद करने की विधि

| UNVERIFIED तथ्य | बंद करने की विधि |
|---|---|
| Traffic असल में कहाँ (api DNS, Cloud Run बनाम VPS) | Cloudflare dashboard में DNS/route (B0.3); Cloud Run request_count |
| Panel domains की live सूची, Caddy का वास्तविक config | B0.2 (`ls /etc/ssl/nasven`, Caddy validate) |
| PM2 frontend entries चल रही हैं या नहीं | B0.2 (`ss -lntup`, `docker ps`) |
| local PG/staging/replication में डेटा | B0.2 और table-गणना (private) |
| Vault आकार और फ़ाइल संख्या | B0.2 (`du`, `find`) |
| Backup timer, Prometheus, coturn, LiveKit, scraper असल में चल रहे हैं | B0.2 (`systemctl list-timers`, `docker ps`) |
| Asterisk/WireGuard का उपयोग (retire से पहले) | B0.2 (`wg show`, सेवा सूची) |
| SMTP का असली host | VPS `.env` में केवल **नाम/host** देखना (मान नहीं छापना) |
| Razorpay/Zoho webhook URL | dashboards |
| `VPS_DEPLOY_ENABLED` का मान | GitHub Actions variables (नाम/मान दोनों केवल Director देखे) |
| Google GenAI और Catalyst credits का दायरा/तारीख | Google Cloud Billing और Catalyst console (API नहीं) |
| R2, Cloud Monitoring, Secret Manager की दरें | प्रकाशित pricing पेज, फिर पहले 30 दिन का billing export |
| Cloud Run पर client IP कैसे दिखेगा | candidate revision (`--no-traffic`) पर परीक्षण (Rule 02 §11.4) |
| Cowork आज चल रहा है या नहीं, और checkpoint बचा है या नहीं | Core logs/`COWORK_LANGGRAPH_URL` का उपयोग; संस्थापक से |

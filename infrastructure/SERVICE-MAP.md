# Canonical Service Map: कौन-सी service कहाँ उपयोग होगी

**स्थिति:** PARTIAL। यह तालिका migration की एकमात्र service-map है। कोई अन्य दस्तावेज़ इससे अलग "वर्तमान सत्य" नहीं कहेगा।
**अंतिम सत्यापन:** 2027-01-02। **आधार commit:** `main` @ `184abce0`।
**VPS retirement अद्यतन (2027-01-02, `main` @ `dd29c094`):** #977 और #978 `main` में merge हैं (merge `b1312f4a`, `124e2418`), इसलिए उनकी पंक्तियाँ Proposed से **Built** हुईं (प्रमाण (R) फ़ाइलें और merge; (G) के अनुसार कुछ deploy नहीं)। बाक़ी परिवर्तन केवल **लक्ष्य/Proposed** स्तंभों में हैं, आधार: [VPS retirement plan](../plan/vps-retirement-plan.md)। यहाँ "वर्तमान स्थिति" केवल ऊपर लिखे प्रमाण पर बदली है।
**अद्यतन का नियम:** हर migration या service-change PR इसी फ़ाइल का संबंधित भाग अद्यतन करेगा (नीचे "Change-control")।

इस फ़ाइल में कोई secret, token, IP, project/org number या PAN/TAN नहीं है, और न जोड़ा जाए। केवल नाम और गैर-गोपनीय विवरण लिखें (Rule 19, Rule 24)।

## 1. स्थिति का अर्थ और प्रमाण-स्तर

| स्थिति | अर्थ |
|---|---|
| **Live** | Production traffic या उपयोग का प्रमाण है |
| **Tested** | Deploy/test सफल है, production traffic अभी नहीं |
| **Built** | Code `main` में merge है, पर deploy या चालू नहीं |
| **Proposed** | केवल खुले PR में है, `main` में merge नहीं। इसे Built या Planned न कहें, merge तक यही स्थिति है |
| **Planned** | डिज़ाइन/निर्णय है, code या live उपयोग नहीं |
| **Parked** | Feature freeze में बंद या स्थगित |
| **Retire** | Migration के बाद हटाना है |

Config, adapter या workflow फ़ाइल का होना Live उपयोग का प्रमाण नहीं है।

**UNVERIFIED का नियम:** जो तथ्य इसी दिन (G) या (R) से सत्यापित नहीं, वह **UNVERIFIED** है। स्तंभ "स्थिति" में जहाँ प्रमाण केवल (H) है, "Live" का अर्थ "अंतिम ज्ञात (handoff के अनुसार), आज सत्यापित नहीं" है। DNS देखकर "कोई ग्राहक या traffic नहीं" का निष्कर्ष न निकालें; संस्थापक ने `run.app` base URL चुना है और custom domain नहीं बदला, इसलिए **production traffic का वास्तविक स्थान अधिकृत प्रमाण (Cloudflare/DNS/Cloud Run logs) तक UNVERIFIED है**: अंतिम ज्ञात (H) VPS।

**प्रमाण-चिह्न (स्थिति के साथ):**

- **(G)**: Google Cloud का तथ्य, 2027-01-02 को read-only जाँच से सत्यापित (संस्थापक द्वारा दिए गए सत्यापित तथ्य): Cloud Run पर केवल service `nasven-core-api` (asia-south1); Cloud Scheduler में 0 jobs; Cloud Tasks API बंद; PR #977 और #978 खुले हैं।
- **(R)**: इस repo की फ़ाइल से पढ़ा गया (`main` @ `184abce0`); फ़ाइल का होना बताता है, cloud की आज की स्थिति नहीं।
- **(H)**: 2027-01-01 के handoff की service-map (§12) से लिया गया। **आज दोबारा सत्यापित नहीं।** जब तक (G) या (R) से न मिले, इसे स्थिति का अंतिम प्रमाण न मानें।
- **(F)**: संस्थापक का कथन; तारीखें/राशि अनसत्यापित।

## 2. Platform-routing नियम (संस्थापक का निर्णय, 2027-01-02)

संस्थापक का निर्देश: Cloud Run Core API के लिए और भारी workload के लिए है। बाक़ी Python/Node कार्य, जिनमें load हो सकता है पर हर request का समय कम है, Catalyst AppSail पर रखे जा सकते हैं।

| Platform | क्या चलेगा | पहचान |
|---|---|---|
| **Cloud Run** | Core API; भारी कार्य (PDF/OCR/import, लंबे कार्य, Cowork जैसी लंबी या streaming सेवा, migration/backup Job) | लंबा समय, अधिक memory, streaming, state/checkpoint, 30 s से अधिक |
| **Catalyst AppSail** | कसौटी पर खरे छोटे Python/Node कार्य | नीचे की सभी कसौटियाँ एक साथ |

**AppSail की कसौटी (सभी एक साथ; हर कार्य पर अलग से लगेगी):**

| # | कसौटी | सीमा |
|---|---|---|
| 1 | Request-समय | लक्ष्य p95 < लगभग 10 s; कठोर सीमा 30 s प्रति request |
| 2 | Memory | peak < 2 GB |
| 3 | Stateless | local state/disk पर निर्भरता नहीं; instance कभी भी scale-down हो सकता है |
| 4 | Long-running नहीं | SSE, WebSocket, लंबा batch, media/UDP, response के बाद का काम नहीं |
| 5 | Idempotent | retry या duplicate call से दोहरा असर नहीं |
| 6 | मापा हुआ परीक्षण पहले | AppSail पर डालने से पहले उसी कार्य का माप (p50/p95, peak memory); बिना माप के "कसौटी पर खरा" नहीं |
| 7 | Security gate | [Rule 28](../rules/28-security-gates.md) §B के सभी gate |
| 8 | एक कार्य, एक platform | कार्य Core से हटेगा, दोहराया नहीं जाएगा; portability adapter बना रहेगा |
| 9 | Approval | AppSail के लिए Catalyst **Production environment बनाना** संस्थापक approval का कदम है; हर नई AppSail सेवा भी |

- "सबकुछ AppSail पर" या "कसौटी के बिना AppSail पर" नहीं। "Credits की चिंता नहीं" से कसौटी या सुरक्षा ढीली नहीं होती।
- Catalyst कोड साधारण Node/Python app रहे जो Cloud Run या VPS पर भी चल सके ([Rule 00](../rules/00-SAMVIDHAN.md) §1.1, [Rule 18](../rules/18-runtime-portability.md)); हर Catalyst कॉल adapter के पीछे, fallback के साथ।
- कोई कार्य AppSail जाए तो वह Core से **हटेगा**; दोनों में नहीं चलेगा।
- **AppSail के आँकड़े (30 s, 2 GB, 100 concurrent, 5 instances) Catalyst के प्रकाशित दस्तावेज़ों से plan (PR #969) में लिए गए थे; आज इस repo या खाते से सत्यापित नहीं (H)।** माप से पहले इन्हें गारंटी न मानें।

## 3. Service-map

स्तंभ: Platform | Service | वर्तमान उपयोग | लक्ष्य उपयोग | Owner | Allowed work | Prohibited/duplicate work | Data/secret सीमा | लागत/credit स्रोत | स्थिति | प्रमाण

| Platform | Service | वर्तमान उपयोग | लक्ष्य उपयोग | Owner | Allowed work | Prohibited/duplicate work | Data/secret सीमा | लागत/credit स्रोत | स्थिति | प्रमाण |
|---|---|---|---|---|---|---|---|---|---|---|
| Cloudflare | Workers | Frontend apps | Frontend यथावत | Frontend | UI, SSR/static, edge redirect | Backend API, DB, heavy job | Public config; backend secret नहीं | Cloudflare plan/free limit | Live | (H) [`deploy-frontend.yml`](../.github/workflows/deploy-frontend.yml), [Rule 03](../rules/03-infrastructure-vps.md) |
| Cloudflare | DNS/Proxy/TLS | Domain, `api` tunnel DNS, frontend routes (`api` का वास्तविक स्थान UNVERIFIED, अंतिम ज्ञात VPS) | `api` का Cloud Run की ओर जाना केवल संस्थापक-अनुमोदित cutover पर। **Proposed (plan V04, V25, V26):** Worker route से Host-ठीक proxy + Cloudflare Access (Core में token सत्यापन) और Direct-origin bypass का negative test; webhooks का hostname वही; panel domains की redirect/TLS Cloudflare पर; जब सूची (Q3) मिले | Platform | DNS, TLS, WAF/rate limit, redirect | Application logic, storage | DNS token least privilege | Cloudflare | Live (H) (`api` अंतिम ज्ञात VPS पर, **आज UNVERIFIED**); cutover Planned, **अनुमोदित नहीं** | (H) [gcp README](gcp/README.md) §8 |
| Cloudflare | R2 | Backup/model, optional media; Core का storage driver R2 | Private/public files का authoritative store; **private bucket, छोटी अवधि की presigned access, Cloud Run से proxy नहीं** ([Rule 18](../rules/18-runtime-portability.md) §2.1) | Core/Worker | Object storage, checksum, lifecycle | DB, queue, compute | Bucket-scoped token; private prefix public नहीं | R2 usage | Partial: driver मौजूद; **आज का कोड Core से file proxy करता है** (`storage.controller.ts`), authoritative नहीं | (H) [gcp README](gcp/README.md) §4, [storage docs](../backend/docs/storage.md) |
| Cloudflare | Tunnel | `api` → VPS | Cutover और rollback window के बाद retire (plan V05, B13/B14) | Platform | केवल rollback window | स्थायी Cloud Run ingress | Tunnel token revoke | Cloudflare | Live/Retire | (H) [docker-compose.yml](../docker-compose.yml) |
| Cloudflare | Workers AI | Core adapter विकल्प | केवल मापा fallback, मुख्य AI नहीं | AI | छोटा inference | Cowork orchestration, dataset स्वामी | API key Secret Manager | Cloudflare usage | Partial | (H) [AI providers](../backend/docs/ai-providers.md) |
| Google Cloud | Cloud Run: `nasven-core-api` (asia-south1) | Deploy और smoke सफल; production traffic के लिए **अनुमोदित नहीं**। Traffic का स्थान अंतिम ज्ञात (H) VPS, **आज UNVERIFIED** | Production Core API, **केवल संस्थापक-अनुमोदित cutover के बाद** | Core | HTTP API, auth, payment, webhook | Media UDP, लंबा batch, DB | Runtime SA, pinned Secret Manager versions | Google credits, फिर measured billing | **Tested** (cutover अनुमोदित नहीं) | (G) Cloud Run पर केवल यही service; (R) [`deploy-core-cloud-run.yml`](../.github/workflows/deploy-core-cloud-run.yml), [`core-api-runtime.json`](gcp/core-api-runtime.json), [gcp README](gcp/README.md) |
| Google Cloud | Cloud Run: heavy-worker | Heavy-worker अंतिम ज्ञात (H) VPS पर; Cloud Run पर **कोई worker service नहीं** | Private PDF/OCR/import worker | Worker | Synchronous job, R2 output, callback। **Idempotency लक्ष्य है:** `jobId` स्थिर कुंजी है, पर अपने-आप idempotent नहीं; callback replay/overwrite की समीक्षा #977 में चल रही है | Public API, Cowork graph | Internal IAM + worker secret | Google credits | **Built** (`main` में merge `b1312f4a`; deploy नहीं) | (G) केवल `nasven-core-api` मौजूद; (R) [`deploy-heavy-worker-cloud-run.yml`](../.github/workflows/deploy-heavy-worker-cloud-run.yml), [heavy-worker runbook](gcp/heavy-worker-runbook.md) |
| Google Cloud | Cloud Run Jobs | कोई Job सत्यापित नहीं (जाँच केवल services सूची की थी) | Schema migration (plan V03: मौजूदा `db-migrate.yml` के बाद एक ही मार्ग), encrypted `pg_dump` backup (plan V13), लंबा batch | Platform | Run-to-completion कार्य | Interactive API | Migration/backup SA अलग | Google credits | Planned | (H) [gcp README](gcp/README.md) "अभी बाकी" |
| Google Cloud | Cloud Tasks | **API बंद** | Worker dispatch, retry | Core | Durable queue, retry, rate limit | Scheduler का दोहराव, DB | OIDC/IAM, payload में secret नहीं | Google credits | **Built** (code/runbook `main` में, `b1312f4a`); resource नहीं बना | (G) API बंद। (R) [heavy-worker runbook](gcp/heavy-worker-runbook.md)। API चालू करना संस्थापक approval का कदम |
| Google Cloud | Cloud Scheduler | **0 jobs**। Tick endpoint code में है | Outbox/cron tick, reconcile | Core | Authenticated recurring trigger | Business logic | OIDC | Google credits | **Built** (code/runbook `main` में, `124e2418`); jobs नहीं बने | (G) 0 jobs (इस दिन दोबारा जाँचा)। (R) [scheduler runbook](gcp/scheduler-runbook.md) |
| Google Cloud | Secret Manager/WIF | Core runtime secrets और keyless deploy identity (audit के अनुसार WIF binding का दायरा [Rule 28](../rules/28-security-gates.md) B.4 के लक्ष्य से चौड़ा है; इस PR से UNVERIFIED) | Managed runtime secrets का authoritative store (Core API के लिए, [Rule 24](../rules/24-github-actions-secrets-mandatory.md)) | Platform | Secret version, keyless deploy | Secret value Git/log/chat में | Least-privilege SA, pinned version | Google credits | **Built** (workflow/docs `main` में); Core deploy सफल होना अप्रत्यक्ष संकेत है, अलग Tested प्रमाण नहीं | (R) [gcp README](gcp/README.md), [`gcp-secrets.yml`](../.github/workflows/gcp-secrets.yml) |
| Google Cloud | Artifact Registry | Core image | Core/worker images, digest से | Platform | Immutable digest images | Source/data storage | Deployer/runtime अलग | Google credits | **Built**; image की मौजूदगी UNVERIFIED | (R) [gcp README](gcp/README.md) |
| Google Cloud | Logging/Monitoring/Uptime | Cloud Run के default logs | Logs, metrics, alert, uptime | Platform | Observability | Business data warehouse | Log redaction | Google credits/measured | Planned | (H) |
| Google Cloud | Gemini/Vertex AI | Gemini adapter/Cowork provider | मुख्य product AI; Catalyst QuickML का **fallback** | AI | Inference, RAG/eval | Identity/payment स्वामी | Dataset निजी, key Secret Manager | Google credits | Partial | (H) [AI providers](../backend/docs/ai-providers.md) |
| Google Cloud | GCP helper VPS | Uptime Kuma monitor | **हटाया जा चुका (संस्थापक 2027-01-02)**; नया Cloud Monitoring uptime check चाहिए (plan V15) | Platform | केवल बाहरी monitor | Production backend/secret | Production secret नहीं | Free tier/measured | Live/Retire | (H) [Rule 03](../rules/03-infrastructure-vps.md) |
| AWS | Lightsail VPS | **Production traffic अंतिम ज्ञात (H) यहीं, आज UNVERIFIED**: Core API, heavy-worker, Caddy, cloudflared आदि (LiveKit/coturn/Asterisk retire) | संस्थापक-अनुमोदित cutover और rollback window के बाद retire; **Proposed:** शर्तें [plan भाग 2 §4](../plan/vps-retirement-plan-batches.md) (traffic शून्य, restore drill, secrets rotate, पहुँच revoke) | Platform | Production (cutover तक); बाद में केवल rollback window | नया production कार्य | `.env` हटाना/rotate | Lightsail billing | Live/Retire | (H) [docker-compose.yml](../docker-compose.yml), [Rule 03](../rules/03-infrastructure-vps.md) |
| AWS | Lambda/EventBridge | Production भूमिका नहीं; कुछ बना नहीं | **केवल** backup manifest verify और स्वतंत्र alert, अलग approval के बाद (Rule 00 §1.2 का अपवाद); production compute नहीं | Platform | छोटा scheduled verification | Core/worker दोहराव | S3 prefix read-only, SNS publish | AWS credits | Planned | (H) [stateless plan](../plan/stateless-compute.md) |
| AWS | S3 | Backup विकल्प | Disaster copy, lifecycle | Platform | Encrypted backup प्रति | Primary media/DB | अलग writer/restore identity | AWS credits | Planned | (H) |
| AWS | SNS/CloudWatch | Alert विकल्प | स्वतंत्र alert | Platform | Notification/metric | Primary observability दोहराव | Topic least privilege | AWS credits | Planned | (H) |
| AWS | Kiro | Coding agent setup | Development/review सहायता | Founder | Code/PR सहायता, merge संस्थापक | Production runtime | Repo scope सीमित | AWS credits | Partial | (F) |
| Zoho Catalyst | QuickML LLM/RAG/KB | `quickml.adapter.ts` (असली client, कोड तैयार); कोई असली endpoint नहीं बना | अपने AI के लिए: मापा pilot, **feature flag के पीछे (डिफ़ॉल्ट OFF)**, Gemini fallback के साथ | AI | Bounded LLM/RAG, citations, छोटा timeout | Cowork orchestration, payment, DB, असली ग्राहक/PII (DPA और approval तक) | Data center IN (F); dedicated OAuth scope; retention जाँच; prompts में secret/PII नहीं | Catalyst credits: ₹1 लाख, 8 माह (F; तारीखें अनसत्यापित); कोड का मासिक hard cap | **Partial: कोड तैयार (client, durable PG ledger, hard cap), production में OFF।** `AI_QUICKML_ENABLED` संस्थापक की लिखित स्वीकृति तक OFF; endpoint, Self Client और eval अभी नहीं बने; credentials अकेले इसे चालू नहीं करते। [Runbook](../backend/docs/quickml-runbook.md) | (R) [`quickml.adapter.ts`](../backend/services/core-api/src/modules/ai/adapters/quickml.adapter.ts), [`catalyst.adapter.ts`](../backend/services/core-api/src/modules/ai/adapters/catalyst.adapter.ts), [gcp README](gcp/README.md) "अभी बाकी" |
| Zoho Catalyst | AppSail | Production उपयोग नहीं (केवल [lesson pilot](pilots/lesson/README.md) की rehearsal); खाते में Production environment नहीं बना | §2 की कसौटी पर खरे छोटे Python/Node कार्य; पहला उम्मीदवार QuickML gateway, केवल मापे परीक्षण के बाद | Integration | कसौटी 1 से 9 पर खरे कार्य; payload सीमित; prompts log नहीं | Core API, भारी कार्य (PDF/OCR/import), agent, media, scraper, अपरीक्षित कार्य | Dedicated CLI token ([Rule 24](../rules/24-github-actions-secrets-mandatory.md) में पंजीकृत हो कर), bearer auth | Catalyst credits; instance-uptime का बिल मापना बाक़ी | Planned; Production environment **संस्थापक approval के बाद** | (R) [pilot README](pilots/lesson/README.md); (F) |
| Zoho Catalyst | Job Scheduling/Job Pool | उपयोग प्रमाण नहीं | केवल Zoho-side job, यदि आवश्यक | Integration | Catalyst कार्य trigger | Core outbox का दोहराव | Dedicated credential | Catalyst credits | Parked | (H) |
| Zoho Catalyst | Signals | उपयोग प्रमाण नहीं | Zoho event, यदि आवश्यकता | Integration | Event से bounded handler | Payment webhook दोहराव | Signature/idempotency | Catalyst credits | Parked | (H) |
| Zoho Catalyst | Stratus | उपयोग प्रमाण नहीं | स्वीकृत export/backup की दूसरी प्रति | Platform | Object copy | Primary private storage दोहराव | Private bucket, checksum | Catalyst credits | Parked | (H) |
| Firebase | FCM | Push notification | Push यथावत | Core | Device push | Auth, Firestore, storage | Service account Secret Manager | Firebase quota | Live/Partial | (H) [gcp README](gcp/README.md) |
| Neon | PostgreSQL | Production DB | DB, checkpoint, job/outbox state | Core | Transactional data | File blob, queue का अनियंत्रित दोहराव | TLS, अलग roles/branches | Neon plan | Live | (H) [docker-compose.yml](../docker-compose.yml) |
| Razorpay | Payments/webhook | Report/subscription payment | मौजूदा seller payment | Payments | Checkout, webhook, refund | Marketplace/split अभी नहीं | Webhook secret Secret Manager | Gateway fee | Live/Partial | (H) |
| Zoho Payments | Payments/webhook | Dual gateway | मौजूदा seller payment | Payments | Checkout, webhook | Catalyst compute से भ्रम नहीं | Signing/webhook secret | Gateway fee | Live/Partial | (H) |
| Zoho Books/Mail/Projects | Business integration | Core में connector/OAuth | अभी Core में; Catalyst Connections के साथ मूल्यांकन बाद में, अलग approval | Integrations | Invoice/mail/project sync | Core DB का दूसरा सत्य | OAuth token encrypted; refresh-token स्वामित्व का निर्णय बाक़ी | Zoho plan | Partial | (H) |
| LiveKit (VPS) और call recording storage | Media | Self-hosted LiveKit VPS पर | **Retire (संस्थापक निर्णय 2027-01-02)**: LiveKit Cloud भी नहीं, consultation-call feature बंद (plan V18/V19, batch B12f) | Consult | WebRTC room/media | Core API | `nasven-system-*-livekit-*` revoke | शून्य | Retire | (H) [Rule 03](../rules/03-infrastructure-vps.md) |
| SIP/PBX (Asterisk), WireGuard mesh | SIP | Asterisk, mesh | **Retire (संस्थापक निर्णय 2027-01-02)**, managed telephony भी नहीं (plan V16/V17) | Consult | Call/SIP | Serverless HTTP पर PBX | ARI/SIP secrets revoke | शून्य | Retire | (H) |
| Oracle VPS | Cowork/Vishtuti host | LangGraph + model | **हटाया जा चुका (संस्थापक 2027-01-02)**; Cowork: Cloud Run पर लाना या स्थगित (संस्थापक का निर्णय, runtime बाक़ी); Vishtuti: स्थगित (plan V21 से V23) | AI | केवल rollback window | नया service | Checkpoint/model export | Oracle free tier | Live/Retire | (H) [`deploy-cowork.yml`](../.github/workflows/deploy-cowork.yml) |

### कार्य-वार routing (तय निर्णय बनाम उम्मीदवार)

| कार्य | Platform | टिप्पणी |
|---|---|---|
| Core API | Cloud Run | संस्थापक का निर्णय |
| PDF/OCR/import, heavy-worker | Cloud Run | भारी कार्य |
| Cowork LangGraph (लंबी/streaming) | Cloud Run | AppSail कसौटी 4 पर विफल |
| Migration/backup, scraper | Cloud Run Job | कसौटी 1 और 4 पर विफल |
| Scheduler tick | Cloud Scheduler से Core | AppSail का कार्य नहीं |
| LiveKit/telephony/media | Retire (संस्थापक निर्णय 2027-01-02) | उपयोग नहीं |
| QuickML gateway | AppSail **उम्मीदवार** | कसौटी 6 (माप) अभी पूरी नहीं |
| छोटे Node/Python integration/formatter endpoints | AppSail **उम्मीदवार, कोई नाम तय नहीं** | पहचान और माप अभी नहीं हुआ |

## 4. Service-map नियम

1. हर कार्य का एक platform owner होगा।
2. वही कार्य Cloudflare, Google, AWS और Catalyst में दोहराया नहीं जाएगा।
3. इस map से बाहर नई service जोड़ने से पहले संस्थापक approval आवश्यक है।
4. हर migration PR में इस तालिका का संबंधित भाग, canonical docs और rules अद्यतन होंगे।
5. पुरानी/विरोधी जानकारी हटेगी या स्पष्ट **superseded** चिह्नित होगी; दो परस्पर विरोधी "वर्तमान सत्य" नहीं रहेंगे।
6. स्थिति प्रमाण सहित लिखी जाएगी। Config या adapter होना Live उपयोग नहीं है।
7. Data और secret सीमा हर service के लिए लिखी जाएगी; secret मान कभी नहीं।
8. लागत/credit स्रोत और kill switch हर paid service के लिए लिखा जाएगा।
9. **PostgreSQL (Neon) ही authoritative है।** कोई दूसरी database, Catalyst Data Store, Stratus या अन्य सेवा डेटा का दूसरा सत्य नहीं बनेगी; AppSail/QuickML/Worker केवल गणना करें, state Core के माध्यम से PostgreSQL में रहे।
10. "Tested"/"Built"/"Live" का आधार प्रमाण-चिह्न से दिखना चाहिए; (H) अकेला Live का प्रमाण नहीं (§1 UNVERIFIED का नियम)।

## 5. Change-control

नई production service, platform, cloud resource, queue, bucket, database, model endpoint या बाहरी integration जोड़ने से पहले PR/issue में: उद्देश्य, owner और एकमात्र platform, लागत/credit/kill switch, data classification और region, विकल्प और duplicate जाँच, failure mode/rollback/exit plan, और **संस्थापक approval**। **हर नई service पर ये सब लिखित होंगे:** IAM matrix (कौन identity किस resource पर कौन-सी अनुमति, न्यूनतम), data classification (PII/निजी/सार्वजनिक), संस्थापक approval, लागत सीमा और kill switch, rollback, observability (logs, metric, alert)। उसी PR में service-map, docs, संबंधित rules, runbook, monitoring/budget और tests अद्यतन होंगे। हर PR पर [Rule 28](../rules/28-security-gates.md) के security gate लागू हैं।

## 6. Rule-संशोधन अभिलेख: managed-first लक्ष्य और platform routing

यह अभिलेख "managed-first लक्ष्य, चरणबद्ध gates के साथ; production अब भी VPS जब तक संस्थापक cutover अनुमोदित न करे" वाले संशोधन के 8 बिंदु दर्ज करता है।

1. **कारण और प्रमाण:** संस्थापक का 2027-01-01 निर्णय (Core API को Cloud Run पर ले जाना; repo में [Rule 24](../rules/24-github-actions-secrets-mandatory.md) और `check-frontend-topology.ts` में पहले से दर्ज) और 2027-01-02 का routing निर्देश। प्रमाण: (G) Cloud Run पर `nasven-core-api` मौजूद; (R) `deploy-core-cloud-run.yml` `main` में है, जिससे Rule 00/03/05/18 और `AI_INSTRUCTIONS.md` के "Cloud Run is not used" वाक्य `main` के भीतर ही विरोधी हो गए थे।
2. **संस्थापक approval:** निर्देश संस्थापक ने दिया है। औपचारिक approval **इस PR के merge पर मानी जाएगी** (merge केवल संस्थापक करता है)।
3. **Scope:** इस repo के सभी rules/docs; Cloud Run, Catalyst AppSail/QuickML। Firebase Functions और Vercel पर प्रतिबंध **यथावत** है। AWS Lambda पर प्रतिबंध production application/API/worker compute के लिए यथावत है; **अपवाद (संस्थापक, 2027-01-02):** AWS (Lambda/EventBridge/SNS/S3) केवल अलग, approved backup verification और alert भूमिका के लिए। यह दिशा है, अनुमति नहीं: हर resource पर अलग approval ([Rule 28](../rules/28-security-gates.md) B gate 5), backup writer और restore identity अलग, और बजट-प्रमाण। Rule 00 §1.2 में वही शब्द।
4. **अपवाद:** कोई स्थायी अपवाद नहीं। AppSail पर कोई कार्य कसौटी (§2) और संस्थापक approval के बिना नहीं जाएगा।
5. **लागू होने की तिथि:** 2027-01-02। Transition: पुराने दस्तावेज़ों में जहाँ विरोधी वाक्य हैं वे इसी PR में "superseded" चिह्नित हैं; `plan/` के ऐतिहासिक प्रस्ताव अपने "Historical proposal" चिह्न के साथ बने रहेंगे।
6. **संबंधित docs/tests:** यह फ़ाइल; संशोधित Rule 00, 02, 03, 05, 07, 11, 18, 19, 28; `AI_INSTRUCTIONS.md`; [Deployment Portability](DEPLOYMENT-PORTABILITY.md); PR template का checklist। **यह PR केवल docs नहीं है:** `check-frontend-topology.ts` बदला (Cloud Run workflow का exact allowlist, fail-closed) और `backend/tests/test-frontend-topology-guard.ts` (`npm run test:frontend-topology`) जुड़ा; guard का policy-self-test मौजूदा CI step में चलता है।
7. **पुराने rule से संबंध:** संशोधन और **supersede** केवल इन वाक्यों का: "Cloud Run is not used" (Rule 00 §1.2, Rule 03 §0, Rule 05 §2.1, Rule 18 शीर्ष), "only the VPS is deployed today" और "Banned: Catalyst AppSail" (`AI_INSTRUCTIONS.md`)। **Rule 00 §1.1 (zero lock-in), Rule 18 (portability), एक कार्य एक platform और Rule 24 यथावत।** पुराने वाक्य मिटाए नहीं गए, "Superseded 2027-01-02" चिह्न के साथ रखे गए।
8. **समीक्षा:** (क) #977/#978 के merge पर; (ख) Production cutover के संस्थापक-अनुमोदन पर, तब "Production अब भी VPS" वाले वाक्य बदलें; (ग) AppSail के पहले मापे परीक्षण या Production environment बनने पर।

## 7. Rule 08 सीमा (400 पंक्ति / 8 फ़ाइल) और PR का आकार

यह PR सीमा पार करता है (22 फ़ाइलें, लगभग 790 पंक्तियों का diff; सीमा 8 और 400)। कारण: एक ही संशोधन के विरोधी वाक्य अलग-अलग फ़ाइलों में हैं, और नियम है कि विरोध जिस फ़ाइल में है वहीं बदला जाए। **सिफ़ारिश:** सबसे सुरक्षित विभाजन है (क) guard + test + `package.json` + Rule 05 §4.6 (पहले merge, क्योंकि #977 का CI इसी पर निर्भर है) और (ख) बाक़ी नियम/docs। विभाजन न हो तो PR-विवरण में कारण, सीमा, जोखिम और संस्थापक का लिखित अपवाद-निर्णय दर्ज हो। **निर्णय संस्थापक का है।**

## 8. संबंधित खुले PR (आज की स्थिति, 2027-01-02)

| PR | स्थिति | इस फ़ाइल में |
|---|---|---|
| #960 | खुला, merge state `dirty`, rules 00/05/18 का संशोधन-प्रस्ताव | इसके सही अंश (gated activation, no-deadline VPS retirement, single active writer) इस PR में शामिल; सिफ़ारिश: #960 supersede हो |
| #969 | खुला, plan; handoff के अनुसार पुराने आधार पर | कोई बदलाव नहीं; plan `main` में नहीं है, इसलिए यहाँ उसका link नहीं |
| #977, #978 | `main` में merge (`b1312f4a`, `124e2418`) | **Built**, deployed नहीं (G)। Live/Tested के लिए संस्थापक approval और deploy प्रमाण चाहिए |

## 9. VPS retirement: घटक-वार लक्ष्य (Proposed, कोई live बदलाव नहीं)

पूरी inventory, कारण, लागत, IAM, kill switch और rollback: [VPS retirement plan](../plan/vps-retirement-plan.md) (भाग 1), [लागत/IAM/rollback](../plan/vps-retirement-plan-costs.md) (भाग 1ख), [batch क्रम](../plan/vps-retirement-plan-batches.md) (भाग 2) और [delete checklist, cleanup, जोखिम](../plan/vps-retirement-plan-closeout.md) (भाग 3)। यह तालिका केवल **लक्ष्य** है, स्थिति **Planned**, हर कदम अलग संस्थापक approval के बाद। "VPS पर live" की पुष्टि इस PR में नहीं हुई (UNVERIFIED, plan §6.3)।

| VPS घटक | Proposed लक्ष्य | एकमात्र platform |
|---|---|---|
| Core API (V01) | `nasven-core-api` Cloud Run, Cloudflare proxy/Access के पीछे | Cloud Run |
| heavy-worker (V02) | Private Cloud Run + Cloud Tasks | Cloud Run |
| migrate (V03) | एक ही मार्ग: `db-migrate.yml`, बाद में Cloud Run Job | Cloud Run Job |
| Caddy/panel, cloudflared, PM2 frontends (V04 से V06) | Cloudflare DNS/proxy/Workers; tunnel cutover के बाद retire | Cloudflare |
| Vault (V11) | Private R2, presigned access | Cloudflare R2 |
| Scheduler (V12) | Cloud Scheduler (2 OIDC jobs) | Cloud Scheduler |
| Backups (V13) | Neon PITR + encrypted `pg_dump` Job → R2; AWS केवल verify/दूसरी प्रति (अलग approval) | Cloud Run Job, R2 |
| Prometheus, helper VPS (V14, V15) | Cloud Monitoring alerts और uptime check | Google Cloud |
| LiveKit, coturn, Asterisk, WireGuard (V16 से V19) | Retire (संस्थापक निर्णय 2027-01-02), migrate नहीं | कोई नहीं |
| Scraper (V20) | स्थगित; ज़रूरत पर isolated Cloud Run Job | स्थगित |
| Cowork, Vishtuti, Oracle (V21 से V23) | Oracle हटा; Cowork: Cloud Run पर लाना या स्थगित (संस्थापक); Vishtuti: स्थगित | Cloud Run या स्थगित |
| SMTP (V24) | Zoho Mail (Core adapter) | Zoho |
| `.env`, SSH (V27, V28) | Secret Manager एकमात्र स्रोत; rotation और revoke | Secret Manager |

**Catalyst:** कोई VPS घटक AppSail कसौटी (§2) पर खरा नहीं उतरा (plan §2.3)। Catalyst की भूमिका VPS retirement से बंधी नहीं: QuickML अलग, मापा हुआ, default-OFF pilot है।

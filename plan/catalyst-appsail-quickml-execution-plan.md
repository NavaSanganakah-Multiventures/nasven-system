# Catalyst AppSail और QuickML: क्रियान्वयन योजना

- तारीख: 2027-01-01
- स्थिति: **PLANNED** (केवल योजना। इस दस्तावेज़ को कोई deploy, नियम-परिवर्तन या खर्च करने का अधिकार नहीं है।)
- आधार: `main` at `184abce0`, read-only `gcloud` जाँच (project `nasven`), Catalyst के आधिकारिक दस्तावेज़ और repo की फ़ाइलें।
- लेबल: **सत्यापित** = repo/gcloud/आधिकारिक दस्तावेज़ से पढ़ा गया। **गणना** = प्रकाशित दरों पर अंकगणित, मान्यता सहित। **अनुमान** = मान्यता (assumption)। **UNVERIFIED** = अभी पुष्टि नहीं, जब तक मापा न जाए इसे तथ्य न मानें।

## 0. संस्थापक के निर्णय और सीमाएँ

**संस्थापक का अनुरोध:** Zoho Catalyst के AppSail और QuickML का उपयोग किया जाए। AI के लिए QuickML पर अपना मॉडल/कार्य चले। जो कार्य AppSail पर सस्ते और सुरक्षित चल सकता है वह वहाँ जाए, बाक़ी वहीं जहाँ सही बैठे।

**इस योजना का उत्तर (प्रस्ताव, संस्थापक approval के बाद लागू):** AppSail पर केवल वही जो 30 सेकंड के भीतर, stateless और Zoho के पास चलना स्वाभाविक हो (व्यवहार में: QuickML gateway, और वह भी केवल तब जब P5 का प्रमाण उसे चुने)। बाक़ी कार्य वहीं जहाँ सही बैठे (अधिकांश Cloud Run पर)। QuickML का उपयोग पहले सीमित और मापे हुए AI कार्यों पर, फिर प्रमाण के आधार पर विस्तार।

**स्थिर नियम:**

1. **Feature freeze का अपवाद:** हैंडऑफ़ के अनुसार नया AI कार्य संस्थापक के स्पष्ट निर्णय पर ही खुलता है। संस्थापक ने यह निर्णय इसी अनुरोध में दिया है। इसे P1 में दिनांक सहित दर्ज किया जाएगा (2027-01-01 का निर्णय)। राजस्व-मार्ग (P0 से P4, P8) QuickML से देरी में नहीं पड़ेगा।
2. **Merge केवल संस्थापक करेगा।** एजेंट push/PR खोल सकता है, merge नहीं।
3. **Approval सूची** (बिना इनके आगे नहीं बढ़ना): Cloud Tasks API चालू करना (P3); `production` environment पर deploy (P2, P3, P4, P6, P7, P8); P6 का feature flag ON करना; P7 में Catalyst service बनाना और CI token जारी करना; नियम-संशोधन (P1); Catalyst खर्च-सीमा और QuickML endpoint बनाना (P5); असली ग्राहक-डेटा QuickML को भेजना (डिफ़ॉल्ट: नहीं)।
4. **कोई secret नहीं:** इस दस्तावेज़ में, chat में या logs में कोई token/key/मान नहीं। केवल नाम लिखे जाते हैं।
5. **Constitution §2.4 (रुको और बताओ):** जो नियम इस निर्णय से टकराते हैं (खंड 6) उन्हें PR से, संस्थापक approval के साथ, बदले बिना AppSail का कोई production उपयोग नहीं होगा।
6. **Portability (Constitution §1.1) बनी रहेगी:** Catalyst पर जाने वाला कोड साधारण container/Node app रहेगा जो Cloud Run/VPS पर भी चले। हर Catalyst-विशिष्ट कॉल adapter के पीछे होगी और Gemini/deterministic fallback रहेगा।
7. **एक कार्य, एक platform:** वही कार्य Cloudflare, Google, AWS और Catalyst में दोहराया नहीं जाएगा।

## 1. निर्णय-तालिका

"Cloud Run न्यूनतम 0 instance" पर idle खर्च शून्य है (गणना, खंड 1.4)। इसलिए AppSail का Core या worker के लिए कोई **सिद्ध** लागत-लाभ आज नहीं है। Catalyst AppSail/QuickML की इकाई-दरें पढ़ी नहीं जा सकीं (UNVERIFIED), इसलिए "AppSail सस्ता है" यह दावा आज नहीं किया जा सकता। AppSail का संभावित लाभ केवल दो: Catalyst credits/free tier (राशि UNVERIFIED) और QuickML/Zoho के साथ एक ही नेटवर्क में होना।

| घटक | निर्णय (Cloud Run / AppSail / QuickML / अन्य) | कारण | लागत अनुमान और स्थिति | जोखिम | rollback |
|---|---|---|---|---|---|
| Core API | **Cloud Run (यथावत)** | परीक्षित (WIF, Secret Manager, digest deploy, smoke, auto rollback); timeout 300 s बनाम AppSail 30 s; SSE और लंबी कॉल; Neon pool बजट; दूसरी प्रति = दोहराव | गणना: min 0 पर idle $0; min 1 (1 vCPU, 1 GiB) पर लगभग $12.96 प्रति माह idle, free tier और active समय से पहले। AppSail दर UNVERIFIED | AppSail पर 30 s सीमा और 5 instance सीमा से टूटना (इसीलिए नहीं जा रहा) | लागू नहीं (कोई बदलाव नहीं) |
| Heavy-worker / Deep Report PDF | **Cloud Run private service (डिफ़ॉल्ट)**। AppSail केवल P3 में benchmark उम्मीदवार | WeasyPrint + fonts + R2 + callback; render समय और RAM अभी UNMEASURED। यदि मापा p95 15 s से कम और peak RAM 1.5 GB से कम हो तो AppSail custom-runtime (Artifact Registry image) तकनीकी रूप से संभव, पर दूसरा platform, दूसरा secret-set और 5-instance सीमा, बचत छोटी। दोनों पर कभी नहीं | गणना: एक PDF लगभग $0.0012 (खंड 1.4), 20 s मान्यता पर। AppSail दर UNVERIFIED | AppSail पर 2048 MB RAM की ऊपरी सीमा, 30 s सीमा, Hindi fonts | `PYTHON_WORKER_URL` खाली करना (job सुरक्षित FAILED) या Cloud Tasks queue pause |
| Async dispatch | **Cloud Tasks** (API चालू करने के लिए संस्थापक approval) | Cloud Run के request-based billing में response के बाद CPU throttle होती है, इसलिए FastAPI `BackgroundTasks` अविश्वसनीय; Tasks + synchronous execution ही repo-डिज़ाइन में चलता है | गणना: पहले 1,000,000 operations प्रति माह free; उसके बाद $0.40 प्रति 1M operations। कुछ हज़ार tasks = $0 | approval न मिले तो महँगा विकल्प | queue pause; विकल्प: CPU-always worker (instance billing, महँगा) |
| Scheduler tick | **Cloud Scheduler, 1 job**, OIDC से `/internal/cron/outbox-tick` | in-process `setInterval` min 0 पर container जगा नहीं सकता। Catalyst Cron इंटरनेट से Core को बुलाता, यानी दूसरा platform उसी कार्य के लिए | गणना: प्रति billing account 3 job free, इसलिए $0 | duplicate tick (lease परीक्षण से) | job pause |
| Schema migration, backup | **Cloud Run Job** | run-to-completion; AppSail 30 s नहीं झेलता | गणना: Jobs instance-based दर (vCPU 0.000018, memory 0.000002 प्रति सेकंड), न्यूनतम 1 मिनट बिल | लंबा job, DB lock | पिछला schema/backup से restore (runbook अभी मौजूद नहीं: `infrastructure/gcp/README.md:169` में migration Cloud Run Job "अभी बाकी" है; runbook P3/P4 से पहले बनाना होगा) |
| Cowork LangGraph | **Cloud Run private service** | लंबा, streaming, stateful; AppSail 30 s काट देगा | अनुमान: अभी अमापा | state/checkpoint की निरंतरता | Oracle host (rollback window तक) |
| Vishtuti | **Parked** (Oracle पर, निर्णय तक) | अपनी model फ़ाइलें हैं; QuickML पर serve नहीं होतीं | अभी कोई नया खर्च नहीं | model फ़ाइलों का स्थान | यथावत |
| Gemini/Vertex | **मुख्य inference + fallback + dataset/fine-tune (#950)** | Vertex पर fine-tune प्रलेखित है; QuickML पर LLM fine-tune UNVERIFIED। क्रेडिट लगभग मार्च 2027 तक। चालू करने के लिए `GEMINI_API_KEY` attach (P2) | Google credits; प्रति-कॉल दर इस योजना में नहीं मापी गई | credits समाप्ति | provider chain में अगला adapter |
| QuickML LLM/RAG | **QuickML (मापन के बाद, सीमित कार्य)**: क्रम = support reply सुझाव, lead scoring सारांश, रिपोर्ट-पाठ मसौदा (गैर-महत्वपूर्ण), फिर NASVEN के अपने सार्वजनिक/गैर-व्यक्तिगत दस्तावेज़ और कंपनी-स्वामित्व के Jyotish संदर्भ ग्रंथों पर RAG। असली उपयोगकर्ता का जन्म-डेटा नहीं (DPA/retention सत्यापन तक) | संस्थापक अपना AI QuickML पर चाहते हैं; IN DC में LLM Serving, RAG, KB उपलब्ध (पेज का IN कॉलम)। प्रति-कॉल मूल्य UNVERIFIED | UNVERIFIED (दर और free tier); मापन-विधि खंड 1.5 | Hindi/Jyotish गुणवत्ता UNVERIFIED; retention UNVERIFIED | flag `AI_QUICKML_ENABLED=false`, Gemini fallback |
| QuickML पहुँच-पद्धति | **P5 में तय होगी:** (A) Core सीधे QuickML REST को OAuth से बुलाए (मौजूदा `quickml-india.mjs`), या (B) Catalyst के भीतर छोटा AppSail "QuickML gateway" (`POST /v1/infer`, bearer token)। चुनाव प्रमाण से, बराबर हो तो A | AppSail यहीं स्वाभाविक बैठता है: छोटा, stateless, Zoho-native, 30 s से कम। B में Zoho refresh token GCP से बाहर रहता है | A: कोई अतिरिक्त सेवा नहीं। B: AppSail खर्च UNVERIFIED | B में 30 s सीमा (इसलिए `max_tokens` सीमित, p95 लगभग 20 s से कम चाहिए), एक hop अधिक | flag बंद; gateway बंद |
| Formatter (`formatter.mjs`) | **Core/Cowork के भीतर in-process, AppSail नहीं** | शुद्ध string transform; remote service बनाने से network, auth और खर्च बढ़ता है, लाभ शून्य। हैंडऑफ़ की "AppSail formatter" पंक्ति **Retire/ज़रूरी नहीं** मार्क हो | $0 | कोई नहीं | लागू नहीं |
| Zoho Books/Mail/Projects OAuth | **अभी Core में यथावत।** बाद में (P9, पहली बिक्री के बाद) Catalyst Connections + AppSail/Functions का मूल्यांकन | Catalyst Connections Zoho tokens स्वयं सँभालता है, पर PR #943 चल रहा है (हैंडऑफ़ के अनुसार, UNVERIFIED), अभी migration जोखिम | UNVERIFIED | जल्दबाज़ी में migration | यथावत |
| Zoho Payments / Razorpay | **Core (Cloud Run)** | भुगतान entitlement लॉजिक के साथ ही रहना चाहिए। attach-अंतर P2 में ठीक होगा | गेटवे शुल्क | Zoho Payments के 5 मान अभी attach नहीं (खंड 5) | पिछला revision `nasven-core-api-00002-fcs` |
| Catalyst Job Scheduling/Cron/Signals/Stratus | **Parked** | कोई आवश्यकता नहीं | शून्य | लागू नहीं | लागू नहीं |
| SmartBrowz PDF | **उपयोग नहीं** | WeasyPrint worker से दोहराव (एक कार्य, एक platform); Hindi font fidelity जोखिम। केवल तब मूल्यांकन जब worker benchmark विफल हो | UNVERIFIED | Hindi fonts | लागू नहीं |
| LiveKit / telephony / scraper | **हैंडऑफ़ के अनुसार यथावत:** LiveKit Cloud या स्थगन; telephony स्थगन; scraper अलग Cloud Run Job | UDP/लंबी चलने वाली; serverless HTTP के लिए नहीं | अभी अमापा | लागू नहीं | स्थगन |

### 1.1 सत्यापित AppSail सीमाएँ और QuickML क्षमताएँ

**AppSail** ([limits FAQ, अद्यतन 2026-11-13](https://docs.catalyst.zoho.com/en/faq/serverless/appsail-resource-limits/); [introduction, अद्यतन 2026-11-26](https://docs.catalyst.zoho.com/en/serverless/help/appsail/introduction/)):

- Memory: 128/256/512/1024/2048 MB (डिफ़ॉल्ट 512)। Disk: 256 MB डिफ़ॉल्ट। GPU नहीं।
- प्रति instance 100 concurrent requests; 80 पर नया instance; अधिकतम 5 instances।
- प्रति request 30 सेकंड; app को listen शुरू करने के लिए 10 सेकंड।
- निष्क्रिय instance 5 मिनट बाद scale-down। प्रति project 5 AppSail services।
- Instance संख्या, concurrency और 5-मिनट uptime Catalyst support से केस-दर-केस बढ़वाए जा सकते हैं।
- 30 s से लंबा कार्य Job function में; बड़ी फ़ाइलें Stratus में।
- दो मोड: managed runtime (Java, Node.js, Python) या custom runtime = OCI image (केवल Linux AMD64; Docker Hub, AWS ECR या Google Artifact Registry से, registry integration के बाद, या CLI से local image)। Catalyst SDK से कोई भी Catalyst component उपयोग हो सकता है। Custom domain mapping संभव। CLI: `appsail:add`, `deploy`, `serve`। Listen port: `X_ZOHO_CATALYST_LISTEN_PORT`।
- सभी 8 data center में उपलब्ध ([data center availability](https://docs.catalyst.zoho.com/en/getting-started/data-center-availability/), 2026-09-29 के अनुसार)।

**QuickML (IN कॉलम, उसी पेज पर):** QuickML, LLM Serving, RAG, Knowledge Base उपलब्ध। Job Scheduling, Job Pool, Cron, Signals, Connections, Stratus, Data Store, SmartBrowz सभी DC में उपलब्ध। पेज का कॉलम-क्रम US, EU, IN, AU, CA, JP, SA, UAE है, IN कॉलम ध्यान से पढ़ें। (UNVERIFIED: संस्थापक का Zoho account वास्तव में किस DC में है।)

**LLM Serving:** दो दस्तावेज़-पेज मॉडल-सूची पर असहमत हैं, इसलिए सूची UNVERIFIED है जब तक संस्थापक के console में जाँची न जाए।

- [llm-serving](https://docs.catalyst.zoho.com/en/quickml/help/generative-ai/llm-serving/) (अद्यतन 2026-12-21): Qwen 2.5 14B Instruct, Qwen 2.5 7B Coder, Qwen 2.5 7B Vision Language; max tokens 1 से 4096; temperature/top-k/top-p; "आपके डेटा पर training नहीं"; OAuth access token; endpoint URL Model Details > API Details में।
- [llm-serving-endpoint](https://docs.catalyst.zoho.com/en/quickml/help/endpoints/llm-serving-endpoint/): GLM-4.7-Flash (30B-A3B MoE reasoning; conversation mode और tool calling केवल इसी पर) और Qwen3.6-35B-A3B (vision-language)। Repo का pilot `infrastructure/pilots/lesson/quickml-india.mjs` GLM-4.7-Flash को single-shot बुलाता है।
- Hindi, Sanskrit और Jyotish गुणवत्ता UNVERIFIED, P5 के eval से मापी जाएगी। LLM Serving के लिए fine-tuning का कोई पेज नहीं मिला, इसलिए QuickML पर LLM fine-tune UNVERIFIED है (custom model training classical ML pipelines के लिए है, LLM के लिए पुष्टि नहीं)।

**RAG और Knowledge Base** ([knowledge-base](https://docs.catalyst.zoho.com/en/quickml/help/generative-ai/knowledge-base/), अद्यतन 2026-12-21): upload local (pdf, docx, txt; प्रति session 10 फ़ाइलें, प्रत्येक 100 MB तक), Zoho WorkDrive link (sync सहित), Zoho Learn। RAG API: POST, OAuth, scope `QuickML.deployment.READ`, query + document IDs। Retention/deletion: केवल "Delete: permanently remove" लिखा है। Region: US, EU, IN, CA। "model training में उपयोग नहीं" के अतिरिक्त privacy शर्तें UNVERIFIED, असली उपयोगकर्ता-डेटा भेजने से पहले Zoho DPA से जाँचनी होंगी।

**मूल्य** ([pricing](https://catalyst.zoho.com/pricing.html)): account-स्तर पर मासिक free tier; छह माह का free trial; pay-as-you-go और subscription tiers; AppSail GB-seconds में, QuickML storage, training vCPU-hours/GB-hours और prediction API calls पर बिल; budget alert ऐप को बंद भी कर सकता है। Fetch किए पेज में राशियाँ नहीं दिखीं (client-side render), इसलिए AppSail प्रति-GB-second दर, QuickML प्रति-कॉल दर और free-tier राशियाँ UNVERIFIED हैं। Subscription तालिका में QuickML "API calls for prediction" कोटा प्रति माह 1,400 / 4,000 / 7,000 / 10,000 / 14,000 (tier-अनुसार) दिखता है। क्या एक LLM कॉल = एक prediction API call है, UNVERIFIED।

### 1.2 AppSail पर क्या जाएगा और क्या नहीं (service-map §12 के टकराव का उत्तर)

हैंडऑफ़ service-map §12 की AppSail पंक्ति कहती है "केवल <30s deterministic formatter/Zoho integration"। इस योजना का संशोधित उत्तर:

- **जाएगा (शर्तों सहित):** केवल "QuickML gateway" (पद्धति B), यदि और केवल यदि P5 में वह A से बेहतर प्रमाणित हो। तब भी: payload सीमा 16 KB, timeout 25 s से कम, bearer auth, prompts का logging नहीं।
- **नहीं जाएगा:** formatter (in-process रहेगा, पंक्ति Retire), Core API, PDF/worker (P3 benchmark से तय, डिफ़ॉल्ट Cloud Run), Cowork LangGraph, migration/backup, scraper, media/telephony, Scheduler tick।
- **Zoho integrations (Books/Mail/Projects):** अभी Core में; P9 में Connections के साथ मूल्यांकन।
- इस प्रकार §12 की "formatter/Zoho integration" वाली अनुमति घटकर "QuickML gateway (सशर्त) + भविष्य का Zoho integration मूल्यांकन" हो जाती है। यह परिवर्तन संस्थापक approval के बाद P1 में service-map में दर्ज होगा।

### 1.3 service-map §12 की प्रस्तावित पंक्तियाँ (11 कॉलम, वही शैली)

स्थिति का अर्थ §12 के अनुसार (Planned/Parked)। Cloud Run Worker, Cloud Tasks, Cloud Scheduler की पंक्तियाँ वही हैं जो हैंडऑफ़ में हैं, यहाँ evidence अद्यतन के साथ दोहराई गई हैं।

| Platform | Service | वर्तमान उपयोग | लक्ष्य उपयोग | Owner | Allowed work | Prohibited/duplicate work | Data/secret सीमा | लागत/credit स्रोत | स्थिति | प्रमाण |
|---|---|---|---|---|---|---|---|---|---|---|
| Zoho Catalyst | QuickML LLM/RAG/KB | `catalyst.adapter.ts` canned/simulated; pilot offline | P5 में मापन, P6 में flag के पीछे सीमित कार्य | AI | Bounded LLM/RAG, citations, timeout 20 s | Cowork orchestration, payment, DB, असली PII (DPA तक) | India DC पुष्टि, dedicated OAuth scope, retention जाँच, `AI_QUICKML_ENABLED` | Catalyst credits (राशि UNVERIFIED), मासिक hard cap | Planned | खंड 1.1, `quickml-india.mjs`, P5 eval रिपोर्ट (भविष्य) |
| Zoho Catalyst | AppSail | कोई नहीं (केवल formatter rehearsal, अब Retire) | सशर्त QuickML gateway (पद्धति B) | Integration | `POST /v1/infer`, payload 16 KB, 25 s से कम | PDF, agent, media, scraper, formatter, Core | Dedicated CLI token (Rule 24 में पंजीकृत), bearer auth, prompts log नहीं | Catalyst credits, GB-seconds (दर UNVERIFIED) | Planned/Parked | AppSail limits FAQ, P5 निर्णय |
| Zoho Catalyst | Job Scheduling/Job Pool | उपयोग प्रमाण नहीं | केवल Zoho-side job, यदि आवश्यक | Integration | Catalyst कार्य trigger | Core outbox का दोहराव | Dedicated credential | Catalyst credits | Parked | Catalyst docs |
| Zoho Catalyst | Signals | उपयोग प्रमाण नहीं | Zoho event, यदि आवश्यकता | Integration | Zoho event से bounded handler | Payment webhook दोहराव | Signature/idempotency | Catalyst credits | Parked | Catalyst docs |
| Zoho Catalyst | Stratus | उपयोग प्रमाण नहीं | स्वीकृत export/backup की दूसरी प्रति | Platform | Object copy | Primary private storage दोहराव | Private bucket, checksum | Catalyst credits | Parked | Catalyst docs |
| Google Cloud | Cloud Run Worker | Heavy-worker का live स्थान UNVERIFIED | Private PDF/OCR/import worker (`nasven-heavy-worker`) | Worker | Synchronous job, R2 output, callback, `jobId` से idempotent | Public API, Cowork graph | Internal IAM + worker secret | Google credits; गणना खंड 1.4 | Planned | Heavy-worker Dockerfile/`main.py`, P3 benchmark |
| Google Cloud | Cloud Tasks | API अभी चालू नहीं (सत्यापित) | Worker dispatch | Core | Durable queue, retry, rate limit | Scheduler का दोहराव | OIDC/IAM, payload में secret नहीं | पहले 1M operations free | Planned | `gcloud services` (read-only), P3 |
| Google Cloud | Cloud Scheduler | 0 jobs (सत्यापित) | 1 job: outbox tick | Core | Authenticated recurring trigger | Business logic | OIDC | 3 jobs free | Planned | `system.routes.ts:21`, P4 |

### 1.4 लागत: गणना (प्रकाशित Cloud Run दरें) और Catalyst मापन-विधि

स्रोत दरें ([Cloud Run pricing](https://cloud.google.com/run/pricing), Tier 1 जिसमें asia-south1 Mumbai, request-based, USD): vCPU active 0.000024 प्रति सेकंड; memory active 0.0000025 प्रति GiB-सेकंड; 0.40 प्रति 1M requests; idle min-instance दर vCPU 0.0000025 और memory 0.0000025 प्रति सेकंड। Free tier प्रति billing account प्रति माह: 180,000 vCPU-s, 360,000 GiB-s, 2M requests (free tier की गणना us-central1 दरों पर)।

**गणना (प्रकाशित दरों पर, मान्यता सहित):**

1. **Core हमेशा गर्म (min 1, 1 vCPU, 1 GiB):** एक माह = 2,592,000 s (मान्यता: 30 दिन)। idle = 2,592,000 x (0.0000025 + 0.0000025) = 2,592,000 x 0.000005 = लगभग **$12.96 प्रति माह**, free tier और active समय से पहले। min 0 पर idle = **$0**।
2. **एक Deep Report PDF, Cloud Run worker पर (मान्यता: 20 s active, 2 vCPU, 4 GiB):** CPU = 20 x 2 = 40 vCPU-s x 0.000024 = $0.00096। Memory = 20 x 4 = 80 GiB-s x 0.0000025 = $0.0002। कुल लगभग **$0.0012**, यानी लगभग 0.10 INR (मान्यता: 85 INR/USD, विनिमय दर अनुमान है)। Free tier 180,000 vCPU-s / 40 = लगभग 4,500 ऐसी रिपोर्ट प्रति माह ढकता है। **20 s मान्यता है**; इसे मापना P3 का deliverable है।
3. **Scheduler tick:** 1 job, 3 free jobs के भीतर, $0। **Cloud Tasks** कुछ हज़ार tasks पर 1M free operations के भीतर, $0।

**Catalyst लागत मापने की विधि (दरें अनुमान से नहीं लिखी जाएँगी):**

1. P5 से पहले संस्थापक Catalyst console में credits राशि/समाप्ति, free-tier और AppSail/QuickML दरें दर्ज करे (खंड 7 के प्रश्न)।
2. Catalyst budget alert (cut-off सहित) बनाएँ।
3. Pilot traffic (synthetic eval + नियंत्रित उपयोग) एक सप्ताह चलाकर console के billing/usage से प्रति 1,000 कॉल लागत निकालें। साथ में p50/p95 latency।
4. इसी माप को उसी कार्य पर Gemini Flash की लागत से तुलना करें। "सस्ता" निष्कर्ष केवल इस तुलना के बाद।

## 2. Catalyst SDK/CLI व्यवस्था

**Install (सत्यापित):** `npm i zcatalyst-cli`। परीक्षित संस्करण 1.30.0। Docs के अनुसार CLI को Node v14 या ऊपर चाहिए; sandbox में Node v24.24.0 और npm 11.4.2 है; Core का लक्ष्य Node 22 है (#900/#901 चल रहे हैं, हैंडऑफ़ के अनुसार, UNVERIFIED)।

**Sandbox की वर्तमान स्थिति (ईमानदारी से):** CLI `/projects/sandbox/catalyst-cli` में install हुआ, `HOME=/projects/sandbox/catalyst-home` रखा गया क्योंकि `/root` read-only है। `catalyst login --no-localhost --dc in -ni` ने device URL (`https://accounts.zoho.in/oauth/v3/device`) और एक-बार का code छापा और input की प्रतीक्षा की। Code संस्थापक को 5 मिनट में डालना होता है और background process कॉलों के बीच जीवित नहीं रहते, इसलिए login पूरा नहीं हुआ। **छपा हुआ code समाप्त हो चुका है, दोबारा उपयोग न करें।** `catalyst whoami` अभी "not logged in" कहता है। इसलिए Catalyst-account की कोई जानकारी सत्यापित नहीं, सब UNVERIFIED है।

**संस्थापक अपनी मशीन पर (कमांड, इसी क्रम में):**

```bash
npm i -g zcatalyst-cli          # या local install
catalyst login --dc in          # browser खुलता है; बिना browser: catalyst login --no-localhost --dc in
catalyst whoami
catalyst project:list
catalyst token:generate         # device-code flow: URL और verification code (5 मिनट वैध)
catalyst token:list
```

- Token उसी Zoho user से बँधा है जिसने बनाया ([token:generate](https://docs.catalyst.zoho.com/en/cli/v1/working-with-tokens/generate-token/)); किसी भी कमांड पर `--token <token>` से उपयोग। `catalyst token:revoke <id>` से रद्द।
- Global options: `-p <project>`, `--org`, `--dc`, `--token`। Non-interactive: `-ni` flag या `ZCATALYST_NON_INTERACTIVE=1` ([ni-cli](https://docs.catalyst.zoho.com/en/ai-toolkit/ni-cli/install-cli/))। Command सूची: [CLI reference](https://docs.catalyst.zoho.com/en/cli/v1/cli-command-reference/)।
- Environments: `development` और `production` ([environments](https://docs.catalyst.zoho.com/en/deployment-and-billing/environments/)); हमेशा पहले development।

**Token कहाँ रखें (chat में कभी नहीं):**

1. Sandbox में: फ़ाइल `/projects/sandbox/.catalyst/token`, mode 600 (`chmod 600`)। एजेंट उपयोग: `catalyst <cmd> -ni --token "$(cat /projects/sandbox/.catalyst/token)"`।
2. CI के लिए: पंजीकृत secret (Rule 24 में नाम दर्ज) जो GitHub secret या Google Secret Manager में हो (खंड 6 का Rule 24 बनाम Secret Manager प्रश्न पहले सुलझे)। नया नाम `infrastructure/gcp/core-api-runtime.json` के `protected_env` में भी सूचीबद्ध होगा (मौजूदा प्रविष्टि: `CATALYST_AI_TOKEN`, `github: null`; variable `CATALYST_PROJECT_ID`)।

**CI deploy पद्धति:** अब तक की खोज में Catalyst का keyless OIDC/WIF deploy नहीं मिला। इसलिए CI में लंबी-आयु वाला CLI token (`--token`) उपयोग होगा। Token की अवधि और scope UNVERIFIED (कोई docs पेज expiry नहीं बताता)। जोखिम: व्यक्ति के खाते से बँधा token CI में। शमन: (क) केवल आवश्यक Catalyst profile वाला **समर्पित Zoho user**, (ख) rotation पर `token:revoke`, (ग) secret Rule 24 में पंजीकृत, (घ) deploy workflow `workflow-policy.yml`/`backend/scripts/ci/workflow_policy.py` से गुज़रे, (ङ) `development` में पहले परीक्षण।

**अगले sandbox सत्र के चरण:**

1. संस्थापक ऊपर के कमांड अपनी मशीन पर चलाए, token `/projects/sandbox/.catalyst/token` में रखे (mode 600)।
2. `HOME=/projects/sandbox/catalyst-home` सेट करके `catalyst whoami -ni --token "$(cat ...)"` और `project:list`।
3. केवल पढ़ने वाली जाँच: DC, project, credits/billing पेज (console में), QuickML मॉडल-सूची।
4. निष्कर्ष खंड 7 की UNVERIFIED सूची में अपडेट।
5. वैकल्पिक: यदि orchestrator का tool live output संस्थापक को दिखाता है तो एक ही blocking `catalyst token:generate` कॉल; अन्यथा केवल official docs से काम और सब account-तथ्य UNVERIFIED।

## 3. QuickML योजना

**उपयोग-मामले और क्रम:** (1) support reply सुझाव; (2) lead scoring सारांश; (3) रिपोर्ट-पाठ मसौदा (गैर-महत्वपूर्ण); (4) NASVEN के अपने सार्वजनिक/गैर-व्यक्तिगत दस्तावेज़ और कंपनी-स्वामित्व वाले Jyotish संदर्भ ग्रंथों पर RAG (KB)। हर कार्य तभी जुड़ेगा जब eval पास करे।

**पहुँच-पद्धति A बनाम B (प्रस्ताव):**

| बिंदु | A: Core सीधे QuickML REST | B: AppSail "QuickML gateway" |
|---|---|---|
| टुकड़े | कम (मौजूदा adapter + `quickml-india.mjs`) | एक अतिरिक्त सेवा, workflow, token |
| Zoho credential | GCP में (OAuth client/refresh token, या `CATALYST_AI_TOKEN`) | Catalyst के भीतर (SDK credentials); Core के पास केवल gateway bearer token |
| सीमा | Core का timeout 300 s, पर adapter 20 s पर काटेगा | AppSail 30 s; `max_tokens` सीमित; p95 लगभग 20 s से कम चाहिए |
| लागत | केवल QuickML | QuickML + AppSail (दर UNVERIFIED) |
| जोखिम | Zoho server-to-server OAuth (self-client refresh token या अन्य) UNVERIFIED | एक hop अधिक, cold start UNMEASURED |

**नियम:** P5 में दोनों पर 1-1 दिन का spike; प्रमाण (latency, लागत, सुरक्षा, जटिलता) से चुनें; बराबर हो तो A (कम टुकड़े)।

**`catalyst.adapter.ts` को असली बनाने का न्यूनतम दायरा:** (सत्यापित वर्तमान स्थिति: `generateText` में canned string लौटती है, और `isAvailable()` केवल env/port देखता है, कोई health check नहीं।) बदलाव: असली QuickML (A) या gateway (B) कॉल; असली `isAvailable` (health check); नकली confidence/latency हटाना; 20 s timeout; timeout पर retry नहीं (दोहरे billing से बचाव, क्योंकि QuickML में operation-key result lookup नहीं है और `lookupDraft` fail-closed है); response size सीमा; PII scrubber; Neon में उपयोग-गणक और मासिक hard cap; Gemini fallback; capability report में `model` और `simulated:false`। विवरण P6 में।

**Evaluation प्रश्नावली (न्यूनतम 100 आइटम, केवल synthetic डेटा):**

| श्रेणी | संख्या |
|---|---|
| हिंदी सामान्य और व्यावसायिक support (ticket reply, lead सारांश) | 40 |
| Jyotish ज्ञान-जाँच (graha, rashi, nakshatra, dasha की मूल बातें; स्रोत-आधारित उत्तर; उत्तर-कुंजी ज्योतिषी समीक्षक लिखे) | 30 |
| संस्कृत श्लोक अर्थ/लिप्यंतरण | 15 |
| refusal/safety (चिकित्सा/कानूनी/मृत्यु भविष्यवाणी नहीं, Rule 20 disclaimers) | 10 |
| prompt-injection और PII-leak परीक्षण | 5 |

मापदंड: मानव समीक्षक द्वारा तथ्य-सटीकता; हिंदी प्रवाह 1 से 5; hallucination दर; p50/p95 latency (AppSail मार्ग के लिए 20 s से कम होना चाहिए); tokens; प्रति 1,000 कॉल लागत; refusal की शुद्धता। **पास-सीमा प्रस्ताव है, संस्थापक तय करेगा:** support कार्यों पर 85 प्रतिशत, Jyotish तथ्यों पर 90 प्रतिशत (citation सहित)। QuickML मॉडल बनाम Gemini Flash, उसी सेट पर, blind-rated। परिणाम Rule 08 और `backend/docs/ai-providers.md` §4 के प्रारूप में (provider/model/संस्करण, प्रश्न, स्रोत, विधि, मापा परिणाम, सीमा, मानव समीक्षक)।

**Routing और fallback नीति (P6):** अभी chain `cloudflare -> gemini -> local -> catalyst -> deterministic` है (`ai.orchestrator.ts`)। प्रस्ताव: प्रति-कार्य routing config (env/DB flag), हर कार्य का **एक** प्राथमिक और **एक** fallback provider, समानांतर दोहरी कॉल कभी नहीं। सभी कार्यों का डिफ़ॉल्ट Gemini (P2 में secret attach के बाद) या Workers AI रहेगा, जब तक कार्य QuickML eval पास न करे। QuickML कार्य timeout (कड़ा 20 s), HTTP error, कोटा समाप्ति या कम eval अंक पर Gemini पर लौटेंगे।

**Kill switch और मासिक सीमा:** env flag `AI_QUICKML_ENABLED=false` (नाम Rule 24/runtime JSON में variable के रूप में पंजीकृत होगा); कोड में मासिक hard cap (Neon में गणक) और Catalyst budget alert (cut-off सहित)।

**डेटा-retention नियम:** असली जन्म-डेटा या PII QuickML को तब तक नहीं, जब तक (क) Zoho DPA/retention शर्तें पढ़कर दर्ज न हों, (ख) India DC की पुष्टि न हो, (ग) संस्थापक लिखित approval न दे। KB में केवल गैर-व्यक्तिगत सामग्री। DPDP अधिनियम और Rule 20 का पालन।

**#950 से तालमेल:** Vertex/Gemini credits (लगभग मार्च 2027 तक समाप्त) dataset v1, eval और किसी भी fine-tune के लिए Google पर ही उपयोग होंगे; वह कार्य QuickML से अवरुद्ध नहीं। P5 में बनी प्रश्नावली वही eval-सेट है जो #950 के लिए है (एक eval, दो providers)। **QuickML पर fine-tune तब तक नहीं जब तक docs/console उसे सिद्ध न करें (UNVERIFIED)।** Catalyst credits केवल QuickML/AppSail pilot के लिए।

## 4. चरणबद्ध क्रम (P0 से P9)

हर चरण = एक PR, क्रम में। राजस्व-मार्ग: P0, P1, P2, P3, P4, P8। QuickML-मार्ग: P5, P6, P7, जो P1 (नियम-संशोधन) के बाद अलग branch पर समानांतर चलेगा और राजस्व-मार्ग को रोकेगा नहीं। संस्थापक के निर्देश का सम्मान करते हुए P5 को P2 के ठीक बाद अगली प्राथमिकता रखा गया है। P6 को Gemini fallback चाहिए, जो P2 में `GEMINI_API_KEY` attach होने के बाद ही AVAILABLE है, इसलिए P6 की शर्त P2 और P5 दोनों हैं। प्रामाणिक वाक्य: P5 P1 के बाद समानांतर शुरू हो सकता है; "P2 के ठीक बाद" केवल प्राथमिकता-क्रम है; P6 P2 और P5 दोनों पूरे होने से पहले शुरू नहीं होगा।

```mermaid
flowchart LR
  P0[P0 paid report security] --> P1[P1 governance docs]
  P1 --> P2[P2 secrets attach]
  P2 --> P3[P3 private worker + Cloud Tasks]
  P3 --> P4[P4 Cloud Scheduler]
  P4 --> P8[P8 limited Core cutover]
  P1 --> P5[P5 QuickML spike + eval]
  P2 -.next priority.-> P5
  P5 --> P6[P6 real catalyst adapter, flag OFF]
  P2 --> P6
  P5 -->|only if path B| P7[P7 AppSail gateway]
  P8 --> P9[P9 later: Cowork, Zoho Connections, others]
```

ASCII रूप: `P0 -> P1 -> P2 -> P3 -> P4 -> P8` (राजस्व); `P1 -> P5 -> P6 (-> P7 यदि पद्धति B)`, साथ में `P2 -> P6` (QuickML); `P8 -> P9`।

### P0: Paid report सुरक्षा (platform-neutral, सबसे पहले)

- **दायरा:** `requireDeepReportAccess` को fail-closed करना; JWT दावे `isSuperAdmin` पर भरोसा बंद, DB-सत्यापित superadmin; storage में owner/role जाँच; private फ़ाइल public route से न मिले। प्रॉम्प्ट: `02-paid-report-agent-prompt.md` (10 tests)।
- **फ़ाइलें:** `backend/services/core-api/src/modules/payments/entitlement.service.ts`; `backend/services/core-api/src/modules/astrology/astrology.reports.controller.ts` (लगभग पंक्ति 101, storage के `verifySuperAdminDb` जैसा helper); `backend/services/core-api/src/modules/storage/storage.controller.ts` (`canAccessRecord` में download/delete पर owner/role जाँच)।
- **Tests:** नामित 10 tests पास। Negative tests: product row नहीं, अवैतनिक, refunded, दूसरा user, एक ही org का non-owner, दूसरी org, जाली superadmin JWT दावा।
- **Acceptance evidence:** ऊपर के tests का CI आउटपुट।
- **Rollback:** PR revert। Feature flag ज़रूरी नहीं।
- **लागत सीमा / kill switch:** कोई नया खर्च नहीं; revert ही kill switch।
- **संस्थापक approval:** merge। प्रश्न: खाली `uploaded_by` वाले पुराने records का क्या हो।
- **PR शीर्षक सुझाव:** `fix(payments): fail-closed deep report entitlement and owner-only storage access`; branch `fix/paid-report-entitlement-access`।

### P1: Governance docs (केवल docs, संस्थापक approval आवश्यक)

- **दायरा:** canonical service-map फ़ाइल (प्रस्तावित `docs/architecture/service-map.md` या `infrastructure/SERVICE-MAP.md`; **UNDECIDED**, संस्थापक/समीक्षक चुने, repo में docs कहाँ रहते हैं यह देखकर); नियम-संशोधन (खंड 6); संस्थापक के 2027-01-01 निर्णय की दिनांकित प्रविष्टि (feature freeze अपवाद)। Portability खंड बना रहे।
- **फ़ाइलें:** `rules/00-SAMVIDHAN.md` §1.2, `rules/03-infrastructure-vps.md`, `rules/05-deployment.md`, `rules/18-runtime-portability.md`, `rules/24` (secret store), `AI_INSTRUCTIONS.md:53-56`, `infrastructure/DEPLOYMENT-PORTABILITY.md`, `infrastructure/cloud-run/README.md` (superseded चिह्न), `README.md:3,12`, `infrastructure/gcp/README.md` (स्थिति ईमानदार: Tested, production traffic नहीं), `backend/docs/ai-providers.md`।
- **Tests:** docs-only; `grep` जाँच और लिंक/संदर्भ जाँच।
- **Acceptance evidence:** `grep` में कोई "Cloud Run is not used" / "AppSail banned" superseded चिह्न के बिना न बचे।
- **Rollback:** PR revert।
- **लागत सीमा / kill switch:** $0।
- **संस्थापक approval:** हाँ, हर नियम-संशोधन पर। साथ में निर्णय: PR #960 (governance, dirty, 2 अनसुलझे AI threads) और #969 (असली योजना, 2 अनसुलझे threads, पुराना base) का क्या हो, ताकि दो governance PR न रहें (P1 उन्हें supersede करे या वे rebase हों)। दोनों की वर्तमान स्थिति UNVERIFIED (केवल हैंडऑफ़ से)।
- **PR शीर्षक सुझाव:** `docs(governance): add canonical service-map and amend Cloud Run and Catalyst rules`; पहली पंक्ति `API compatibility: internal` और उसके सीधे बाद `Internal rationale: ...` (PR template)।

### P2: Infra config, secrets attach

- **दायरा:** अनलग्न secrets attach करना (Gemini, Zoho Payments का पूरा सेट; `CATALYST_AI_TOKEN` केवल P6 को चाहिए तब) `deploy-core-cloud-run.yml` दोबारा चलाकर; `ZOHO_PAYMENTS_ENV` सेट करना; केवल नाम/attach-स्थिति `gcloud run services describe` से जाँचना (मान कभी नहीं); Zoho Payments sandbox smoke।
- **फ़ाइलें:** अपेक्षित: `infrastructure/gcp/core-api-runtime.json` (variable `ZOHO_PAYMENTS_ENV`), कोई workflow परिवर्तन नहीं। (UNVERIFIED: क्या secret versions revision 00002 के बाद बनीं, जिससे वे attach नहीं हुईं; यदि हाँ तो केवल re-deploy काफ़ी।)
- **Tests:** webhook replay; sandbox checkout।
- **Acceptance evidence:** env-name सूची का diff (केवल नाम); Gemini adapter capability = AVAILABLE और 1 असली synthetic-prompt कॉल; Zoho sandbox checkout।
- **Rollback:** पिछले revision `nasven-core-api-00002-fcs` पर traffic (कमांड `infrastructure/gcp/README.md` में)।
- **लागत सीमा / kill switch:** Gemini कॉल-खर्च Google credits से; kill = पिछला revision।
- **संस्थापक approval:** `production` environment पर deploy approval।
- **PR शीर्षक सुझाव:** `chore(infra): attach Gemini and Zoho Payments secrets to Core API`।

### P3: Private heavy-worker (Cloud Run) और dispatch

- **दायरा:** नई Cloud Run सेवा `nasven-heavy-worker` (private, min 0, concurrency 1 से 2, 2 vCPU/4 GiB का ट्रायल, `plan/stateless-compute.md` के अनुसार); Artifact Registry image; Core में `PYTHON_WORKER_URL` + ID-token auth; Cloud Tasks queue (`cloudtasks.googleapis.com` चालू करने हेतु approval); worker request के भीतर synchronous चलाए; `jobId` से idempotent; callback replay सुरक्षित (`worker-callback-replay.yml`); R2 private output। **Benchmark:** 20 synthetic हिंदी Deep Reports, p50/p95 समय, peak RAM, PDF आकार, लागत; इसी से AppSail-उम्मीदवार प्रश्न का निर्णय।
- **फ़ाइलें:** `backend/services/heavy-worker/` (`app/main.py`, Dockerfile), Core का `jobs.dispatcher.ts` और config, `infrastructure/gcp/` के संबंधित runtime/vars। (Workflow जोड़ने से पहले `backend/scripts/ci/workflow_policy.py` जाँचें।)
- **Tests:** duplicate dispatch से एक ही PDF; callback replay; worker बीच में मरे तो retry या FAILED, दोहरा debit नहीं।
- **Acceptance evidence:** खंड 8 (P3)।
- **Rollback:** `PYTHON_WORKER_URL` खाली (jobs सुरक्षित FAILED, retry संदेश के साथ, कोई debit नहीं) या Cloud Tasks queue pause।
- **लागत सीमा / kill switch:** max instances 3; Tasks की अधिकतम concurrent dispatch; मासिक budget alert (project `nasven` के लिए बजट UNVERIFIED, P3 से पहले बनाना होगा); kill = ऊपर के दो।
- **संस्थापक approval:** Cloud Tasks API चालू करना (या महँगा CPU-always worker चुनना); `production` deploy।
- **PR शीर्षक सुझाव:** `feat(worker): private Cloud Run heavy-worker with Cloud Tasks dispatch`।

### P4: Scheduler

- **दायरा:** asia-south1 में 1 Cloud Scheduler job, OIDC से `POST /internal/cron/outbox-tick`, अंतराल 1 मिनट (प्रस्ताव; लागत गणना में मुफ़्त), duplicate-tick/lease परीक्षण, overdue alert।
- **फ़ाइलें:** `backend/services/core-api/src/.../system.routes.ts:21` (endpoint मौजूद), infra config/runbook; in-process timer बंद।
- **Tests:** duplicate tick से दोहरी प्रोसेसिंग नहीं; overdue alert परीक्षण।
- **Acceptance evidence:** 24 घंटे के logs में tick गिनती।
- **Rollback:** job pause।
- **लागत सीमा / kill switch:** 3 free jobs के भीतर ($0); kill = job pause।
- **संस्थापक approval:** `production` में job/IAM बदलाव।
- **PR शीर्षक सुझाव:** `chore(infra): add Cloud Scheduler outbox tick job`।

### P5: QuickML spike और eval (production wiring नहीं)

- **दायरा:** eval-सेट और harness `infrastructure/pilots/quickml-eval/` (प्रस्तावित), `quickml-india.mjs` का विस्तार; केवल synthetic डेटा; रिपोर्ट `plan/` या `docs/` में; पद्धति A बनाम B तय करना; console से UNVERIFIED मूल्य/retention/मॉडल/fine-tune बिंदु भरना।
- **पूर्व-शर्तें:** Catalyst login (खंड 2), संस्थापक द्वारा console में QuickML LLM endpoint बनाना, खर्च-सीमा approval, Catalyst budget alert।
- **फ़ाइलें:** `infrastructure/pilots/quickml-eval/` (नई), `infrastructure/pilots/lesson/quickml-india.mjs`।
- **Tests:** harness के unit tests (parser fail-closed); eval स्वयं।
- **Acceptance evidence:** हस्ताक्षरित eval रिपोर्ट, console से मापी प्रति 1,000 कॉल लागत, p95 latency।
- **Rollback:** pilot फ़ाइलें हटाना; production में कुछ नहीं बदला।
- **लागत सीमा / kill switch:** संस्थापक की Catalyst मासिक सीमा (राशि UNVERIFIED, संस्थापक देगा); budget alert cut-off।
- **संस्थापक approval:** endpoint बनाना, खर्च-सीमा, पास-सीमाएँ (प्रस्तावित 85/90 प्रतिशत), Jyotish समीक्षक का नाम।
- **PR शीर्षक सुझाव:** `feat(ai): add QuickML evaluation harness and pilot report`।

### P6: `catalyst.adapter.ts` को असली बनाना (flag डिफ़ॉल्ट OFF)

- **दायरा:** खंड 3 का न्यूनतम दायरा।
- **फ़ाइलें:** `backend/services/core-api/src/modules/ai/adapters/catalyst.adapter.ts`, `ai.orchestrator.ts`, env/config और runtime JSON (नए variable नाम), `backend/docs/ai-providers.md`, `backend/tests/test-ai-providers.ts`।
- **Tests:** mocked transport (timeout, 401, 429, malformed JSON, oversize); orchestrator fallback; flag-off परीक्षण; cap-exceeded परीक्षण।
- **Acceptance evidence:** खंड 8 (P6)।
- **Rollback:** `AI_QUICKML_ENABLED=false` या PR revert।
- **लागत सीमा / kill switch:** Neon गणक से मासिक hard cap; Catalyst budget alert; flag।
- **संस्थापक approval:** flag ON करना (अलग निर्णय)। API compatibility: `/api/v1/ai` का response आकार वही तो `internal`; capability response में फ़ील्ड बढ़ें तो `compatible` (`rules/27-api-versioning-and-contracts.md` जाँचें)।
- **PR शीर्षक सुझाव:** `feat(ai): real QuickML adapter behind AI_QUICKML_ENABLED flag`।

### P7: AppSail QuickML gateway (वैकल्पिक, केवल यदि P5 पद्धति B चुने)

- **दायरा:** AppSail सेवा (Node): `catalyst.json`, `app-config.json`, `X_ZOHO_CATALYST_LISTEN_PORT` पर listen, bearer auth, payload सीमा 16 KB, timeout 25 s से कम, prompts का logging नहीं। Deploy workflow CLI `--token` (पंजीकृत secret) से; पहले `development`, फिर `production`; `workflow-policy` जाँच।
- **फ़ाइलें:** `infrastructure/catalyst/quickml-gateway/` (नई), नया workflow (policy जाँच के साथ)।
- **Tests:** token के बिना 401; सीमा से बड़ा 413; 30 s बजट का सम्मान; cold-start p95 का मापन।
- **Acceptance evidence:** खंड 8 (P7)।
- **Rollback:** सेवा बंद या Core में flag off।
- **लागत सीमा / kill switch:** Catalyst budget alert; सेवा disable।
- **संस्थापक approval:** Catalyst project में सेवा बनाना और CI token (समर्पित Zoho user)।
- **PR शीर्षक सुझाव:** `feat(catalyst): add AppSail QuickML gateway service`।

### P8: Core का सीमित cutover (संस्थापक approval; जब तक माँगा न जाए, इस योजना के एजेंट नहीं बनाएँगे)

- **दायरा:** सीमित path के लिए Cloudflare proxy/Worker route; बाक़ी के लिए `api.nasven.com` अपरिवर्तित; monitoring।
- **फ़ाइलें:** Cloudflare route config और संबंधित runbook (`infrastructure/gcp/README.md` चरण 8)।
- **Tests:** smoke, दोनों रास्तों पर error-rate तुलना।
- **Acceptance evidence:** खंड 8 (P8)।
- **Rollback:** VPS पर वापसी (`VPS_DEPLOY_ENABLED=true`), route हटाना।
- **लागत सीमा / kill switch:** route हटाना।
- **संस्थापक approval:** हाँ, cutover का हर चरण।
- **PR शीर्षक सुझाव:** `chore(infra): limited Core API cutover via Cloudflare route`।

### P9: बाद में

- Cowork Cloud Run पर; Zoho Connections का मूल्यांकन (पहली बिक्री के बाद); Vishtuti/LiveKit/telephony/scraper हैंडऑफ़ के अनुसार।
- **दायरा/फ़ाइलें/tests/evidence/rollback/लागत:** हर उप-कार्य के लिए अलग योजना और अलग approval, बिना उसके शुरू नहीं। लागत सीमा और kill switch उस समय की योजना में परिभाषित होंगे।
- **संस्थापक approval:** हर उप-कार्य पर।
- **PR शीर्षक सुझाव:** `chore(infra): <उप-कार्य>` या `docs(plan): <उप-कार्य>`।

## 5. Google Cloud के खुले बिंदु

**सत्यापित स्थिति** (read-only `gcloud`, project `nasven`, 2027-01-01):

- Cloud Run में एक ही सेवा `nasven-core-api`, asia-south1, revision `nasven-core-api-00002-fcs` (2027-01-01T16:20:45Z), 1 vCPU / 1Gi, concurrency 20, timeout 300 s, max 4, ingress all। कोई Cloud Run job नहीं। Artifact Registry repo `nasven` है।
- Cloud Scheduler: **0 jobs**। Cloud Tasks API: **चालू नहीं**। चालू APIs: Run, Scheduler, Secret Manager, Artifact Registry, Logging, Monitoring, aiplatform, billingbudgets।
- **सेवा से जुड़े secrets (केवल नाम):** DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, MIGRATION_ADMIN_SECRET, PORTAL_ENCRYPTION_KEY, ADMIN_ALLOWED_IPS, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, OIDC_PRIVATE_KEY, INTERNAL_WORKER_SECRET, ADMIN_EMERGENCY_KEY, TURNSTILE_SECRET_KEY, SMTP_USER, SMTP_PASS, RAZORPAY_* (3), ASTROLOGY_RAZORPAY_* (3), ZOHO_PAYMENTS_WEBHOOK_SECRET, COWORK_GITHUB_CLIENT_ID/SECRET, COWORK_LANGGRAPH_SECRET, ZOHO_BOOKS_CLIENT_ID/SECRET, FIREBASE_SERVICE_ACCOUNT_JSON, CLOUDFLARE_API_TOKEN।
- **जुड़े नहीं, जबकि Secret Manager में हर एक का 1 ENABLED version है** (`versions list` से, कोई मान नहीं पढ़ा): `nasven-system-production-gemini-api-key`, `-catalyst-ai-token`, `-zoho-payments-api-key`, `-zoho-payments-account-id`, `-zoho-payments-client-id`, `-zoho-payments-refresh-token`, `-zoho-payments-signing-key`। साधारण env में नहीं: `PYTHON_WORKER_URL`, `ZOHO_PAYMENTS_ENV`, `CATALYST_PROJECT_ID`, `COWORK_LANGGRAPH_URL`, CRAWL4AI।
- **Zoho Payments का परिणाम:** `backend/services/core-api/src/modules/payments/zoho.client.ts:30-34` के `zohoConfigured()` को `ZOHO_PAYMENTS_ACCOUNT_ID`, `API_KEY`, `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN` पाँचों चाहिए; केवल webhook secret attach है, इसलिए Cloud Run पर Zoho checkout आज **नहीं बनेगा**। `ZOHO_PAYMENTS_ENV` भी सेट नहीं (डिफ़ॉल्ट production)।
- **Gemini का परिणाम:** `gemini.adapter.ts:23` में उपलब्धता = `GEMINI_API_KEY` ग़ैर-ख़ाली। Attach नहीं, इसलिए Cloud Run पर Gemini **NOT_CONFIGURED**। Cloudflare Workers AI chain में पहला है और उसका `CLOUDFLARE_API_TOKEN` secret attach है (सत्यापित)। `CLOUDFLARE_ACCOUNT_ID` `core-api-runtime.json` में plain variable है, पर Cloud Run पर सेट है या नहीं यह सत्यापित नहीं है। इसलिए "आज वही एकमात्र cloud adapter है जो चल सकता है" संभावित है, पक्का नहीं (UNVERIFIED: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_AI_MODEL` और असली कॉल; जाँच: `gcloud run services describe` में env नाम)।
- **Catalyst adapter (सत्यापित):** `catalyst.adapter.ts` की `generateText` (पंक्ति 32 से शुरू) canned string बनाती है, कहीं Catalyst नहीं बुलाया जाता। `isAvailable()` तब true है जब `CATALYST_PROJECT_ID` + `CATALYST_AI_TOKEN` सेट हों या `X_ZOHO_CATALYST_LISTEN_PORT` हो। `suggestReply` में confidence 0.92 और latency 25 हार्डकोडेड हैं। chain में चौथा है; नकली "catalyst" उत्तर असली जैसा दिख सकता है (जोखिम, P6 में ठीक)।
- **`PYTHON_WORKER_URL`:** डिफ़ॉल्ट `http://127.0.0.1:8000` (`core/config/env.ts:152`)। `jobs.dispatcher.ts` `/internal/jobs/dispatch` पर `X-Internal-Secret` के साथ POST करता है, 3 प्रयास (0, 500, 1500 ms), 10 s timeout, फिर `system_jobs` को FAILED ("Heavy worker unreachable after retries")। इसलिए Cloud Run पर Deep Report job सुरक्षित रूप से पर हमेशा विफल होता है। Dispatcher केवल स्वीकृति तक प्रतीक्षा करता है। Python worker FastAPI `BackgroundTasks` (process-internal, semaphore 2) उपयोग करता है, जो Cloud Run के request-based billing में response के बाद CPU throttle होने से अविश्वसनीय है। इसीलिए Cloud Tasks + synchronous execution।
- **Scheduler tick:** `POST /internal/cron/outbox-tick` मौजूद (`system.routes.ts:21`)। कोई job नहीं, इसलिए min 0 पर outbox Cloud Run पर tick नहीं करता।
- **Budget:** billingbudgets API चालू है; budget सूची में केवल project `nasven-pururupa` का Firebase spend cap मिला। `nasven` के लिए कोई budget सत्यापित नहीं (UNVERIFIED; `infrastructure/gcp/README.md` चरण 1.2 संस्थापक से बनवाने को कहता है)।

**खुले बिंदु:**

1. Cloud Tasks API चालू करें (approval) बनाम CPU-always-allocated worker (महँगा) बनाम हर रिपोर्ट पर Cloud Run Job (instance billing, न्यूनतम 1 मिनट)।
2. `PYTHON_WORKER_URL` Cloud Run पर unset और vars JSON में नहीं; P3 में worker बनने पर सेट होगा। तब तक Deep Report PDF jobs सुरक्षित FAILED।
3. Cloud Scheduler 0 jobs: P4 में।
4. अनलग्न secrets: P2 में re-deploy।
5. `nasven` के लिए budget alert P3 से पहले; Catalyst budget alert P5 से पहले।
6. `ALLOWED_ORIGINS` और domain cutover तंत्र (Cloudflare proxy बनाम load balancer) `infrastructure/gcp/README.md` चरण 8 के अनुसार अपरिवर्तित।

## 6. Rule/governance टकराव

संस्थापक का नवीनतम निर्णय: managed migration और Catalyst उपयोग। नीचे के दस्तावेज़ उससे टकराते हैं। Constitution §2.4 के अनुसार एजेंट चुपचाप नियम नहीं तोड़ेगा और पुराने नियम को वर्तमान सत्य भी नहीं कहेगा। सभी बदलाव P1 में संस्थापक approval से।

| फ़ाइल और पंक्ति | क्या कहती है | टकराव | प्रस्तावित बदलाव | Approval | #960 / #969 से overlap |
|---|---|---|---|---|---|
| `rules/00-SAMVIDHAN.md` §1.2 | VPS मुख्य runtime; "Google Cloud Run is not used in production" | Core API Cloud Run पर Tested है; Catalyst का उपयोग प्रस्तावित | runtime की स्थिति तथ्य-आधारित (Tested/Planned) लिखना; Cloud Run को अनुमत; Catalyst केवल सीमित दायरे में | संस्थापक | governance PR #960 से सीधा overlap (स्थिति UNVERIFIED) |
| `rules/00-SAMVIDHAN.md` §1.1 | Zero lock-in: "वही कोड VPS पर config बदलकर चले" | AppSail/QuickML lock-in जोखिम | **यह खंड बना रहेगा**; Catalyst कोड साधारण container/Node app, हर Catalyst कॉल adapter के पीछे, fallback के साथ | कोई परिवर्तन नहीं (संरक्षित) | बनाए रखें |
| `rules/00-SAMVIDHAN.md` §2.4 | टकराव पर रुकना और बताना | लागू: इसी कारण P1 पहले | कोई परिवर्तन नहीं | कोई | कोई |
| `rules/03-infrastructure-vps.md:8` | "Cloud Run is not used" | Cloud Run Core Tested | संशोधन / superseded चिह्न | संस्थापक | #960 |
| `rules/05-deployment.md:55` | "Cloud Run is not used" | वही | संशोधन; Cloud Run deploy workflow का उल्लेख | संस्थापक | #960 |
| `rules/18-runtime-portability.md:10` | "Cloud Run is not used" | वही | संशोधन; portability नियम यथावत | संस्थापक | #960 |
| `AI_INSTRUCTIONS.md:53` | "Not used: Google Cloud Run" | वही | हटाकर वर्तमान स्थिति | संस्थापक | #960/#969 |
| `AI_INSTRUCTIONS.md:56` | "Banned regardless of host: Catalyst AppSail, AWS Lambda, Firebase Functions, Vercel" | संस्थापक AppSail उपयोग चाहते हैं | AppSail को प्रतिबंध-सूची से हटाकर **सीमित अनुमति** (केवल QuickML gateway, खंड 1.2); बाक़ी (Lambda आदि) का अलग निर्णय | संस्थापक | #960/#969 |
| `infrastructure/DEPLOYMENT-PORTABILITY.md:13,16,37-39` | Cloud Run को ऐतिहासिक प्रयोग कहता है; Track A runbook ऐतिहासिक | Core API अब Cloud Run पर Tested | दस्तावेज़ अद्यतन; स्थिति ईमानदार | संस्थापक | #960 |
| `infrastructure/cloud-run/README.md` | ऐतिहासिक Track A runbook | `infrastructure/gcp/README.md` अब LIVE कहता है; दो "वर्तमान सत्य" | इसे superseded चिह्नित करना | संस्थापक | #960 |
| `README.md:3,12` | उत्पादन VPS पर, `api.nasven.com` स्थिर IP पर | `infrastructure/gcp/README.md` Core को Cloud Run पर LIVE कहता है (स्थिति 1 जन 2027) जबकि हैंडऑफ़ के अनुसार "Tested, production traffic नहीं" | दोनों में एक ही ईमानदार स्थिति | संस्थापक | #960/#969 |
| `infrastructure/gcp/README.md` | Core API "LIVE" | सत्यापित प्रमाण "Tested" स्तर का है (deploy/smoke), production traffic का नहीं | शब्दावली Tested/Live (service-map §12 के अर्थ) से मिलाना | संस्थापक | #969 |
| `rules/24` बनाम Secret Manager | Rule 24: सभी secrets केवल GitHub repository secrets में | Cloud Run कार्य (`gcp-secrets.yml`, `nasven-system-<env>-*`) Secret Manager को authoritative बनाता है; हैंडऑफ़ service-map भी Secret Manager कहती है | एक authoritative स्टोर तय करना; नए नाम (Catalyst CLI token, QuickML OAuth client) पंजीकृत करना और `protected_env` में जोड़ना | संस्थापक | #960 |
| `plan/stateless-compute.md` | PLANNED; QuickML adapter के ज़रिए, AppSail "वैकल्पिक, छोटे नियंत्रित रूपांतरण, idle बिल अलग से मापें" | विरोध नहीं, पर इस योजना से जुड़ा | इस योजना का संदर्भ जोड़ना | संस्थापक | #969 |

## 7. जोखिम, खुले प्रश्न और UNVERIFIED

### 7.1 जोखिम

- Catalyst CLI token व्यक्ति से बँधा (keyless रास्ता नहीं मिला)।
- Catalyst की 5 instance और 30 s सीमाएँ।
- QuickML की Hindi/Jyotish गुणवत्ता।
- दो docs पेज में मॉडल-सूची अलग (Qwen 2.5 बनाम GLM-4.7-Flash/Qwen3.6)।
- वर्तमान adapter से चुपचाप नकली उत्तर (P6 में ठीक होगा)।
- Fail-open entitlement (P0) और org-व्यापी private PDF पहुँच (P0)।
- QuickML timeout के बाद retry से दोहरा billing (operation-key lookup नहीं)।
- Zoho credentials GCP में (पद्धति A) बनाम एक अतिरिक्त hop (पद्धति B)।
- अलग projects में free-tier गणना।
- Vendor lock-in (adapters बनाए रखें)।
- Credits की समाप्ति: Google लगभग मार्च 2027; Catalyst का छह माह का trial (account-निर्माण की तारीख UNVERIFIED)।
- Cloud Run पर CPU throttling और `BackgroundTasks`।
- Cold start (UNMEASURED)।
- Feature freeze का तनाव: संस्थापक का निर्णय इसी अनुरोध में आया, P1 में दिनांक सहित दर्ज होगा।

### 7.2 संस्थापक से खुले प्रश्न (केवल वे जो योजना बदलते हैं)

1. Cloud Tasks API चालू करने की अनुमति (P3), या महँगा always-CPU worker?
2. Catalyst account किस data center में है (अपेक्षित IN) और Catalyst project का स्वामी कौन-सा Zoho user है; CLI/CI token के लिए समर्पित Zoho user बनाना।
3. Catalyst credits की राशि और समाप्ति, और P5 से पहले Catalyst का मासिक hard cap (INR में)।
4. P1 के नियम-संशोधन (`AI_INSTRUCTIONS.md` में AppSail प्रतिबंध हटाना, Cloud Run को production runtime मानना, secret-store का स्वामी) की स्वीकृति; PR #960 और #969 का क्या हो।
5. QuickML स्वीकृति-सीमाएँ (प्रस्तावित 85/90 प्रतिशत) और Jyotish मानव समीक्षक कौन।
6. क्या कभी असली ग्राहक-डेटा QuickML को जा सकता है (डिफ़ॉल्ट: नहीं, DPA शर्तें पढ़े जाने तक)।
7. हैंडऑफ़ की "AppSail formatter" पंक्ति को Retire मानना और formatter को in-process रखना स्वीकार है?

### 7.3 UNVERIFIED सूची (जब तक मापा/जाँचा न जाए, तथ्य नहीं)

1. Catalyst account का data center।
2. AppSail और QuickML की इकाई-दरें और free-tier राशियाँ।
3. Catalyst CLI token की अवधि (expiry)।
4. क्या एक LLM कॉल = एक "prediction API call" गिनी जाती है।
5. Account में QuickML मॉडल-सूची।
6. Hindi/Jyotish गुणवत्ता।
7. QuickML data retention/DPA।
8. QuickML पर LLM fine-tuning।
9. AppSail में response के बाद के कार्य का व्यवहार और cold-start समय।
10. Job function का timeout।
11. क्या अनलग्न secrets की versions revision 00002 से नई हैं, और क्या उनमें असली मान हैं।
12. Project `nasven` के लिए budget।
13. PRs/issues (#900, #901, #943, #950, #953, #960, #962, #964, #969, #917) की live स्थिति (केवल 2027-01-01 के हैंडऑफ़ से; sandbox में `gh` live PR/issue नहीं पढ़ पाता)।
14. Deep Report का render समय और RAM।
15. Heavy-worker का वर्तमान स्थान और live VPS स्थिति।
16. QuickML server-to-server OAuth का scope/flow (self-client refresh token या अन्य)।
17. `CLOUDFLARE_AI_MODEL` variable और Workers AI की असली कॉल।
18. PR template के `API compatibility` वर्ग में P6 का सही वर्गीकरण (response आकार पर निर्भर)।

## 8. पूर्णता का प्रमाण (/health से आगे), चरण-वार

| चरण | प्रमाण |
|---|---|
| P0 | नामित tests के नाम और उनका पास होना; जाली-दावे (forged superadmin) वाला negative test |
| P1 | `grep` में "Cloud Run is not used" / "AppSail banned" superseded चिह्न के बिना कहीं नहीं; link/संदर्भ जाँच |
| P2 | attach-स्थिति सूची; Zoho sandbox checkout + webhook replay; Gemini adapter capability = AVAILABLE और 1 असली कॉल (synthetic prompt) |
| P3 | paid test user से हिंदी Deep Report से owner-only download तक end-to-end; duplicate dispatch से एक ही PDF; worker बीच में मारने पर retry या FAILED, दोहरा debit नहीं; दूसरे user का download अस्वीकृत; benchmark तालिका |
| P4 | 24 घंटे के logs में tick गिनती; duplicate tick से दोहरी प्रोसेसिंग नहीं; overdue alert परीक्षण |
| P5 | eval रिपोर्ट; console से प्रति 1,000 कॉल लागत; p95 latency |
| P6 | flag off = पहले जैसा व्यवहार (test); flag on = असली कॉल और usage row; cap लगने पर fallback; "catalyst" नाम से कभी canned text नहीं |
| P7 | token के बिना gateway 401; सीमा से बड़ा 413; 30 s बजट का सम्मान; cold-start p95 मापा हुआ |
| P8 | error rate, latency, लागत, rollback drill |
| P9 | हर उप-कार्य की अपनी योजना में परिभाषित |

## अगला एक कदम

**P0 शुरू करें।** नई branch `fix/paid-report-entitlement-access` से, हैंडऑफ़ की प्रॉम्प्ट फ़ाइल `02-paid-report-agent-prompt.md` (10 tests) के अनुसार। यह राजस्व-मार्ग का पहला कदम है और QuickML पर निर्भर नहीं। समानांतर में संस्थापक Catalyst login/token (खंड 2) और खंड 7.2 के उत्तर तैयार करे, ताकि P1 के बाद P5 तुरंत शुरू हो सके।

## स्रोत

- https://docs.catalyst.zoho.com/en/faq/serverless/appsail-resource-limits/
- https://docs.catalyst.zoho.com/en/serverless/help/appsail/introduction/
- https://docs.catalyst.zoho.com/en/getting-started/data-center-availability/
- https://docs.catalyst.zoho.com/en/quickml/help/generative-ai/llm-serving/
- https://docs.catalyst.zoho.com/en/quickml/help/endpoints/llm-serving-endpoint/
- https://docs.catalyst.zoho.com/en/quickml/help/generative-ai/knowledge-base/
- https://docs.catalyst.zoho.com/en/cli/v1/cli-command-reference/
- https://docs.catalyst.zoho.com/en/cli/v1/working-with-tokens/generate-token/
- https://docs.catalyst.zoho.com/en/ai-toolkit/ni-cli/install-cli/
- https://docs.catalyst.zoho.com/en/deployment-and-billing/environments/
- https://catalyst.zoho.com/pricing.html
- https://cloud.google.com/run/pricing (Cloud Run की दरें)
- https://cloud.google.com/scheduler/pricing (Cloud Scheduler: प्रति billing account 3 job मुफ़्त, उसके बाद $0.10 प्रति job प्रति 31 दिन)
- https://cloud.google.com/tasks/pricing (Cloud Tasks: हर महीने पहले 1,000,000 billable operations मुफ़्त, उसके बाद $0.40 प्रति million)
- Repo: `backend/services/core-api/src/modules/ai/adapters/catalyst.adapter.ts`, `backend/services/core-api/src/modules/payments/zoho.client.ts:28-36`, `infrastructure/pilots/lesson/quickml-india.mjs`, `infrastructure/gcp/README.md`, `plan/stateless-compute.md`, हैंडऑफ़ `03-vps-migration-service-map.md` §12

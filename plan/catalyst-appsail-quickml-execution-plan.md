# Catalyst AppSail और QuickML: क्रियान्वयन योजना

- तारीख: 2027-01-01
- स्थिति: **PLANNED** (केवल योजना। इस दस्तावेज़ को कोई deploy, नियम-परिवर्तन या खर्च करने का अधिकार नहीं है।)
- आधार: `main` at `184abce0`, read-only `gcloud` जाँच (project `nasven`), Catalyst के आधिकारिक दस्तावेज़ और repo की फ़ाइलें; Catalyst खाते की read-only जाँच (2027-01-02, NASVEN project; कुछ बनाया या बदला नहीं) और संस्थापक का credits-कथन (खंड 1.5)।
- लेबल: **सत्यापित** = repo/gcloud/आधिकारिक दस्तावेज़ से पढ़ा गया। **गणना** = प्रकाशित दरों पर अंकगणित, मान्यता सहित। **अनुमान** = मान्यता (assumption)। **UNVERIFIED** = अभी पुष्टि नहीं, जब तक मापा न जाए इसे तथ्य न मानें।

## 0. संस्थापक के निर्णय और सीमाएँ

**संस्थापक का अनुरोध:** Zoho Catalyst के AppSail और QuickML का उपयोग किया जाए। AI के लिए QuickML पर अपना मॉडल/कार्य चले। जो कार्य AppSail पर सस्ते और सुरक्षित चल सकता है वह वहाँ जाए, बाक़ी वहीं जहाँ सही बैठे।

**इस योजना का उत्तर (प्रस्ताव, संस्थापक approval के बाद लागू):** संस्थापक के निर्णय के अनुसार Cloud Run पर Core API और भारी कार्य; AppSail पर बाक़ी Python/Node कार्य जिनमें load हो सकता है पर हर request का समय कम है (खंड 0.2)। AppSail का पहला उम्मीदवार सीमित QuickML gateway है (P5 का प्रमाण उसे चुने तो); अन्य उम्मीदवार खंड 1.2 की कसौटी और मापन पर ही जाएँगे। QuickML का उपयोग पहले सीमित और मापे हुए AI कार्यों पर, फिर प्रमाण के आधार पर विस्तार।

**स्थिर नियम:**

1. **Feature freeze का अपवाद:** हैंडऑफ़ के अनुसार नया AI कार्य संस्थापक के स्पष्ट निर्णय पर ही खुलता है। संस्थापक ने यह निर्णय इसी अनुरोध में दिया है। इसे P1 में दिनांक सहित दर्ज किया जाएगा (2027-01-01 का निर्णय)। राजस्व-मार्ग (P0 से P4, P8) QuickML से देरी में नहीं पड़ेगा।
2. **Merge केवल संस्थापक करेगा।** एजेंट push/PR खोल सकता है, merge नहीं।
3. **Approval सूची** (बिना इनके आगे नहीं बढ़ना): Cloud Tasks API चालू करना (P3); `production` environment पर deploy (P2, P3, P4, P6, P7, P8); P6 का feature flag ON करना; P5 में QuickML के लिए Self Client बनाना (scope `QuickML.fullaccess.READ`, `QuickML.deployment.READ`); P7 में Catalyst Production environment और service बनाना और CI token जारी करना; नियम-संशोधन (P1); Catalyst खर्च-सीमा और QuickML endpoint बनाना (P5); असली ग्राहक-डेटा QuickML को भेजना (डिफ़ॉल्ट: नहीं)।
4. **कोई secret नहीं:** इस दस्तावेज़ में, chat में या logs में कोई token/key/मान नहीं। केवल नाम लिखे जाते हैं।
5. **Constitution §2.4 (रुको और बताओ):** जो नियम इस निर्णय से टकराते हैं (खंड 6) उन्हें PR से, संस्थापक approval के साथ, बदले बिना AppSail का कोई production उपयोग नहीं होगा।
6. **Portability (Constitution §1.1) बनी रहेगी:** Catalyst पर जाने वाला कोड साधारण container/Node app रहेगा जो Cloud Run/VPS पर भी चले। हर Catalyst-विशिष्ट कॉल adapter के पीछे होगी और Gemini/deterministic fallback रहेगा।
7. **एक कार्य, एक platform:** वही कार्य Cloudflare, Google, AWS और Catalyst में दोहराया नहीं जाएगा।

## 0.1 स्थिति-अद्यतन (इस अद्यतन के समय; स्रोत: संस्थापक का संदेश और कार्य-निर्देश)

| चरण | स्थिति | टिप्पणी |
|---|---|---|
| P0 (paid report सुरक्षा) | PR #976, खुला, `main` में नहीं | Security review चल रही है, **नतीजा अभी नहीं आया (review लंबित)**। Cloud पर कुछ लागू नहीं |
| P1 (rules/docs अद्यतन) | सूची में, शुरू नहीं | अब इसमें खंड 6.1 का सुरक्षा-द्वार प्रस्ताव भी जुड़ा है; संस्थापक approval से |
| P2 (Secret Manager के बिना जुड़े secrets का attach) | सूची में, शुरू नहीं | `production` deploy approval चाहिए |
| P3 (heavy-worker + Cloud Tasks dispatch) | PR #977, खुला, `main` में नहीं | Security review चल रही है, **नतीजा अभी नहीं आया (review लंबित)**। Cloud पर कुछ लागू नहीं |
| P4 (Cloud Scheduler tick और reconcile) | **अगला चरण**, P3 के ऊपर stacked | P3 (#977) merge होने तक stacked रहेगा |

- जब तक #976 और #977 की security review पूरी होकर merge नहीं हो जाती, Cloud पर कोई बदलाव नहीं होगा: Cloud Tasks API चालू करना, bootstrap apply, Scheduler job बनाना और `production` deploy सब इसके बाद (संस्थापक approval के साथ)।
- दोनों PR की review के किसी नतीजे का अनुमान इस दस्तावेज़ में नहीं लिखा गया है।

## 0.2 Platform-routing नियम (संस्थापक का निर्णय; स्रोत: संस्थापक का कथन)

संस्थापक के शब्दों का सार: Cloud Run Core API के लिए और भारी workload के लिए है। बाक़ी जिन कार्यों में Python या Node.js चाहिए और load हो सकता है पर हर request का समय कम है, उन्हें AppSail पर रखा जा सकता है। बाक़ी विचार योजना बनाने वाले पर छोड़ा गया, और आगे का काम जारी रखने की अनुमति दी गई।

| Platform | क्या चलेगा | पहचान |
|---|---|---|
| **Cloud Run** | Core API; भारी कार्य (PDF/OCR/import, लंबे कार्य, Cowork जैसी लंबी या streaming सेवा, migration/backup Job) | लंबा समय, अधिक memory, streaming, state/checkpoint, 30 s से अधिक |
| **Catalyst AppSail** | बाक़ी Python/Node कार्य जिनमें load हो सकता है पर **हर request का समय कम** है: सीमित QuickML gateway, और छोटे-तेज़ integration/formatter जैसे कार्य जो खंड 1.2 की कसौटी पर खरे उतरें | AppSail सीमाएँ (खंड 1.1): 30 s प्रति request, 2048 MB memory, 100 concurrent प्रति instance, अधिकतम 5 instances |

- इससे पहले की "AppSail केवल एक gateway" वाली सख्त भाषा ढीली की गई है: AppSail अब कसौटी पर खरे **कई** कार्यों के लिए खुला है, पर हर कार्य को खंड 1.2 की कसौटी, मापे हुए परीक्षण और अपने security gate (खंड 6.1) से गुज़रना होगा। "सबकुछ AppSail पर" या "कसौटी के बिना AppSail पर" नहीं।
- **जो कायम है:** हैंडऑफ़ service-map का "एक कार्य एक ही platform" (हैंडऑफ़ `03-vps-migration-service-map.md`, "एक कार्य Google, Catalyst और AWS तीनों पर नहीं चलेगा") और "Core API: Cloud Run" (वही फ़ाइल, Core API की पंक्ति)। कोई कार्य AppSail पर जाए तो वह Core से **हटेगा**, दोहराया नहीं जाएगा।
- **Approval:** AppSail के लिए Catalyst **Production environment बनाना** संस्थापक approval का कदम बना रहता है (खाते में अभी केवल Development है, खंड 1.1)। Credits: ₹1 लाख तक, 8 माह, तारीखें और लागू सेवाएँ अनसत्यापित (खंड 1.5)। "Credits की चिंता नहीं" से कसौटी या सुरक्षा ढीली नहीं होती।
- **Portability (खंड 0, नियम 6) बनी रहती है:** AppSail कोड साधारण Node/Python app रहे जो Cloud Run/VPS पर भी चल सके।

## 1. निर्णय-तालिका

"Cloud Run न्यूनतम 0 instance" पर idle खर्च शून्य है (गणना, खंड 1.4)। इसलिए AppSail का Core या worker के लिए कोई **सिद्ध** लागत-लाभ आज नहीं है। Catalyst की दरें अब पढ़ी गई हैं (खंड 1.1): AppSail का बिल instance के चलने के समय पर है, request गिनती पर नहीं, और 24x7 एक instance लगभग $7 से $28 प्रति माह पड़ता है (गणना, खंड 1.4)। इसलिए पुरानी "AppSail सस्ता" धारणा सही की गई: AppSail केवल छिटपुट और छोटे कार्य के लिए सस्ता है, सतत traffic के लिए नहीं। AppSail के संभावित लाभ दो: Catalyst credits (संस्थापक का कथन: ₹1 लाख तक, केवल 8 महीने; राशि और तारीखें अनसत्यापित, खंड 1.5) और 900 GB-मिनट का मासिक free tier, तथा QuickML/Zoho के साथ एक ही नेटवर्क में होना।

| घटक | निर्णय (Cloud Run / AppSail / QuickML / अन्य) | कारण | लागत अनुमान और स्थिति | जोखिम | rollback |
|---|---|---|---|---|---|
| Core API | **Cloud Run (यथावत)** | परीक्षित (WIF, Secret Manager, digest deploy, smoke, auto rollback); timeout 300 s बनाम AppSail 30 s; SSE और लंबी कॉल; Neon pool बजट; दूसरी प्रति = दोहराव | गणना: min 0 पर idle $0; min 1 (1 vCPU, 1 GiB) पर लगभग $12.96 प्रति माह idle, free tier और active समय से पहले। AppSail: 24x7 एक instance 512 MB पर लगभग $28 प्रति माह (गणना, खंड 1.4) | AppSail पर 30 s सीमा और 5 instance सीमा से टूटना (इसीलिए नहीं जा रहा) | लागू नहीं (कोई बदलाव नहीं) |
| Heavy-worker / Deep Report PDF | **Cloud Run private service** (संस्थापक का निर्णय: भारी कार्य Cloud Run पर, खंड 0.2)। AppSail पर नहीं | WeasyPrint + fonts + R2 + callback; render समय और RAM अभी UNMEASURED। P3 का benchmark लागत और सीमाएँ मापने के लिए है; AppSail पर ले जाने के लिए नहीं। दोनों पर कभी नहीं | गणना: एक PDF लगभग $0.0012 (खंड 1.4), 20 s मान्यता पर। Hindi fonts, RAM/समय (P3 benchmark); (संदर्भ: AppSail की 2048 MB और 30 s सीमाएँ इस कार्य के लिए वैसे भी तंग होतीं) | `PYTHON_WORKER_URL` खाली करना (job सुरक्षित FAILED) या Cloud Tasks queue pause |
| Async dispatch | **Cloud Tasks** (API चालू करने के लिए संस्थापक approval) | Cloud Run के request-based billing में response के बाद CPU throttle होती है, इसलिए FastAPI `BackgroundTasks` अविश्वसनीय; Tasks + synchronous execution ही repo-डिज़ाइन में चलता है | गणना: पहले 1,000,000 operations प्रति माह free; उसके बाद $0.40 प्रति 1M operations। कुछ हज़ार tasks = $0 | approval न मिले तो महँगा विकल्प | queue pause; विकल्प: CPU-always worker (instance billing, महँगा) |
| Scheduler tick | **Cloud Scheduler, 1 job**, OIDC से `/internal/cron/outbox-tick` | in-process `setInterval` min 0 पर container जगा नहीं सकता। Catalyst Cron इंटरनेट से Core को बुलाता, यानी दूसरा platform उसी कार्य के लिए | गणना: प्रति billing account 3 job free, इसलिए $0 | duplicate tick (lease परीक्षण से) | job pause |
| Schema migration, backup | **Cloud Run Job** | run-to-completion; AppSail 30 s नहीं झेलता | गणना: Jobs instance-based दर (vCPU 0.000018, memory 0.000002 प्रति सेकंड), न्यूनतम 1 मिनट बिल | लंबा job, DB lock | पिछला schema/backup से restore (runbook अभी मौजूद नहीं: `infrastructure/gcp/README.md:169` में migration Cloud Run Job "अभी बाकी" है; runbook P3/P4 से पहले बनाना होगा) |
| Cowork LangGraph | **Cloud Run private service** | लंबा, streaming, stateful; AppSail 30 s काट देगा | अनुमान: अभी अमापा | state/checkpoint की निरंतरता | Oracle host (rollback window तक) |
| Vishtuti | **Parked** (Oracle पर, निर्णय तक) | अपनी model फ़ाइलें हैं; QuickML पर serve नहीं होतीं | अभी कोई नया खर्च नहीं | model फ़ाइलों का स्थान | यथावत |
| Gemini/Vertex | **मुख्य inference + fallback + dataset/fine-tune (#950)** | Vertex पर fine-tune प्रलेखित है; QuickML के docs में LLM fine-tune का कोई तरीका नहीं (खंड 1.1)। क्रेडिट लगभग मार्च 2027 तक। चालू करने के लिए `GEMINI_API_KEY` attach (P2) | Google credits; प्रति-कॉल दर इस योजना में नहीं मापी गई | credits समाप्ति | provider chain में अगला adapter |
| QuickML LLM/RAG | **QuickML (मापन के बाद, सीमित कार्य)**: क्रम = support reply सुझाव, lead scoring सारांश, रिपोर्ट-पाठ मसौदा (गैर-महत्वपूर्ण), फिर NASVEN के अपने सार्वजनिक/गैर-व्यक्तिगत दस्तावेज़ और कंपनी-स्वामित्व के Jyotish संदर्भ ग्रंथों पर RAG। असली उपयोगकर्ता का जन्म-डेटा नहीं (DPA/retention सत्यापन तक) | संस्थापक अपना AI QuickML पर चाहते हैं; IN DC में LLM Serving, RAG, KB उपलब्ध (पेज का IN कॉलम)। मूल्य token-आधारित है, प्रति-कॉल नहीं | LLM input $0.20 और output $0.40 प्रति 10 लाख tokens; मुफ़्त 10 लाख input और 5 लाख output tokens प्रति माह; सीमा पार करने पर कम से कम $5 प्रति माह प्रति project (खंड 1.1; गणना खंड 1.4) | Hindi/Jyotish गुणवत्ता UNVERIFIED; retention अवधि अप्रकाशित | flag `AI_QUICKML_ENABLED=false`, Gemini fallback |
| QuickML पहुँच-पद्धति | **P5 में तय होगी:** (A) Core सीधे QuickML REST को OAuth से बुलाए (मौजूदा `quickml-india.mjs`), या (B) Catalyst के भीतर छोटा AppSail "QuickML gateway" (`POST /v1/infer`, bearer token), जिसमें SDK चाहिए तो Node/Python **managed runtime** अनिवार्य (custom container में SDK नहीं) और Production environment चाहिए। चुनाव प्रमाण से, बराबर हो तो A | AppSail यहीं स्वाभाविक बैठता है: छोटा, stateless, Zoho-native, 30 s से कम। B में Zoho refresh token GCP से बाहर रहता है | A: कोई अतिरिक्त सेवा नहीं। B: AppSail खर्च छिटपुट उपयोग पर free tier के भीतर, सतत पर लगभग $7 से $28 प्रति माह प्रति instance (गणना, खंड 1.4) | B में Production environment अभी नहीं बना (खंड 1.1); B में 30 s सीमा (इसलिए `max_tokens` सीमित, p95 लगभग 20 s से कम चाहिए), एक hop अधिक | flag बंद; gateway बंद |
| Formatter (`formatter.mjs`) | **अभी Core/Cowork के भीतर in-process (यह कसौटी की विफलता नहीं, लाभ-शून्यता है)** | शुद्ध string transform जो पहले से Core/Cowork के भीतर चल रहा है; remote service बनाने से network hop, auth और खर्च बढ़ता है, और कोई सिद्ध लाभ नहीं। संस्थापक के नए निर्णय के बाद यह पंक्ति "Retire" की जगह "AppSail उम्मीदवार, पर अभी लाभ सिद्ध नहीं" मानी जाए; कोई औचित्य (जैसे अलग स्केल या Zoho-निकटता) मापकर दिखे तभी खंड 1.2 से गुज़रे | $0 | कोई नहीं | लागू नहीं |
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
- दो मोड: managed runtime (Java, Node.js, Python) या custom runtime = OCI image (केवल Linux AMD64; Docker Hub, AWS ECR या Google Artifact Registry से, registry integration के बाद, या CLI से local image)। Catalyst SDK (`catalyst.initialize(req)`) **केवल managed runtime में** उपलब्ध है, custom runtime (container) में नहीं (सत्यापित, findings खंड 3 और 7)। Custom domain mapping संभव। CLI: `appsail:add`, `deploy`, `serve`। Listen port: `X_ZOHO_CATALYST_LISTEN_PORT`।
- सभी 8 data center में उपलब्ध ([data center availability](https://docs.catalyst.zoho.com/en/getting-started/data-center-availability/), 2026-09-29 के अनुसार)।

**AppSail: मूल्य-व्यवहार और खाते की स्थिति (सत्यापित, 2027-01-02):**

- **मूल्य:** $0.0013 प्रति GB-मिनट; 900 GB-मिनट प्रति माह मुफ़्त। बिल instance के चलने के समय पर है (request गिनती पर नहीं); हर spawn कम से कम 5 मिनट। 24x7 एक instance (गणना, मापी हुई नहीं): 128 MB ≈ $7, 256 MB ≈ $14, 512 MB ≈ $28 प्रति माह (खंड 1.4)। सतत traffic पर instance चलता रहेगा, यह व्यवहार मापना होगा।
- **Cold start और CPU:** cold start है, पर कोई समय प्रकाशित नहीं। Response के बाद CPU मिलती है या नहीं, और CPU/vCPU कितनी, docs में नहीं (UNVERIFIED)।
- **SDK की शर्त:** custom container (OCI image) में Catalyst SDK उपलब्ध नहीं। Gateway को SDK चाहिए तो Node या Python managed runtime लेना होगा। Container में QuickML को सीधे REST (OAuth) से बुलाना पड़ेगा, जो पद्धति A (Core से सीधे) से अलग लाभ नहीं देता।
- **Production environment:** खाते में केवल Development (Active) है। AppSail और Functions दोनों 0 हैं। AppSail का उपयोग तभी जब Production environment बने, और उसे बनाना संस्थापक approval का कदम है (खंड 0, P7)। Development का उपयोग भी बिल होता है।

**QuickML (IN कॉलम, उसी पेज पर):** QuickML, LLM Serving, RAG, Knowledge Base उपलब्ध। Job Scheduling, Job Pool, Cron, Signals, Connections, Stratus, Data Store, SmartBrowz सभी DC में उपलब्ध। पेज का कॉलम-क्रम US, EU, IN, AU, CA, JP, SA, UAE है, IN कॉलम ध्यान से पढ़ें। (सत्यापित: खाते का DC IN है; org URL `console.catalyst.zoho.in` और `--dc in` से सभी GET सफल।)

**LLM Serving:** दो दस्तावेज़-पेज मॉडल-सूची पर असहमत हैं, इसलिए सूची UNVERIFIED है जब तक संस्थापक के console में जाँची न जाए।

- [llm-serving](https://docs.catalyst.zoho.com/en/quickml/help/generative-ai/llm-serving/) (अद्यतन 2026-12-21): Qwen 2.5 14B Instruct, Qwen 2.5 7B Coder, Qwen 2.5 7B Vision Language; max tokens 1 से 4096; temperature/top-k/top-p; "आपके डेटा पर training नहीं"; OAuth access token; endpoint URL Model Details > API Details में।
- [llm-serving-endpoint](https://docs.catalyst.zoho.com/en/quickml/help/endpoints/llm-serving-endpoint/): GLM-4.7-Flash (30B-A3B MoE reasoning; conversation mode और tool calling केवल इसी पर) और Qwen3.6-35B-A3B (vision-language)। Repo का pilot `infrastructure/pilots/lesson/quickml-india.mjs` GLM-4.7-Flash को single-shot बुलाता है।
- Hindi, Sanskrit और Jyotish गुणवत्ता UNVERIFIED, P5 के eval से मापी जाएगी। LLM Serving, Endpoints और Models पेजों में LLM fine-tuning का कोई तरीका नहीं है ("fine-tune" केवल पैरामीटर ट्यून के अर्थ में); custom ML pipelines अलग सुविधा है। खाते में अनुपस्थिति सिद्ध नहीं, पर योजना QuickML पर LLM fine-tune नहीं मानती: #950 का fine-tune Google/Vertex पर रहेगा।
- **खाते की असली मॉडल-सूची अनसत्यापित:** CLI token में QuickML scope नहीं (`INVALID_OAUTHSCOPE`)। पढ़ने के लिए संस्थापक को API console में Self Client बनाकर scope `QuickML.fullaccess.READ` और `QuickML.deployment.READ` वाला refresh token देना होगा, या console (QuickML, Generative AI, LLM Serving, Models) से सीधे सूची देनी होगी।
- **Endpoint अपरिवर्तनीय:** endpoint बनने के बाद model और पैरामीटर नहीं बदलते; बदलने के लिए नया endpoint (सीमा 10 प्रति project, इसलिए eval के लिए एक से अधिक endpoint की योजना बने)। `max_tokens` की API सीमा 4096।
- **Rate/token सीमा (RPM/TPM) प्रकाशित नहीं;** 429 `TOO_MANY_REQUESTS` का उल्लेख है। Reasoning tokens (GLM-4.7-Flash) output में गिने जाते हैं या नहीं, अज्ञात (UNVERIFIED); response के `usage.completion_tokens` से मापा जाएगा।

**RAG और Knowledge Base** ([knowledge-base](https://docs.catalyst.zoho.com/en/quickml/help/generative-ai/knowledge-base/), अद्यतन 2026-12-21): upload local (pdf, docx, txt; प्रति session 10 फ़ाइलें, प्रत्येक 100 MB तक), Zoho WorkDrive link (sync सहित), Zoho Learn। RAG API: POST, OAuth, scope `QuickML.deployment.READ`, query + document IDs। Retention/deletion: केवल "Delete: permanently remove" लिखा है; retention अवधि प्रकाशित नहीं। DPA के लिए org administrator `legal@zohocorp.com` को ईमेल करे (अपना DC IN बताकर)। Region: US, EU, IN, CA। "model training में उपयोग नहीं" के अतिरिक्त privacy शर्तें UNVERIFIED, असली उपयोगकर्ता-डेटा भेजने से पहले Zoho DPA से जाँचनी होंगी।

**मूल्य** (सत्यापित, USD, 2027-01-02 को पढ़ा: [pricing](https://catalyst.zoho.com/pricing.html), [free tier](https://catalyst.zoho.com/free-tier/), [pay-as-you-go](https://docs.catalyst.zoho.com/en/deployment-and-billing/billing/pay-as-you-go-model/)):

| मद | इकाई-दर | मासिक free tier |
|---|---|---|
| AppSail | $0.0013 प्रति GB-मिनट | 900 GB-मिनट |
| Functions | $0.000016 प्रति GB-सेकंड | 25,000 GB-सेकंड |
| QuickML LLM input | $0.20 प्रति 10 लाख tokens | 10 लाख tokens |
| QuickML LLM output | $0.40 प्रति 10 लाख tokens | 5 लाख tokens |
| QuickML VLM input / output | $0.80 / $1.20 प्रति 10 लाख tokens | 2.5 लाख / 1.75 लाख tokens |
| QuickML single prediction (custom ML) | $0.0005 प्रति call | 500 calls |

- Free tier खाते भर के लिए साझा है (सभी projects) और हर माह नवीकृत होता है। Pay-as-you-go में कोई एक मद free tier पार करे तो उस project पर **कम से कम $5 प्रति माह** का बिल लगता है। Development environment का उपयोग भी बिल होता है।
- एक LLM कॉल "prediction API call" नहीं है: LLM का बिल tokens पर है, और "single prediction" अलग पंक्ति है (custom ML)। Subscription plans में "API calls for prediction" कोटा (tier-अनुसार 1,400 से 14,000 प्रति माह) custom ML के लिए है।
- अनसत्यापित: INR रूपांतरण का अनुपात, RAG/Knowledge Base की अलग दर (pricing पेज पर नहीं), subscription plans की राशियाँ (पेज में JS से आती हैं, पढ़ी नहीं गईं)।
- Docs का अलग प्रावधान: card जोड़ने पर $250 के credits, 6 माह वैध ([docs](https://docs.catalyst.zoho.com/en/deployment-and-billing/billing/avail-250-credit/))। संस्थापक का ₹1 लाख और 8 माह वाला कथन इससे अलग है; दोनों का संबंध अनसत्यापित (खंड 1.5)।

### 1.2 AppSail पर क्या जाएगा: कसौटी और कार्य-वार निर्णय (service-map §12 के टकराव का उत्तर)

हैंडऑफ़ service-map §12 की AppSail पंक्ति कहती है "केवल <30s deterministic formatter/Zoho integration"। संस्थापक के निर्णय (खंड 0.2) के बाद इस योजना का संशोधित उत्तर: AppSail उन सभी कार्यों के लिए खुला है जो नीचे की **कसौटी** पर खरे उतरें और जिनका मापा हुआ परीक्षण हो चुका हो। कसौटी हर कार्य पर अलग से लगेगी।

**कसौटी (सभी एक साथ; स्रोत: संस्थापक का निर्देश और खंड 1.1 की सत्यापित AppSail सीमाएँ):**

| # | कसौटी | सीमा | प्रमाण कैसे |
|---|---|---|---|
| 1 | Request-समय | लक्ष्य p95 < लगभग 10 s; कठोर सीमा 30 s प्रति request (AppSail सीमा) | Development में load test से p50/p95, cold start सहित |
| 2 | Memory | peak < 2 GB (AppSail की कठोर सीमा 2048 MB; instance आकार मापकर चुनें) | परीक्षण में peak RSS |
| 3 | Stateless | कोई local state/disk पर निर्भरता नहीं; instance कभी भी 5 मिनट idle के बाद scale-down हो सकता है | कोड समीक्षा + restart परीक्षण |
| 4 | Long-running/streaming/UDP नहीं | SSE, WebSocket, लंबा batch, media/UDP, response के बाद का काम नहीं (response के बाद CPU मिलने की पुष्टि नहीं, खंड 1.1) | डिज़ाइन समीक्षा |
| 5 | Idempotent | retry या duplicate call से दोहरा असर नहीं (operation key) | duplicate-call test |
| 6 | **मापा हुआ परीक्षण पहले** | AppSail पर डालने से पहले उसी कार्य का माप; बिना माप के "कसौटी पर खरा" नहीं माना जाएगा | परीक्षण-रिपोर्ट PR में |
| 7 | Security gate | खंड 6.1 के सभी gate, विशेषकर authn/authz, tenant isolation, SSRF, secret/PII | PR समीक्षा |
| 8 | एक कार्य, एक platform | कार्य Core (या अन्य) से हटेगा, दोहराया नहीं जाएगा; Portability adapter बना रहे | diff में पुराने स्थान का हटना |
| 9 | Approval | Production environment बनाना और हर नई AppSail सेवा संस्थापक approval से (खाते में अभी Production नहीं) | PR में approval दर्ज |

**Load का पैमाना (गणना, खंड 1.1 की सीमाओं से):** 100 concurrent प्रति instance और अधिकतम 5 instances से सैद्धांतिक छत लगभग 500 concurrent requests है। अधिक चाहिए तो Catalyst support से बढ़वाना पड़ेगा (केस-दर-केस, खंड 1.1), अन्यथा कार्य Cloud Run पर ही रहे। लागत का पैमाना: सतत traffic पर 24x7 एक instance लगभग $7 से $28 प्रति माह (गणना, खंड 1.4)। यह इस पर निर्भर है कि instance कितनी देर चलता रहता है, जो अनसत्यापित है (खंड 7.3, #24)।

**कार्य-वार निर्णय (इस तालिका में संख्याएँ नहीं गढ़ी गई हैं; "अमापा" का अर्थ कसौटी 6 अभी पूरी नहीं):**

| कार्य | निर्णय | स्थिति |
|---|---|---|
| Core API | Cloud Run | संस्थापक का निर्णय (खंड 0.2) |
| PDF/OCR/import, heavy-worker | Cloud Run | भारी कार्य, संस्थापक का निर्णय |
| Cowork LangGraph (लंबी/streaming) | Cloud Run | कसौटी 4 पर विफल |
| Migration/backup, scraper | Cloud Run Job | कसौटी 1 और 4 पर विफल |
| Scheduler tick | Cloud Scheduler से Core | AppSail का कार्य नहीं |
| LiveKit/telephony/media | हैंडऑफ़ के अनुसार (LiveKit Cloud या स्थगन) | UDP, कसौटी 4 पर विफल |
| **QuickML gateway** (पद्धति B) | **AppSail उम्मीदवार** (P5 का प्रमाण चुने तो) | कसौटी अमापा; managed runtime, Production environment के बाद, payload 16 KB, timeout 25 s से कम, prompts का logging नहीं |
| **छोटे Node/Python integration/formatter endpoints** | **संभावित उम्मीदवार, कोई नाम तय नहीं** | जो आज Core के भीतर हैं और कसौटी 1 से 5 पर खरे दिखें। पहचान और माप अभी नहीं हुआ (अमापा)। पहचान एक अलग audit से होगी, जिसका कोई नतीजा इस योजना में नहीं है |
| Zoho Books/Mail/Projects OAuth | अभी Core में; P9 में Connections के साथ मूल्यांकन | refresh-token स्वामित्व का निर्णय बाक़ी (खंड 1 की तालिका) |

- **जाएगा (शर्तों सहित):** सभी 9 कसौटी पर खरा कार्य। पहला उम्मीदवार QuickML gateway (पद्धति B), Node/Python managed runtime में (SDK के लिए), Production environment बनने के बाद (संस्थापक approval)।
- **नहीं जाएगा:** Core API, भारी कार्य (PDF/OCR/import, worker), Cowork LangGraph, migration/backup, scraper, media/telephony, Scheduler tick, और कोई भी कार्य जो कसौटी पर खरा सिद्ध न हुआ हो।
- **Zoho integrations (Books/Mail/Projects):** अभी Core में; P9 में Connections के साथ मूल्यांकन।
- इस प्रकार §12 की "formatter/Zoho integration" वाली अनुमति अब "कसौटी-आधारित उम्मीदवार सूची (QuickML gateway पहला, छोटे integration/formatter endpoints संभावित) + भविष्य का Zoho integration मूल्यांकन" बनती है। यह परिवर्तन संस्थापक approval के बाद P1 में service-map में दर्ज होगा।

### 1.3 service-map §12 की प्रस्तावित पंक्तियाँ (11 कॉलम, वही शैली)

स्थिति का अर्थ §12 के अनुसार (Planned/Parked)। Cloud Run Worker, Cloud Tasks, Cloud Scheduler की पंक्तियाँ वही हैं जो हैंडऑफ़ में हैं, यहाँ evidence अद्यतन के साथ दोहराई गई हैं।

| Platform | Service | वर्तमान उपयोग | लक्ष्य उपयोग | Owner | Allowed work | Prohibited/duplicate work | Data/secret सीमा | लागत/credit स्रोत | स्थिति | प्रमाण |
|---|---|---|---|---|---|---|---|---|---|---|
| Zoho Catalyst | QuickML LLM/RAG/KB | `catalyst.adapter.ts` canned/simulated; pilot offline | P5 में मापन, P6 में flag के पीछे सीमित कार्य | AI | Bounded LLM/RAG, citations, timeout 20 s | Cowork orchestration, payment, DB, असली PII (DPA तक) | India DC पुष्टि, dedicated OAuth scope, retention जाँच, `AI_QUICKML_ENABLED` | Catalyst credits (संस्थापक का कथन: ₹1 लाख तक, 8 माह; तारीखें अनसत्यापित, खंड 1.5); token-दर खंड 1.1; कोड का मासिक hard cap | Planned | खंड 1.1, `quickml-india.mjs`, P5 eval रिपोर्ट (भविष्य) |
| Zoho Catalyst | AppSail | कोई नहीं (केवल formatter rehearsal, जो production उपयोग नहीं) | कसौटी-आधारित (खंड 1.2): पहला उम्मीदवार QuickML gateway (पद्धति B), managed runtime में, Production environment के बाद; अन्य छोटे-तेज़ Node/Python endpoints हर एक अलग approval और माप से | Integration | कसौटी 1 से 9 पर खरे कार्य; gateway: `POST /v1/infer`, payload 16 KB, 25 s से कम | Core API, भारी कार्य (PDF/OCR/import), agent, media, scraper, कसौटी पर अपरीक्षित कार्य | Dedicated CLI token (Rule 24 में पंजीकृत), bearer auth, prompts log नहीं | Catalyst credits; $0.0013 प्रति GB-मिनट, 900 GB-मिनट मुफ़्त | Planned/Parked | AppSail limits FAQ, P5 निर्णय |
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

**Catalyst लागत: गणना** (दरें खंड 1.1 की सत्यापित तालिका से; 30 दिन = 43,200 मिनट; INR में रूपांतरण 85 INR/USD की वही मान्यता, जो ऊपर Cloud Run गणना में है):

1. **AppSail 24x7, एक instance:** 128 MB = 0.125 GB x 43,200 x $0.0013 = $7.02 (लगभग ₹597); 256 MB = $14.04 (लगभग ₹1,193); 512 MB = $28.08 (लगभग ₹2,387) प्रति माह, free tier से पहले। 900 GB-मिनट का free tier केवल 900 x $0.0013 = $1.17 के बराबर है, यानी 24x7 के लिए नगण्य; 128 MB पर 7,200 मिनट (120 घंटे), 256 MB पर 3,600 मिनट (60 घंटे), 512 MB पर 1,800 मिनट (30 घंटे) ढकता है।
2. **छिटपुट उपयोग:** एक spawn कम से कम 5 मिनट। 512 MB पर 0.5 x 5 x $0.0013 = $0.00325; 128 MB पर $0.0008125। हर spawn पर यह न्यूनतम लागत है, चाहे request एक ही हो।
3. **QuickML LLM:** 10,000 कॉल प्रति माह, प्रति कॉल 800 input और 400 output tokens (मान्यता): input 80 लाख tokens x $0.20 प्रति 10 लाख = $1.60; output 40 लाख x $0.40 = $1.60; कुल $3.20, free tier (10 लाख in, 5 लाख out) घटाकर $2.80। पर free tier पार होते ही $5 न्यूनतम लागू, यानी व्यवहार में लगभग $5 (लगभग ₹425) प्रति माह। 1,000 कॉल x (1,000 in + 500 out) ठीक free tier के भीतर, $0।
4. **Reasoning tokens की संवेदनशीलता (UNVERIFIED):** यदि reasoning tokens output में गिने जाएँ और output 3 से 10 गुना हो जाए (मान्यता), तो ऊपर के 10,000 कॉल पर output 120 से 400 लाख tokens, यानी $4.80 से $16 प्रति माह (free tier से पहले)। Credits के सामने यह भी छोटा है, पर मापे बिना तथ्य नहीं।
5. **Credits के सामने:** ₹1,00,000 ÷ 85 ≈ $1,176 कुल; 8 महीने पर औसत ≈ ₹12,500 ≈ $147 प्रति माह (खंड 1.5)। 24x7 एक 512 MB instance ($28.08) उस औसत का लगभग 19 प्रतिशत है। इस पैमाने पर credits P5 से P7 के लिए बाध्यकारी सीमा नहीं दिखते (गणना; यह इस मान्यता पर टिका है कि credits इन सेवाओं पर पूरे मूल्य पर लगते हैं, जो अनसत्यापित है)।

**Catalyst लागत मापने की विधि (दरें अनुमान से नहीं लिखी जाएँगी):**

1. P5 से पहले संस्थापक console में Credits Info (Settings, Billing, Manage Billing) से credits की राशि, शुरू और समाप्ति की तारीख दर्ज करे। यह API/CLI से नहीं पढ़ा जा सकता (Catalyst में billing/usage API नहीं है)। दरें अब सत्यापित हैं (खंड 1.1)।
2. Catalyst budget alert बनाएँ। यह हार्ड cap नहीं है (खंड 1.5)।
3. Pilot traffic (synthetic eval + नियंत्रित उपयोग) एक सप्ताह चलाकर console के billing/usage से प्रति 1,000 कॉल लागत निकालें। साथ में p50/p95 latency।
4. इसी माप को उसी कार्य पर Gemini Flash की लागत से तुलना करें। "सस्ता" निष्कर्ष केवल इस तुलना के बाद।

### 1.5 Credits और बजट (संस्थापक का कथन; राशि और तारीखें अनसत्यापित)

**कथन (शब्दशः सार):** संस्थापक के अनुसार Catalyst में **₹1 लाख तक के credits हैं, केवल 8 महीने के लिए**, और उनका निर्देश है कि credits की चिंता न करें, काम करें। इससे पहले उन्होंने अलग से कहा था कि उनके पास "600 का plan" है। इस "600" की इकाई अनसत्यापित है (रुपये, डॉलर या कुछ और); यह किसी गणना में उपयोग नहीं हुआ और खुले प्रश्न में है (खंड 7.2)। ₹1 लाख और 8 माह Catalyst के लिए पक्का कथन माना गया है, पर console से पुष्टि बाकी है।

**गणना की मान्यता (गढ़ी हुई संख्या नहीं, केवल अंकगणित):** ₹1,00,000 ÷ 8 माह = ₹12,500 प्रति माह का औसत बजट; 85 INR/USD पर ≈ $1,176 कुल और ≈ $147 प्रति माह। "तक" का अर्थ अधिकतम राशि माना गया; वास्तविक राशि कम हो सकती है।

**अनसत्यापित (console के Credits Info से पुष्टि चाहिए):**

- शुरू और समाप्ति की तारीख (8 माह कब से गिने जाएँगे)।
- कौन-सी सेवाओं पर credits लगते हैं (AppSail, QuickML, Development environment का उपयोग), और न्यूनतम $5 बिल credits से कटता है या नहीं।
- Docs के $250 credits (card के बाद, 6 माह वैध) से इसका संबंध: अलग, या उसके स्थान पर, या उसी का रूप।
- 8 माह बाद का बिल-मॉडल (pay-as-you-go, न्यूनतम $5 प्रति project) और उस समय क्या जारी रहे।

**दो credit-स्रोत अलग हैं, और हर एक अपने provider पर ही खपता है (अनुमान; console से पुष्टि हो):**

| स्रोत | कहाँ खप सकते हैं (इस योजना में) | कहाँ नहीं |
|---|---|---|
| Catalyst credits (₹1 लाख तक, 8 माह) | QuickML inference और eval (P5, P6), RAG/Knowledge Base, AppSail gateway यदि पद्धति B (P7), Catalyst Development/Production का उपयोग | Cloud Run, Cloud Tasks, Scheduler, Gemini/Vertex |
| Google credits (लगभग मार्च 2027 तक, #950) | Core API और worker (Cloud Run), Cloud Tasks, Scheduler, Gemini (fallback और #950 के dataset/eval/fine-tune) | QuickML, AppSail |

**समय-बद्ध उपयोग (प्रस्ताव, अनुमान; शुरू की तारीख T0 मानकर, जो अनसत्यापित है):**

- दोनों credits समय-सीमित हैं, इसलिए उपयोग-योजना समय-बद्ध रहे: "उपयोग करो या खोओ" का अर्थ यह नहीं कि बिना मूल्य के खर्च हो। अर्थ यह है कि जो कार्य वैसे भी जुड़ना है, वह credits की खिड़की में हो, और खिड़की के अंत में एक स्पष्ट निर्णय हो।
- Google credits पहले समाप्त होते हैं (लगभग मार्च 2027, यानी सबसे नज़दीक), इसलिए Google-पक्ष के कार्य (P2, P3, #950 का dataset/eval/fine-tune) समय-संवेदी हैं।
- Catalyst की 8 माह की खिड़की में: T0 से पहले 2 माह P5 (Self Client, मॉडल-सूची, eval, पद्धति A/B का निर्णय); उसके बाद P6 (flag OFF), और P7 केवल पद्धति B चुनने पर (Production environment के साथ); शेष माह flag ON होने पर सीमित असली उपयोग, साप्ताहिक उपयोग-समीक्षा (console से), और समाप्ति से लगभग 1 माह पहले निर्णय: pay-as-you-go पर जारी रखना या बंद करना।
- "Credits की चिंता नहीं" का अर्थ योजना में: AppSail/QuickML का चुनाव लागत से नहीं, उपयुक्तता और प्रमाण (eval) से होगा। पर सुरक्षा-नियम नहीं ढीले होते: कोड का मासिक hard cap बना रहेगा। प्रस्ताव: cap औसत ₹12,500 प्रति माह से ऊपर न जाए; राशि संस्थापक तय करेगा।

**Catalyst budget हार्ड cap नहीं है (सत्यापित, findings खंड 6):**

- Console (Billing, Budgets) में ईमेल alert प्रतिशत-सीमा पर जाता है; 50 budgets प्रति project।
- "Disable Production" केवल **Production environment** को बंद करता है, **Development को नहीं रोकता**; जाँच हर **30 मिनट** में एक बार होती है; दोबारा चालू हाथ से करना पड़ता है।
- Development का उपयोग भी बिल होता है, और अभी खाते में केवल Development है।
- इसलिए असली सुरक्षा है: (क) कोड में मासिक hard cap (Neon में गणक), (ख) `AI_QUICKML_ENABLED=false` flag, (ग) Catalyst budget alert केवल चेतावनी और Production के लिए देर से काम करने वाला cut-off।

## 2. Catalyst SDK/CLI व्यवस्था

**Install (सत्यापित):** `npm i zcatalyst-cli`। परीक्षित संस्करण 1.30.0। Docs के अनुसार CLI को Node v14 या ऊपर चाहिए; sandbox में Node v24.24.0 और npm 11.4.2 है; Core का लक्ष्य Node 22 है (#900/#901 चल रहे हैं, हैंडऑफ़ के अनुसार, UNVERIFIED)।

**Sandbox की वर्तमान स्थिति (ईमानदारी से):** CLI `/projects/sandbox/catalyst-cli` में install हुआ, `HOME=/projects/sandbox/catalyst-home` रखा गया क्योंकि `/root` read-only है। `catalyst login --no-localhost --dc in -ni` ने device URL (`https://accounts.zoho.in/oauth/v3/device`) और एक-बार का code छापा और input की प्रतीक्षा की। Code संस्थापक को 5 मिनट में डालना होता है और background process कॉलों के बीच जीवित नहीं रहते, इसलिए login पूरा नहीं हुआ। **छपा हुआ code समाप्त हो चुका है, दोबारा उपयोग न करें।** उस समय `catalyst whoami` "not logged in" कहता था।

**अद्यतन (2027-01-02, read-only जाँच):** संस्थापक के generate किए token से `catalyst project:list --dc in -ni` और CLI के अपने endpoints module से केवल GET (org, project, `/appsail`, `/function`) सफल रहे। `catalyst token:list` इस sandbox में खाली है, यानी token यहाँ के CLI से generate नहीं हुआ। कोई Self Client, token, budget, endpoint, AppSail, environment, deploy या `catalyst init` नहीं चलाया गया। खाते की सत्यापित स्थिति:

- Data center IN पक्का। NASVEN project एकमात्र project है (type Live, SINGLE_DB, timezone Asia/Kolkata)।
- Project 31 दिसंबर 2026 को बना। Docs के 6 माह के trial को इसी से गिनें तो लगभग 30 जून 2027, पर trial/credits तभी शुरू होते हैं जब card जोड़कर claim हों; संस्थापक के ₹1 लाख वाले credits की तारीखें इससे अलग और अनसत्यापित।
- केवल Development environment (Active); **Production नहीं बना**। AppSail 0, Functions 0।
- QuickML की सूची (models, endpoints, configs) नहीं पढ़ी जा सकी: GET पर 401 `INVALID_OAUTHSCOPE`।
- Credits, plan और billing स्थिति API/CLI से नहीं पढ़ी जा सकती (केवल console: Settings, Billing, Manage Billing, Credits Info)।

**संस्थापक अपनी मशीन पर (कमांड, इसी क्रम में):**

```bash
npm i -g zcatalyst-cli          # या local install
catalyst login --dc in          # browser खुलता है; बिना browser: catalyst login --no-localhost --dc in
catalyst whoami
catalyst project:list
catalyst token:generate         # device-code flow: URL और verification code (5 मिनट वैध)
catalyst token:list
```

- Token उसी Zoho user से बँधा है जिसने बनाया ([token:generate](https://docs.catalyst.zoho.com/en/cli/v1/working-with-tokens/generate-token/)); किसी भी कमांड पर `--token <token>` से उपयोग। Token **कभी expire नहीं होता** जब तक revoke न करें ([Working with Tokens](https://docs.catalyst.zoho.com/en/cli/v1/working-with-tokens/introduction/))। `catalyst token:revoke <id>` से रद्द, पर **केवल उसी terminal/device से जहाँ token generate हुआ था**। Token से केवल CLI संचालन होता है, REST API नहीं, और इसका scope QuickML नहीं (`INVALID_OAUTHSCOPE`)।
- Global options: `-p <project>`, `--org`, `--dc`, `--token`। Non-interactive: `-ni` flag या `ZCATALYST_NON_INTERACTIVE=1` ([ni-cli](https://docs.catalyst.zoho.com/en/ai-toolkit/ni-cli/install-cli/))। Command सूची: [CLI reference](https://docs.catalyst.zoho.com/en/cli/v1/cli-command-reference/)।
- Environments: `development` और `production` ([environments](https://docs.catalyst.zoho.com/en/deployment-and-billing/environments/)); हमेशा पहले development।

**Token कहाँ रखें (chat में कभी नहीं):**

1. Sandbox में: फ़ाइल `/projects/sandbox/.catalyst/token`, mode 600 (`chmod 600`)। एजेंट उपयोग: `catalyst <cmd> -ni --token "$(cat /projects/sandbox/.catalyst/token)"`।
2. CI के लिए: पंजीकृत secret (Rule 24 में नाम दर्ज) जो GitHub secret या Google Secret Manager में हो (खंड 6 का Rule 24 बनाम Secret Manager प्रश्न पहले सुलझे)। नया नाम `infrastructure/gcp/core-api-runtime.json` के `protected_env` में भी सूचीबद्ध होगा (मौजूदा प्रविष्टि: `CATALYST_AI_TOKEN`, `github: null`; variable `CATALYST_PROJECT_ID`)।

**CI deploy पद्धति:** अब तक की खोज में Catalyst का keyless OIDC/WIF deploy नहीं मिला। इसलिए CI में लंबी-आयु वाला CLI token (`--token`) उपयोग होगा। Token की अवधि: कभी नहीं (सत्यापित), इसलिए उसका रद्द करना ही एकमात्र नियंत्रण है। जोखिम: व्यक्ति के खाते से बँधा, कभी expire न होने वाला token CI में। शमन: (क) केवल आवश्यक Catalyst profile वाला **समर्पित Zoho user**, और उसका token ऐसे स्थायी terminal/मशीन से generate हो जहाँ से बाद में `catalyst token:revoke <id>` चलाया जा सके (revoke केवल generate वाले device से होता है; व्यक्तिगत laptop से नहीं, सिफ़ारिश), (ख) token किस device पर generate हुआ यह दर्ज रखें और rotation पर वहीं से revoke करें, (ग) secret Rule 24 में पंजीकृत, (घ) deploy workflow `workflow-policy.yml`/`backend/scripts/ci/workflow_policy.py` से गुज़रे, (ङ) `development` में पहले परीक्षण।

**अगले sandbox सत्र के चरण:**

1. संस्थापक ऊपर के कमांड अपनी मशीन पर चलाए, token `/projects/sandbox/.catalyst/token` में रखे (mode 600)।
2. `HOME=/projects/sandbox/catalyst-home` सेट करके `catalyst whoami -ni --token "$(cat ...)"` और `project:list`।
3. DC और project की जाँच पूरी हुई (2027-01-02)। बाक़ी: credits/billing (console में, संस्थापक), और QuickML मॉडल-सूची (संस्थापक Self Client बनाकर `QuickML.fullaccess.READ`, `QuickML.deployment.READ` scope वाला refresh token दे, या console से सूची दे)।
4. निष्कर्ष खंड 7 की UNVERIFIED सूची में अपडेट।
5. वैकल्पिक: यदि orchestrator का tool live output संस्थापक को दिखाता है तो एक ही blocking `catalyst token:generate` कॉल; अन्यथा केवल official docs से काम और सब account-तथ्य UNVERIFIED।

## 3. QuickML योजना

**उपयोग-मामले और क्रम:** (1) support reply सुझाव; (2) lead scoring सारांश; (3) रिपोर्ट-पाठ मसौदा (गैर-महत्वपूर्ण); (4) NASVEN के अपने सार्वजनिक/गैर-व्यक्तिगत दस्तावेज़ और कंपनी-स्वामित्व वाले Jyotish संदर्भ ग्रंथों पर RAG (KB)। हर कार्य तभी जुड़ेगा जब eval पास करे।

**पहुँच-पद्धति A बनाम B (प्रस्ताव):**

| बिंदु | A: Core सीधे QuickML REST | B: AppSail "QuickML gateway" |
|---|---|---|
| टुकड़े | कम (मौजूदा adapter + `quickml-india.mjs`) | एक अतिरिक्त सेवा, workflow, token; Production environment और managed runtime (Node/Python) अनिवार्य |
| Zoho credential | GCP में (Self Client का OAuth client और refresh token)। CLI token में QuickML scope नहीं, इसलिए यदि `CATALYST_AI_TOKEN` वही CLI token है तो QuickML के लिए अपर्याप्त (उसका असली स्वरूप UNVERIFIED) | Catalyst के भीतर (SDK credentials); Core के पास केवल gateway bearer token |
| सीमा | Core का timeout 300 s, पर adapter 20 s पर काटेगा | AppSail 30 s; `max_tokens` सीमित; p95 लगभग 20 s से कम चाहिए |
| लागत | केवल QuickML | QuickML + AppSail (खंड 1.1 और 1.4) |
| जोखिम | Self Client, refresh token, 1 घंटे का access token (docs से सत्यापित, खाते पर अपरीक्षित); refresh token प्रति user अधिकतम 20 | एक hop अधिक, cold start का समय अप्रकाशित, UNMEASURED |

**SDK की शर्त:** AppSail custom container में Catalyst SDK नहीं मिलता। इसलिए B में SDK चाहिए तो gateway Node/Python managed runtime पर बने। पद्धति A में SDK भी बाहर चल सकता है (`@zcatalyst/auth` का custom credentials, `@zcatalyst/quickml`), यानी Core से सीधे REST या SDK दोनों संभव हैं। Container वाला gateway चुना जाए तो वह भी सीधे REST/OAuth ही करेगा, और तब A पर कोई लाभ नहीं।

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

मापदंड: मानव समीक्षक द्वारा तथ्य-सटीकता; हिंदी प्रवाह 1 से 5; hallucination दर; p50/p95 latency (AppSail मार्ग के लिए 20 s से कम होना चाहिए); tokens; प्रति 1,000 कॉल लागत; refusal की शुद्धता। **पास-सीमा प्रस्ताव है, संस्थापक तय करेगा:** support कार्यों पर 85 प्रतिशत, Jyotish तथ्यों पर 90 प्रतिशत (citation सहित)। QuickML मॉडल बनाम Gemini Flash, उसी सेट पर, blind-rated। QuickML का पहला उम्मीदवार GLM-4.7-Flash (reasoning, text; conversation mode और tools केवल इसी में) और, यदि खाते की सूची में हो, Qwen 2.5 14B (RAG का मॉडल); सूची console/Self Client से पुष्ट होने तक अनसत्यापित। Eval को एक से अधिक endpoint चाहिए (endpoint बदलते नहीं; सीमा 10) और `max_tokens` की API सीमा 4096 है। परिणाम Rule 08 और `backend/docs/ai-providers.md` §4 के प्रारूप में (provider/model/संस्करण, प्रश्न, स्रोत, विधि, मापा परिणाम, सीमा, मानव समीक्षक)।

**Routing और fallback नीति (P6):** अभी chain `cloudflare -> gemini -> local -> catalyst -> deterministic` है (`ai.orchestrator.ts`)। प्रस्ताव: प्रति-कार्य routing config (env/DB flag), हर कार्य का **एक** प्राथमिक और **एक** fallback provider, समानांतर दोहरी कॉल कभी नहीं। सभी कार्यों का डिफ़ॉल्ट Gemini (P2 में secret attach के बाद) या Workers AI रहेगा, जब तक कार्य QuickML eval पास न करे। QuickML कार्य timeout (कड़ा 20 s), HTTP error, कोटा समाप्ति या कम eval अंक पर Gemini पर लौटेंगे।

**Kill switch और मासिक सीमा:** env flag `AI_QUICKML_ENABLED=false` (नाम Rule 24/runtime JSON में variable के रूप में पंजीकृत होगा); कोड में मासिक hard cap (Neon में गणक) और Catalyst budget alert। Catalyst budget हार्ड cap नहीं है (केवल Production को बंद करता है, हर 30 मिनट पर जाँच, Development नहीं रुकता; खंड 1.5), इसलिए **असली सुरक्षा कोड का cap और यह flag है**।

**डेटा-retention नियम:** असली जन्म-डेटा या PII QuickML को तब तक नहीं, जब तक (क) Zoho DPA/retention शर्तें पढ़कर दर्ज न हों, (ख) India DC की पुष्टि न हो, (ग) संस्थापक लिखित approval न दे। KB में केवल गैर-व्यक्तिगत सामग्री। DPDP अधिनियम और Rule 20 का पालन।

**#950 से तालमेल:** Vertex/Gemini credits (लगभग मार्च 2027 तक समाप्त) dataset v1, eval और किसी भी fine-tune के लिए Google पर ही उपयोग होंगे; वह कार्य QuickML से अवरुद्ध नहीं। P5 में बनी प्रश्नावली वही eval-सेट है जो #950 के लिए है (एक eval, दो providers)। **QuickML पर LLM fine-tune की योजना नहीं** (docs में तरीका नहीं; खंड 1.1): #950 का fine-tune Google/Vertex पर। Catalyst credits केवल Catalyst सेवाओं (QuickML/AppSail pilot) पर, Google credits केवल Google सेवाओं पर (खंड 1.5)।

## 4. चरणबद्ध क्रम (P0 से P9)

हर चरण = एक PR, क्रम में। राजस्व-मार्ग: P0, P1, P2, P3, P4, P8। QuickML-मार्ग: P5, P6, P7, जो P1 (नियम-संशोधन) के बाद अलग branch पर समानांतर चलेगा और राजस्व-मार्ग को रोकेगा नहीं। संस्थापक के निर्देश का सम्मान करते हुए P5 को P2 के ठीक बाद अगली प्राथमिकता रखा गया है। P6 को Gemini fallback चाहिए, जो P2 में `GEMINI_API_KEY` attach होने के बाद ही AVAILABLE है, इसलिए P6 की शर्त P2 और P5 दोनों हैं। प्रामाणिक वाक्य: P5 P1 के बाद समानांतर शुरू हो सकता है; "P2 के ठीक बाद" केवल प्राथमिकता-क्रम है; P6 P2 और P5 दोनों पूरे होने से पहले शुरू नहीं होगा।

**क्रम में बदलाव (खंड 0.1):** P0 = PR #976 और P3 = PR #977 खुले हैं, `main` में नहीं, दोनों की security review लंबित है। अगला चरण **P4** (Cloud Scheduler tick और reconcile) है, P3 के ऊपर stacked। P1 और P2 सूची में बने हैं। Cloud Tasks API चालू करना, bootstrap apply आदि केवल #976 और #977 की security review और merge के बाद। हर चरण पर खंड 6.1 के सुरक्षा-द्वार लागू हैं।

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

- **दायरा:** canonical service-map फ़ाइल (प्रस्तावित `docs/architecture/service-map.md` या `infrastructure/SERVICE-MAP.md`; **UNDECIDED**, संस्थापक/समीक्षक चुने, repo में docs कहाँ रहते हैं यह देखकर); नियम-संशोधन (खंड 6); संस्थापक के 2027-01-01 निर्णय की दिनांकित प्रविष्टि (feature freeze अपवाद); **platform-routing नियम** (खंड 0.2) और **सुरक्षा-द्वार rule का प्रस्ताव** (खंड 6.1, मौजूदा `rules/28`, `rules/02`, `rules/24` के विस्तार के रूप में, rule lifecycle के अनुसार)। Portability खंड बना रहे।
- **फ़ाइलें:** `rules/00-SAMVIDHAN.md` §1.2, `rules/03-infrastructure-vps.md`, `rules/05-deployment.md`, `rules/18-runtime-portability.md`, `rules/24` (secret store), `rules/28-security-gates.md` और `rules/02-security.md` (सुरक्षा-द्वार विस्तार, खंड 6.1), `AI_INSTRUCTIONS.md:53-56`, `infrastructure/DEPLOYMENT-PORTABILITY.md`, `infrastructure/cloud-run/README.md` (superseded चिह्न), `README.md:3,12`, `infrastructure/gcp/README.md` (स्थिति ईमानदार: Tested, production traffic नहीं), `backend/docs/ai-providers.md`।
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

- **दायरा:** नई Cloud Run सेवा `nasven-heavy-worker` (private, min 0, concurrency 1 से 2, 2 vCPU/4 GiB का ट्रायल, `plan/stateless-compute.md` के अनुसार); Artifact Registry image; Core में `PYTHON_WORKER_URL` + ID-token auth; Cloud Tasks queue (`cloudtasks.googleapis.com` चालू करने हेतु approval); worker request के भीतर synchronous चलाए; `jobId` से idempotent; callback replay सुरक्षित (`worker-callback-replay.yml`); R2 private output। **Benchmark:** 20 synthetic हिंदी Deep Reports, p50/p95 समय, peak RAM, PDF आकार, लागत; इसी से लागत और सीमाएँ मापी जाएँगी (worker Cloud Run पर ही रहेगा, खंड 0.2)।
- **फ़ाइलें:** `backend/services/heavy-worker/` (`app/main.py`, Dockerfile), Core का `jobs.dispatcher.ts` और config, `infrastructure/gcp/` के संबंधित runtime/vars। (Workflow जोड़ने से पहले `backend/scripts/ci/workflow_policy.py` जाँचें।)
- **Tests:** duplicate dispatch से एक ही PDF; callback replay; worker बीच में मरे तो retry या FAILED, दोहरा debit नहीं।
- **Acceptance evidence:** खंड 8 (P3)।
- **Rollback:** `PYTHON_WORKER_URL` खाली (jobs सुरक्षित FAILED, retry संदेश के साथ, कोई debit नहीं) या Cloud Tasks queue pause।
- **लागत सीमा / kill switch:** max instances 3; Tasks की अधिकतम concurrent dispatch; मासिक budget alert (project `nasven` के लिए बजट UNVERIFIED, P3 से पहले बनाना होगा); kill = ऊपर के दो।
- **संस्थापक approval:** Cloud Tasks API चालू करना (या महँगा CPU-always worker चुनना); `production` deploy।
- **PR शीर्षक सुझाव:** `feat(worker): private Cloud Run heavy-worker with Cloud Tasks dispatch`।

### P4: Scheduler

- **स्थिति:** अगला चरण; P3 (#977) के ऊपर stacked। #976 और #977 की security review और merge से पहले Cloud पर कुछ लागू नहीं होगा।
- **दायरा:** asia-south1 में 1 Cloud Scheduler job, OIDC से `POST /internal/cron/outbox-tick`, अंतराल 1 मिनट (प्रस्ताव; लागत गणना में मुफ़्त), duplicate-tick/lease परीक्षण, overdue alert, और scheduler का reconcile (छूटे/अटके jobs का मिलान; विस्तृत दायरा P4 की अपनी योजना में तय होगा, यहाँ अनुमान नहीं लिखा)। Scheduler का service account केवल आवश्यक invoker role रखे (खंड 6.1 gate 5)।
- **फ़ाइलें:** `backend/services/core-api/src/.../system.routes.ts:21` (endpoint मौजूद), infra config/runbook; in-process timer बंद।
- **Tests:** duplicate tick से दोहरी प्रोसेसिंग नहीं; overdue alert परीक्षण।
- **Acceptance evidence:** 24 घंटे के logs में tick गिनती।
- **Rollback:** job pause।
- **लागत सीमा / kill switch:** 3 free jobs के भीतर ($0); kill = job pause।
- **संस्थापक approval:** `production` में job/IAM बदलाव, IAM/WIF का अंतर दिखाने के बाद (खंड 6.1)।
- **PR शीर्षक सुझाव:** `chore(infra): add Cloud Scheduler outbox tick job`।

### P5: QuickML spike और eval (production wiring नहीं)

- **दायरा:** eval-सेट और harness `infrastructure/pilots/quickml-eval/` (प्रस्तावित), `quickml-india.mjs` का विस्तार; केवल synthetic डेटा; रिपोर्ट `plan/` या `docs/` में; पद्धति A बनाम B तय करना; खंड 7.3 के खुले बिंदु भरना (खाते की मॉडल-सूची, retention, rate सीमा, reasoning tokens की गिनती, Hindi/Jyotish गुणवत्ता); load test, और support से rate सीमा पूछना।
- **पूर्व-शर्तें:** Catalyst login (खंड 2); संस्थापक द्वारा Self Client बनाना (scope `QuickML.fullaccess.READ`, `QuickML.deployment.READ`) या console से मॉडल-सूची देना; console में QuickML LLM endpoint(s) बनाना (endpoint बदलते नहीं, eval के लिए एक से अधिक); Credits Info की पुष्टि (खंड 1.5); खर्च-सीमा approval; Catalyst budget alert (हार्ड cap नहीं)।
- **फ़ाइलें:** `infrastructure/pilots/quickml-eval/` (नई), `infrastructure/pilots/lesson/quickml-india.mjs`।
- **Tests:** harness के unit tests (parser fail-closed); eval स्वयं।
- **Acceptance evidence:** हस्ताक्षरित eval रिपोर्ट, console से मापी प्रति 1,000 कॉल लागत, p95 latency।
- **Rollback:** pilot फ़ाइलें हटाना; production में कुछ नहीं बदला।
- **लागत सीमा / kill switch:** संस्थापक की Catalyst मासिक सीमा (प्रस्ताव: औसत ₹12,500 प्रति माह से ऊपर नहीं, खंड 1.5; राशि संस्थापक देगा, credits की राशि और तारीखें अनसत्यापित)। Budget alert केवल चेतावनी है, और Development का उपयोग भी बिल होता है; असली रोक कोड का cap।
- **संस्थापक approval:** endpoint बनाना, खर्च-सीमा, पास-सीमाएँ (प्रस्तावित 85/90 प्रतिशत), Jyotish समीक्षक का नाम।
- **PR शीर्षक सुझाव:** `feat(ai): add QuickML evaluation harness and pilot report`।

### P6: `catalyst.adapter.ts` को असली बनाना (flag डिफ़ॉल्ट OFF)

- **दायरा:** खंड 3 का न्यूनतम दायरा। Usage row में `usage.completion_tokens` दर्ज हो (reasoning tokens की गिनती मापने के लिए)।
- **फ़ाइलें:** `backend/services/core-api/src/modules/ai/adapters/catalyst.adapter.ts`, `ai.orchestrator.ts`, env/config और runtime JSON (नए variable नाम), `backend/docs/ai-providers.md`, `backend/tests/test-ai-providers.ts`।
- **Tests:** mocked transport (timeout, 401, 429, malformed JSON, oversize); orchestrator fallback; flag-off परीक्षण; cap-exceeded परीक्षण।
- **Acceptance evidence:** खंड 8 (P6)।
- **Rollback:** `AI_QUICKML_ENABLED=false` या PR revert।
- **लागत सीमा / kill switch:** Neon गणक से मासिक hard cap (असली सुरक्षा, क्योंकि Catalyst budget हार्ड cap नहीं); Catalyst budget alert; flag।
- **संस्थापक approval:** flag ON करना (अलग निर्णय)। API compatibility: `/api/v1/ai` का response आकार वही तो `internal`; capability response में फ़ील्ड बढ़ें तो `compatible` (`rules/27-api-versioning-and-contracts.md` जाँचें)।
- **PR शीर्षक सुझाव:** `feat(ai): real QuickML adapter behind AI_QUICKML_ENABLED flag`।

### P7: AppSail QuickML gateway (वैकल्पिक, केवल यदि P5 पद्धति B चुने)

- **नोट:** AppSail पर अन्य कार्य (खंड 1.2) P7 का हिस्सा नहीं हैं। हर ऐसा कार्य खंड 1.2 की कसौटी और खंड 6.1 के gate के साथ अपनी अलग योजना/PR और अलग approval से आएगा।

- **पूर्व-शर्तें:** Production environment बनना (संस्थापक approval; अभी खाते में केवल Development है, AppSail 0); पहले Development में परीक्षण (Development उपयोग भी बिल होता है)।
- **दायरा:** AppSail सेवा, **Catalyst managed runtime (Node या Python), custom container नहीं**, ताकि Catalyst SDK (`catalyst.initialize(req)`) चले: `catalyst.json`, `app-config.json`, `X_ZOHO_CATALYST_LISTEN_PORT` पर listen, bearer auth, payload सीमा 16 KB, timeout 25 s से कम, prompts का logging नहीं। Deploy workflow CLI `--token` (पंजीकृत secret) से; पहले `development`, फिर `production`; `workflow-policy` जाँच।
- **फ़ाइलें:** `infrastructure/catalyst/quickml-gateway/` (नई), नया workflow (policy जाँच के साथ)।
- **Tests:** token के बिना 401; सीमा से बड़ा 413; 30 s बजट का सम्मान; cold-start p95 का मापन।
- **Acceptance evidence:** खंड 8 (P7)।
- **Rollback:** सेवा बंद या Core में flag off।
- **लागत सीमा / kill switch:** सेवा disable और Core में flag off; Catalyst budget alert केवल चेतावनी (Production को ही बंद करता है, हर 30 मिनट जाँच); AppSail खर्च उपयोग-समय पर, लगभग $7 से $28 प्रति माह प्रति instance 24x7 (गणना, खंड 1.4)।
- **संस्थापक approval:** Catalyst Production environment बनाना, Catalyst project में सेवा बनाना और CI token (समर्पित Zoho user; revoke केवल generate वाले device से)।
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
- **Gemini का परिणाम:** `gemini.adapter.ts:23` में उपलब्धता = `GEMINI_API_KEY` ग़ैर-ख़ाली। Attach नहीं, इसलिए Cloud Run पर Gemini **NOT_CONFIGURED**। Cloudflare Workers AI chain में पहला है। सत्यापित (`gcloud run services describe nasven-core-api`, केवल env नाम और प्रकार): `CLOUDFLARE_ACCOUNT_ID` plain variable के रूप में सेट है और `CLOUDFLARE_API_TOKEN` secret के रूप में attach है। UNVERIFIED केवल `CLOUDFLARE_AI_MODEL` और असली Workers AI कॉल की सफलता है। इसलिए Workers AI adapter की स्थिति: संभवतः configured, कॉल परीक्षित नहीं।
- **Catalyst adapter (सत्यापित):** `catalyst.adapter.ts` की `generateText` (पंक्ति 32 से शुरू) canned string बनाती है, कहीं Catalyst नहीं बुलाया जाता। `isAvailable()` तब true है जब `CATALYST_PROJECT_ID` + `CATALYST_AI_TOKEN` सेट हों या `X_ZOHO_CATALYST_LISTEN_PORT` हो। `suggestReply` में confidence 0.92 और latency 25 हार्डकोडेड हैं। chain में चौथा है; नकली "catalyst" उत्तर असली जैसा दिख सकता है (जोखिम, P6 में ठीक)।
- **`PYTHON_WORKER_URL`:** डिफ़ॉल्ट `http://127.0.0.1:8000` (`core/config/env.ts:152`)। `jobs.dispatcher.ts` `/internal/jobs/dispatch` पर `X-Internal-Secret` के साथ POST करता है, 3 प्रयास (0, 500, 1500 ms), 10 s timeout, फिर `system_jobs` को FAILED ("Heavy worker unreachable after retries")। इसलिए Cloud Run पर Deep Report job सुरक्षित रूप से पर हमेशा विफल होता है। Dispatcher केवल स्वीकृति तक प्रतीक्षा करता है। Python worker FastAPI `BackgroundTasks` (process-internal, semaphore 2) उपयोग करता है, जो Cloud Run के request-based billing में response के बाद CPU throttle होने से अविश्वसनीय है। इसीलिए Cloud Tasks + synchronous execution।
- **Scheduler tick:** `POST /internal/cron/outbox-tick` मौजूद (`system.routes.ts:21`)। कोई job नहीं, इसलिए min 0 पर outbox Cloud Run पर tick नहीं करता।
- **Budget:** billingbudgets API चालू है; budget सूची में केवल project `nasven-pururupa` का Firebase spend cap मिला। `nasven` के लिए कोई budget सत्यापित नहीं (UNVERIFIED; `infrastructure/gcp/README.md` चरण 1.2 संस्थापक से बनवाने को कहता है)।

**खुले बिंदु:**

1. Cloud Tasks API चालू करें (approval) बनाम CPU-always-allocated worker (महँगा) बनाम हर रिपोर्ट पर Cloud Run Job (instance billing, न्यूनतम 1 मिनट)।
2. `PYTHON_WORKER_URL` Cloud Run पर unset और vars JSON में नहीं; P3 में worker बनने पर सेट होगा। तब तक Deep Report PDF jobs सुरक्षित FAILED।
3. Cloud Scheduler 0 jobs: P4 में।
4. अनलग्न secrets: P2 में re-deploy।
5. `nasven` के लिए budget alert P3 से पहले; Catalyst budget alert P5 से पहले (यह हार्ड cap नहीं, खंड 1.5)।
6. `ALLOWED_ORIGINS` और domain cutover तंत्र (Cloudflare proxy बनाम load balancer) `infrastructure/gcp/README.md` चरण 8 के अनुसार अपरिवर्तित।
7. Catalyst में Production environment बनाना (AppSail के लिए अनिवार्य; संस्थापक approval, P7)।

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
| `AI_INSTRUCTIONS.md:56` | "Banned regardless of host: Catalyst AppSail, AWS Lambda, Firebase Functions, Vercel" | संस्थापक AppSail उपयोग चाहते हैं | AppSail को प्रतिबंध-सूची से हटाकर **कसौटी-आधारित सीमित अनुमति** (खंड 0.2 और 1.2: पहला उम्मीदवार QuickML gateway, अन्य कार्य कसौटी और approval पर); बाक़ी (Lambda आदि) का अलग निर्णय | संस्थापक | #960/#969 |
| `infrastructure/DEPLOYMENT-PORTABILITY.md:13,16,37-39` | Cloud Run को ऐतिहासिक प्रयोग कहता है; Track A runbook ऐतिहासिक | Core API अब Cloud Run पर Tested | दस्तावेज़ अद्यतन; स्थिति ईमानदार | संस्थापक | #960 |
| `infrastructure/cloud-run/README.md` | ऐतिहासिक Track A runbook | `infrastructure/gcp/README.md` अब LIVE कहता है; दो "वर्तमान सत्य" | इसे superseded चिह्नित करना | संस्थापक | #960 |
| `README.md:3,12` | उत्पादन VPS पर, `api.nasven.com` स्थिर IP पर | `infrastructure/gcp/README.md` Core को Cloud Run पर LIVE कहता है (स्थिति 1 जन 2027) जबकि हैंडऑफ़ के अनुसार "Tested, production traffic नहीं" | दोनों में एक ही ईमानदार स्थिति | संस्थापक | #960/#969 |
| `infrastructure/gcp/README.md` | Core API "LIVE" | सत्यापित प्रमाण "Tested" स्तर का है (deploy/smoke), production traffic का नहीं | शब्दावली Tested/Live (service-map §12 के अर्थ) से मिलाना | संस्थापक | #969 |
| `rules/24` बनाम Secret Manager | Rule 24: सभी secrets केवल GitHub repository secrets में | Cloud Run कार्य (`gcp-secrets.yml`, `nasven-system-<env>-*`) Secret Manager को authoritative बनाता है; हैंडऑफ़ service-map भी Secret Manager कहती है | एक authoritative स्टोर तय करना; नए नाम (Catalyst CLI token, QuickML OAuth client) पंजीकृत करना और `protected_env` में जोड़ना | संस्थापक | #960 |
| `plan/stateless-compute.md` | PLANNED; QuickML adapter के ज़रिए, AppSail "वैकल्पिक, छोटे नियंत्रित रूपांतरण, idle बिल अलग से मापें" | विरोध नहीं, पर इस योजना से जुड़ा | इस योजना का संदर्भ जोड़ना | संस्थापक | #969 |

### 6.1 सुरक्षा-द्वार: नया rule प्रस्तावित (P1 में, संस्थापक approval से)

**स्रोत:** संस्थापक का निर्देश ("security का विशेष ध्यान हमेशा, security audit भी करवाना, GitHub Actions workflow पर भी यही लागू"); rule lifecycle = हैंडऑफ़ `nasven-system-master-handoff.md` §14; मौजूदा नियम `rules/28-security-gates.md`, `rules/02-security.md`, `rules/24-github-actions-secrets-mandatory.md`; repo की `.github/workflows/workflow-policy.yml`, `backend/scripts/ci/workflow_policy.py`, `.github/workflows/secret-scan.yml`, `.github/dependabot.yml`।

**मौजूदा नियमों से संबंध (दोहराव नहीं, विस्तार):**

- `rules/28` पहले से कहता है: हर main PR पर Actionlint और offline Zizmor; नए high findings पर fail; workflow permissions read-only; नए third-party actions commit से pinned। यह प्रस्ताव इन्हें दोहराता नहीं, केवल उनके ऊपर की शर्तें जोड़ता है।
- `rules/24` पहले से कहता है: `secrets.*` संदर्भ पंजीकृत हों; `secret-scan.yml` (gitleaks, Rule 19) हर push/PR पर।
- `rules/02` मुख्यतः VPS-युग की सुरक्षा (secrets, least privilege, network, auth) है। इसमें PR-स्तर की समीक्षा-सूची नहीं है; वही नया है।
- **अवलोकन (इस worktree में पढ़ा, सत्यापित):** `workflow_policy.py` केवल zizmor के `--min-severity high` के **नए** findings पर fail होता है (base से तुलना)। इसलिए नीचे की हर शर्त अपने-आप लागू नहीं होती; कौन-सी zizmor के high में आती है और कौन-सी समीक्षक की जाँच पर छोड़ी गई है, यह P1 में स्क्रिप्ट और zizmor नियमों से मिलाकर तय होगा (अनसत्यापित, यहाँ अनुमान नहीं)। साथ ही `secret-scan.yml` में `actions/checkout@v4` tag से है, SHA से pinned नहीं, जबकि `workflow-policy.yml` में checkout SHA से pinned है। यह पुराना debt है; नया rule बनने पर इसे ठीक करने का निर्णय संस्थापक का (`rules/28`: मौजूदा findings debt हैं, approval नहीं)।

**हर PR के लिए अनिवार्य gate (प्रस्ताव):**

| # | Gate | क्या जाँचा जाएगा | मौजूदा कवरेज | नया क्या |
|---|---|---|---|---|
| 1 | सुरक्षा-केंद्रित समीक्षा | authn/authz; tenant isolation (org सीमा); SSRF (बाहरी URL/host पर कॉल); secret/PII का logs, responses, prompts में लीक; idempotency और replay (webhook, retry, Tasks); least privilege | `rules/02` §2, §5.7 आंशिक | PR-स्तर की अनिवार्य सूची; PR विवरण में "security review: किसने, क्या देखा" की पंक्ति |
| 2 | Workflow सुरक्षा | (i) actions commit SHA से pinned; (ii) न्यूनतम `permissions` (शीर्ष पर `contents: read`, आवश्यकतानुसार job-स्तर पर बढ़ाना); (iii) `id-token: write` केवल deploy job में; (iv) `pull_request` trigger पर कोई secret या OIDC नहीं; (v) expression injection नहीं: `${{ inputs.* }}`, `github.event.*` सीधे `run:` में नहीं, `env:` के ज़रिए; (vi) `actions/checkout` में `persist-credentials: false`; (vii) WIF provider की attribute condition का दायरा: केवल इस repo, `main`/नामित environment, अनावश्यक रूप से चौड़ा नहीं; (viii) zizmor और actionlint हरे | `rules/28` §1, §2 में (i) नए actions पर, (ii) read-only, actionlint+zizmor; `workflow-policy.yml` चलता है | (iii) से (vii) की स्पष्ट शर्तें, और (i) सभी actions पर (केवल नए पर नहीं)। पहले से मौजूद debt की सूची अलग |
| 3 | Secret-scan | `secret-scan.yml` (gitleaks) हरा; नया `secrets.*` नाम पहले `rules/24` में पंजीकृत; PR/docs/logs में कोई मान नहीं | `rules/24`, Rule 19 | कोई नया तंत्र नहीं; केवल इसे gate सूची में शामिल करना |
| 4 | Dependency अद्यतन की जाँच | नई या बदली dependency और base image की समीक्षा (स्रोत, संस्करण, lockfile); `dependabot.yml` के PR भी इसी gate से; Catalyst CLI/SDK या नए container base के लिए pinned संस्करण | `.github/dependabot.yml` (npm) मौजूद | समीक्षा की अनिवार्यता; दायरा (जैसे Python, Docker ecosystems) P1 में जाँचा जाएगा, अभी अनसत्यापित |
| 5 | Cloud पर बदलाव से पहले IAM/WIF का अंतर | कोई भी बदलाव जो IAM role, service account, WIF provider/condition, Secret Manager access, ingress या public invoker छुए: पहले **अंतर (diff)** दिखाना (बदला क्या, किसे कौन-सी पहुँच), फिर संस्थापक approval, फिर apply | `rules/24` (secret store), handoff का approval-क्रम | अंतर दिखाना और approval को PR-gate बनाना |

**Rule प्रस्ताव का विवरण (handoff §14 के 8 बिंदु):**

1. **कारण और प्रमाण:** संस्थापक का निर्देश; खुले PR #976 और #977 की security review अभी चल रही है (नतीजा नहीं आया); ऊपर का अवलोकन कि policy स्क्रिप्ट केवल नए high findings पर fail होती है, इसलिए कई शर्तें अभी स्वतः लागू नहीं।
2. **संस्थापक approval:** निर्देश दिया गया है; rule के रूप में औपचारिक approval **अभी बाक़ी है** और P1 के merge पर ही मानी जाएगी।
3. **Scope:** इस repo के सभी PR (code, docs, infra, workflows), हर platform (Cloud Run, AppSail, Cloudflare आदि) और हर एजेंट/मानव।
4. **अपवाद:** केवल docs-मात्र PR पर gate 1 का हल्का रूप (authn/SSRF जैसे प्रश्न लागू नहीं, पर secret/PII की जाँच बनी रहे); gate 2 का कोई अपवाद नहीं। अपवाद संस्थापक लिखित में देगा और PR में दर्ज होगा।
5. **लागू होने की तिथि:** P1 के merge के दिन से नए PR पर; मौजूदा खुले PR (#976, #977 सहित) की समीक्षा उन्हीं gate की सूची से की जा सकती है, पर इसे अनिवार्य बनाना संस्थापक का निर्णय। Transition अवधि: पुराने workflow debt के लिए अलग सूची और समय-सीमा, संस्थापक तय करे (यहाँ कोई तारीख नहीं गढ़ी)।
6. **संबंधित docs/tests:** `rules/28`, `rules/02`, `rules/24`, `.github/pull_request_template.md` में security checklist, `backend/scripts/ci/workflow_policy.py` और `backend/tests/test-workflow-policy.py` (जो शर्तें स्वचालित हो सकें), हैंडऑफ़ service-map।
7. **पुराने rule से संबंध:** **पूरक/विस्तार।** `rules/28` (workflow gates) और `rules/24` (secrets, secret-scan) यथावत रहें; `rules/02` में PR-स्तर की समीक्षा-सूची जुड़े। कोई पुराना rule supersede नहीं होता।
8. **समीक्षा:** #976 और #977 की security review के नतीजे आने पर, और पहले तीन PR के बाद, gate सूची की उपयोगिता की समीक्षा; जो gate स्वचालित हो जाए उसे समीक्षा-सूची से हटाना।

**सीमा:** इस खंड का कोई gate अभी लागू नहीं है। यह प्रस्ताव है, जो P1 में संस्थापक approval के बाद ही rule बनेगा। तब तक हर चरण में संस्थापक का निर्देश स्वयं लागू माना जाए (security-केंद्रित समीक्षा हर PR पर, Actions पर भी)।

## 7. जोखिम, खुले प्रश्न और UNVERIFIED

### 7.1 जोखिम

- Catalyst CLI token व्यक्ति से बँधा है, कभी expire नहीं होता, और केवल generate वाले terminal से revoke होता है (keyless रास्ता नहीं मिला)।
- Catalyst की 5 instance और 30 s सीमाएँ।
- QuickML की Hindi/Jyotish गुणवत्ता।
- दो docs पेज में मॉडल-सूची अलग (Qwen 2.5 बनाम GLM-4.7-Flash/Qwen3.6)।
- वर्तमान adapter से चुपचाप नकली उत्तर (P6 में ठीक होगा)।
- Fail-open entitlement (P0) और org-व्यापी private PDF पहुँच (P0)।
- QuickML timeout के बाद retry से दोहरा billing (operation-key lookup नहीं)।
- Zoho credentials GCP में (पद्धति A) बनाम एक अतिरिक्त hop (पद्धति B)।
- अलग projects में free-tier गणना।
- Vendor lock-in (adapters बनाए रखें)।
- Credits की समाप्ति: Google लगभग मार्च 2027; Catalyst के ₹1 लाख तक के credits केवल 8 माह के लिए (संस्थापक का कथन; तारीखें और सेवाओं पर लागू होना अनसत्यापित)। Docs का $250, 6 माह वाला प्रावधान अलग है और उससे संबंध अनसत्यापित।
- Catalyst budget हार्ड cap नहीं: केवल Production बंद करता है, 30 मिनट की देरी, Development नहीं रुकता और Development का उपयोग भी बिल होता है। Free tier पार होते ही प्रति project न्यूनतम $5।
- AppSail के लिए Production environment अभी नहीं है; उसे बनाना approval का कदम है।
- Custom container में Catalyst SDK नहीं; gateway के लिए managed runtime अनिवार्य।
- Reasoning tokens output में गिने जाते हैं या नहीं अज्ञात; गिने गए तो QuickML लागत 3 से 10 गुना (मान्यता)।
- QuickML की rate/token सीमाएँ अप्रकाशित।
- Cloud Run पर CPU throttling और `BackgroundTasks`।
- Cold start (UNMEASURED)।
- Feature freeze का तनाव: संस्थापक का निर्णय इसी अनुरोध में आया, P1 में दिनांक सहित दर्ज होगा।

### 7.2 संस्थापक से खुले प्रश्न (केवल वे जो योजना बदलते हैं)

1. Cloud Tasks API चालू करने की अनुमति (P3), या महँगा always-CPU worker?
2. CLI/CI token के लिए समर्पित Zoho user बनाना, और उसका token किस स्थायी device से generate हो (revoke वहीं से होगा)। (DC = IN पक्का हो चुका।)
3. Console के Credits Info से पुष्टि: संस्थापक का कथन ₹1 लाख तक और केवल 8 माह; शुरू और समाप्ति की तारीख; कौन-सी सेवाओं पर लागू; docs के $250 (6 माह) वाले credits से संबंध। साथ में P5 से पहले कोड के मासिक hard cap की राशि (INR में; प्रस्ताव औसत ₹12,500 प्रति माह से ऊपर नहीं)।
4. P1 के नियम-संशोधन (`AI_INSTRUCTIONS.md` में AppSail प्रतिबंध हटाना, Cloud Run को production runtime मानना, secret-store का स्वामी) की स्वीकृति; PR #960 और #969 का क्या हो।
5. QuickML स्वीकृति-सीमाएँ (प्रस्तावित 85/90 प्रतिशत) और Jyotish मानव समीक्षक कौन।
6. क्या कभी असली ग्राहक-डेटा QuickML को जा सकता है (डिफ़ॉल्ट: नहीं; retention अवधि प्रकाशित नहीं है, और DPA org administrator को `legal@zohocorp.com` से माँगना होगा)।
7. (अद्यतन) Formatter अभी in-process रहे और "Retire" की जगह "AppSail उम्मीदवार, लाभ अभी सिद्ध नहीं" लिखा जाए, यह स्वीकार है? साथ में: Core के भीतर के कौन-से छोटे Node/Python endpoints की पहचान (अलग audit) खंड 1.2 की कसौटी के लिए पहले ली जाए?
8. QuickML की मॉडल-सूची: Self Client बनाना (scope `QuickML.fullaccess.READ`, `QuickML.deployment.READ`) या console से सूची देना।
9. Catalyst में Production environment बनाने की अनुमति (P7 और AppSail के लिए पूर्व-शर्त)।
10. "600 का plan" की इकाई क्या है (रुपये, डॉलर या अन्य) और वह किस चीज़ का है; अभी किसी गणना में उपयोग नहीं।
11. खंड 6.1 के सुरक्षा-द्वार rule (P1) की स्वीकृति; और `secret-scan.yml` जैसे मौजूदा unpinned actions के debt का क्या हो।

### 7.3 पहले के 18 UNVERIFIED बिंदु: Catalyst जाँच (2027-01-02) के बाद की स्थिति

स्थिति: **बंद** = प्रमाण मिला; **आंशिक** = कुछ बंद, कुछ खुला; **खुला** = अभी पुष्टि नहीं (जो GCP/repo से जुड़े हैं और इस Catalyst जाँच के दायरे के बाहर हैं, वे खुले रखे गए)। "खुला" का अर्थ है जब तक मापा/जाँचा न जाए, तथ्य नहीं।

| # | बिंदु | स्थिति | प्रमाण या नतीजा |
|---|---|---|---|
| 1 | Catalyst account का data center | **बंद** | IN। Org URL `console.catalyst.zoho.in`, `--dc in` से सभी GET सफल |
| 2 | AppSail और QuickML की इकाई-दरें और free tier | **आंशिक** | बंद: AppSail $0.0013 प्रति GB-मिनट (900 मुफ़्त); LLM $0.20 input / $0.40 output प्रति 10 लाख tokens (10 लाख / 5 लाख मुफ़्त); न्यूनतम $5 ([pricing](https://catalyst.zoho.com/pricing.html), [free tier](https://catalyst.zoho.com/free-tier/), [pay-as-you-go](https://docs.catalyst.zoho.com/en/deployment-and-billing/billing/pay-as-you-go-model/))। खुला: INR अनुपात, RAG/KB दर, plan राशियाँ, credits की राशि और तारीखें |
| 3 | Catalyst CLI token की अवधि | **बंद** | कभी expire नहीं; revoke केवल generate वाले terminal से ([Working with Tokens](https://docs.catalyst.zoho.com/en/cli/v1/working-with-tokens/introduction/))। नया खुला काम: जिस device पर generate हुआ वहाँ से revoke की योजना |
| 4 | एक LLM कॉल = एक "prediction API call"? | **बंद (नहीं)** | LLM endpoint का बिल token खपत पर ([docs](https://docs.catalyst.zoho.com/en/quickml/help/endpoints/llm-serving-endpoint/)); pricing में LLM tokens और "single prediction" अलग पंक्तियाँ |
| 5 | Account में QuickML मॉडल-सूची | **आंशिक** | Docs में दो मॉडल (GLM-4.7-Flash, Qwen3.6-35B VLM), पुराने पेज Qwen 2.5 गिनाते हैं; खाते की सूची CLI token के scope के कारण नहीं पढ़ी जा सकी (`INVALID_OAUTHSCOPE`)। Self Client या console चाहिए |
| 6 | Hindi/Jyotish गुणवत्ता | **खुला** | कोई आधिकारिक दावा नहीं; P5 eval से ही तय होगा |
| 7 | QuickML data retention/DPA | **आंशिक** | बंद: "model training में उपयोग नहीं" (docs)। DPA org administrator `legal@zohocorp.com` से ([Zoho GDPR](https://www.zoho.com/gdpr.html))। खुला: prompt/response logging और retention अवधि (प्रकाशित नहीं) |
| 8 | QuickML पर LLM fine-tuning | **आंशिक (docs में नहीं)** | LLM Serving/Endpoints/Models पेजों में कोई तरीका नहीं, केवल पैरामीटर ट्यून। खाते में अनुपस्थिति सिद्ध नहीं; योजना: #950 Google पर |
| 9 | AppSail में response के बाद कार्य और cold start | **खुला** | [AppSail Basics](https://docs.catalyst.zoho.com/en/serverless/help/appsail/appsail-basics/): cold start है, कोई समय या CPU-विवरण नहीं। Production environment बनने और नमूना service के बाद ही मापा जा सकेगा |
| 10 | Job function timeout | **बंद** | Job function 15 मिनट; Advanced I/O और Event function 30 s ([Functions docs](https://docs.catalyst.zoho.com/en/serverless/help/functions/)) |
| 11 | अनलग्न secrets की versions | **खुला** | GCP से जुड़ा; इस जाँच का दायरा नहीं |
| 12 | Project `nasven` (GCP) का budget | **खुला** | GCP; दायरा नहीं। (Catalyst budget की सीमाएँ खंड 1.5 में) |
| 13 | PRs/issues की live स्थिति | **खुला** | दायरा नहीं |
| 14 | Deep Report का render समय और RAM | **खुला** | दायरा नहीं (P3 benchmark) |
| 15 | Heavy-worker का स्थान और VPS स्थिति | **खुला** | दायरा नहीं |
| 16 | QuickML server-to-server OAuth का scope/flow | **बंद (docs से); खाते पर अपरीक्षित** | Self Client, refresh token, 1 घंटे का access token; scope `QuickML.deployment.READ` (inference) और `QuickML.fullaccess.*` (प्रबंधन) ([OAuth](https://docs.catalyst.zoho.com/en/api/oauth2/), [endpoint docs](https://docs.catalyst.zoho.com/en/quickml/help/endpoints/llm-serving-endpoint/))। असली परीक्षण के लिए Self Client चाहिए |
| 17 | `CLOUDFLARE_AI_MODEL` और Workers AI की असली कॉल | **खुला** | दायरा नहीं |
| 18 | PR template के `API compatibility` वर्ग में P6 का वर्गीकरण | **खुला** | Repo का निर्णय; दायरा नहीं |

**इस जाँच से निकले नए खुले बिंदु (क्रमांक 19 से):**

19. Credits की राशि, शुरू/समाप्ति की तारीख, और कौन-सी सेवाओं पर लागू (संस्थापक का कथन: ₹1 लाख तक, 8 माह; Credits Info से पुष्टि चाहिए)। Docs के $250 (6 माह) से संबंध।
20. "600 का plan" की इकाई और अर्थ।
21. Reasoning tokens output में गिने जाते हैं या नहीं।
22. QuickML की rate/token सीमाएँ (RPM/TPM)।
23. क्या Catalyst credits Development environment के उपयोग और $5 न्यूनतम बिल पर भी लगते हैं।
24. AppSail में सतत traffic पर instance का वास्तविक चलने का समय (24x7 की गणना ऊपरी अनुमान है)।

## 8. पूर्णता का प्रमाण (/health से आगे), चरण-वार

| चरण | प्रमाण |
|---|---|
| P0 | नामित tests के नाम और उनका पास होना; जाली-दावे (forged superadmin) वाला negative test |
| P1 | `grep` में "Cloud Run is not used" / "AppSail banned" superseded चिह्न के बिना कहीं नहीं; link/संदर्भ जाँच; सुरक्षा-द्वार (खंड 6.1) और platform-routing कसौटी (खंड 1.2) के प्रस्ताव पर संस्थापक approval दर्ज; `rules/28`, `rules/02` में विस्तार और PR template में security checklist |
| P2 | attach-स्थिति सूची; Zoho sandbox checkout + webhook replay; Gemini adapter capability = AVAILABLE और 1 असली कॉल (synthetic prompt) |
| P3 | paid test user से हिंदी Deep Report से owner-only download तक end-to-end; duplicate dispatch से एक ही PDF; worker बीच में मारने पर retry या FAILED, दोहरा debit नहीं; दूसरे user का download अस्वीकृत; benchmark तालिका |
| P4 | खंड 6.1 के gate की PR-टिप्पणी (IAM/WIF अंतर सहित); 24 घंटे के logs में tick गिनती; duplicate tick से दोहरी प्रोसेसिंग नहीं; overdue alert परीक्षण |
| P5 | eval रिपोर्ट; console से प्रति 1,000 कॉल लागत; p95 latency |
| P6 | flag off = पहले जैसा व्यवहार (test); flag on = असली कॉल और usage row; cap लगने पर fallback; "catalyst" नाम से कभी canned text नहीं |
| P7 | Production environment approval दर्ज; managed runtime पर SDK कॉल सफल; token के बिना gateway 401; सीमा से बड़ा 413; 30 s बजट का सम्मान; cold-start p95 मापा हुआ |
| P8 | error rate, latency, लागत, rollback drill |
| P9 | हर उप-कार्य की अपनी योजना में परिभाषित |

## अगला एक कदम

**P4 (Cloud Scheduler tick और reconcile) P3 (#977) के ऊपर stacked।** P0 (#976) और P3 (#977) की security review लंबित है; उनके merge से पहले Cloud पर कुछ लागू नहीं होगा। P1 (rules/docs, खंड 6.1 का सुरक्षा-द्वार प्रस्ताव सहित) और P2 सूची में बने हैं। समानांतर में संस्थापक Catalyst login/token (खंड 2) और खंड 7.2 के उत्तर तैयार करे, ताकि P1 के बाद P5 तुरंत शुरू हो सके।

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
- https://catalyst.zoho.com/free-tier/
- https://docs.catalyst.zoho.com/en/deployment-and-billing/billing/pay-as-you-go-model/
- https://docs.catalyst.zoho.com/en/deployment-and-billing/billing/avail-250-credit/
- https://docs.catalyst.zoho.com/en/cli/v1/working-with-tokens/introduction/
- https://docs.catalyst.zoho.com/en/serverless/help/appsail/appsail-basics/
- https://docs.catalyst.zoho.com/en/serverless/help/functions/
- https://docs.catalyst.zoho.com/en/api/oauth2/
- https://www.zoho.com/gdpr.html
- https://cloud.google.com/run/pricing (Cloud Run की दरें)
- https://cloud.google.com/scheduler/pricing (Cloud Scheduler: प्रति billing account 3 job मुफ़्त, उसके बाद $0.10 प्रति job प्रति 31 दिन)
- https://cloud.google.com/tasks/pricing (Cloud Tasks: हर महीने पहले 1,000,000 billable operations मुफ़्त, उसके बाद $0.40 प्रति million)
- Repo: `backend/services/core-api/src/modules/ai/adapters/catalyst.adapter.ts`, `backend/services/core-api/src/modules/payments/zoho.client.ts:28-36`, `infrastructure/pilots/lesson/quickml-india.mjs`, `infrastructure/gcp/README.md`, `plan/stateless-compute.md`, हैंडऑफ़ `03-vps-migration-service-map.md` §12 और §7 ("एक कार्य एक ही platform"), हैंडऑफ़ `nasven-system-master-handoff.md` §14 (Rule lifecycle), `rules/02-security.md`, `rules/24-github-actions-secrets-mandatory.md`, `rules/28-security-gates.md`, `.github/workflows/workflow-policy.yml`, `backend/scripts/ci/workflow_policy.py`, `.github/workflows/secret-scan.yml`, `.github/dependabot.yml`, संस्थापक का निर्देश (platform-routing और सुरक्षा)

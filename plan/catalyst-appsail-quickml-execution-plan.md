# Catalyst AppSail और QuickML: क्रियान्वयन योजना

- तारीख: 2027-01-01; अद्यतन 2027-01-02 (स्वतंत्र समीक्षा के बाद)
- स्थिति: **PLANNED** (केवल योजना। इस दस्तावेज़ को कोई deploy, नियम-परिवर्तन या खर्च करने का अधिकार नहीं है।)
- आधार: `main` at `184abce0`, read-only `gcloud` जाँच (NASVEN का Google Cloud project), Catalyst के आधिकारिक दस्तावेज़ और repo की फ़ाइलें; Catalyst खाते की read-only जाँच (2027-01-02, NASVEN project; कुछ बनाया या बदला नहीं) और संस्थापक का credits-कथन (खंड 1.5)।
- **सहायक फ़ाइल:** तथ्य, लागत, credits, CLI token, QuickML eval, fail-closed नियम और pilot का cost cap [catalyst-quickml-cost-and-eval.md](catalyst-quickml-cost-and-eval.md) में हैं। नीचे के खंड 1.1, 1.4, 1.5, 2 और 3 वहाँ हैं (संख्याएँ वही); खंड 4 से 6 वहाँ नए हैं।
- **स्रोत-नोट:** संस्थापक के handoff दस्तावेज़ (`03-vps-migration-service-map.md`, `nasven-system-master-handoff.md`) repo में नहीं हैं। जहाँ "handoff" या "हैंडऑफ़" लिखा है, वह संस्थापक से मिला **असत्यापित** संदर्भ है। Repo में सत्यापित स्रोत `infrastructure/SERVICE-MAP.md` है, जो PR #979 में है और अभी `main` में नहीं।
- लेबल: **सत्यापित** = repo/gcloud/आधिकारिक दस्तावेज़ से पढ़ा गया। **गणना** = प्रकाशित दरों पर अंकगणित, मान्यता सहित। **अनुमान** = मान्यता (assumption)। **UNVERIFIED** = अभी पुष्टि नहीं, जब तक मापा न जाए इसे तथ्य न मानें।

## 0. संस्थापक के निर्णय और सीमाएँ

**संस्थापक का अनुरोध:** Zoho Catalyst के AppSail और QuickML का उपयोग किया जाए। AI के लिए QuickML पर अपना मॉडल/कार्य चले। जो कार्य AppSail पर सस्ते और सुरक्षित चल सकता है वह वहाँ जाए, बाक़ी वहीं जहाँ सही बैठे।

**इस योजना का उत्तर (प्रस्ताव, संस्थापक approval के बाद लागू):** संस्थापक के निर्णय के अनुसार Cloud Run पर Core API और भारी कार्य; AppSail पर बाक़ी Python/Node कार्य जिनमें load हो सकता है पर हर request का समय कम है (खंड 0.2)। AppSail का पहला उम्मीदवार सीमित QuickML gateway है (P5 का प्रमाण उसे चुने तो); अन्य उम्मीदवार खंड 1.2 की कसौटी और मापन पर ही जाएँगे। QuickML का उपयोग पहले सीमित और मापे हुए AI कार्यों पर, फिर प्रमाण के आधार पर विस्तार।

**स्थिर नियम:**

1. **Feature freeze का अपवाद:** संस्थापक के handoff के अनुसार (repo में नहीं, असत्यापित) नया AI कार्य संस्थापक के स्पष्ट निर्णय पर ही खुलता है। संस्थापक ने यह निर्णय इसी अनुरोध में दिया है। इसे P1 में दिनांक सहित दर्ज किया जाएगा (2027-01-01 का निर्णय)। राजस्व-मार्ग (P0 से P4, P8) QuickML से देरी में नहीं पड़ेगा।
2. **Merge केवल संस्थापक करेगा।** एजेंट push/PR खोल सकता है, merge नहीं।
3. **Approval सूची** (बिना इनके आगे नहीं बढ़ना): Cloud Tasks API चालू करना (P3); `production` environment पर deploy (P2, P3, P4, P6, P7, P8); P6 का feature flag ON करना; P5 में QuickML के लिए Self Client बनाना (scope `QuickML.fullaccess.READ`, `QuickML.deployment.READ`); P7 में Catalyst Production environment और service बनाना और CI token जारी करना; नियम-संशोधन (P1); Catalyst खर्च-सीमा और QuickML endpoint बनाना (P5); असली ग्राहक-डेटा QuickML को भेजना (डिफ़ॉल्ट: नहीं)।
4. **कोई secret नहीं:** इस दस्तावेज़ में, chat में या logs में कोई token/key/मान नहीं। केवल नाम लिखे जाते हैं।
5. **Constitution §2.4 (रुको और बताओ):** जो नियम इस निर्णय से टकराते हैं (खंड 6) उन्हें PR से, संस्थापक approval के साथ, बदले बिना AppSail का कोई production उपयोग नहीं होगा।
6. **Portability (Constitution §1.1) बनी रहेगी:** Catalyst पर जाने वाला कोड साधारण container/Node app रहेगा जो Cloud Run/VPS पर भी चले। हर Catalyst-विशिष्ट कॉल adapter के पीछे होगी और Gemini/deterministic fallback रहेगा।
7. **एक कार्य, एक platform:** वही कार्य Cloudflare, Google, AWS और Catalyst में दोहराया नहीं जाएगा।

## 0.1 स्थिति-अद्यतन (2027-01-02; स्रोत: खुले PR और उन पर स्वतंत्र समीक्षा-टिप्पणियाँ)

"Proposed" = कोड/दस्तावेज़ का PR खुला है, `main` में नहीं; Built या Live नहीं। इस तालिका में कुछ भी Cloud पर लागू नहीं है।

| चरण | PR और स्थिति | टिप्पणी |
|---|---|---|
| P0 (paid report सुरक्षा) | #976, Proposed | स्वतंत्र समीक्षा की findings पर सुधार चल रहे हैं; merge नहीं |
| P1 (rules/docs) | #979, Proposed | सुरक्षा-द्वार और `infrastructure/SERVICE-MAP.md` यहाँ हैं; खंड 4 में P1 को छोटे PR में बाँटने का प्रस्ताव |
| **PR-Q (Catalyst adapter fail-closed)** | अलग branch पर तैयार, PR नहीं खुला | **P2 की पूर्व-शर्त।** खंड 4 और सहायक फ़ाइल का खंड 6 |
| P2 (जुड़े न हुए secrets का attach) | शुरू नहीं | `production` deploy approval और PR-Q merge के बाद |
| P3 (heavy-worker + Cloud Tasks dispatch) | #977, Proposed | स्वतंत्र समीक्षा की findings पर सुधार चल रहे हैं; merge नहीं |
| P4 (Cloud Scheduler tick और reconcile) | #978, Proposed, P3 के ऊपर stacked | scheduler auth का कोड यहीं है; #977 merge होने तक stacked |

- जब तक #976, #977 और #978 की findings बंद होकर merge नहीं हो जातीं, Cloud पर कोई बदलाव नहीं होगा: Cloud Tasks API चालू करना, bootstrap apply, Scheduler job बनाना और `production` deploy सब इसके बाद (संस्थापक approval के साथ)। Live Google Cloud IAM का कोई बदलाव पहले अलग before/after diff और अलग approval माँगता है (खंड 6.1, gate 5)।
- इस दस्तावेज़ में किसी PR की review के नतीजे का अनुमान नहीं लिखा गया है।

## 0.2 Platform-routing नियम (संस्थापक का निर्णय; स्रोत: संस्थापक का कथन)

संस्थापक के शब्दों का सार: Cloud Run Core API के लिए और भारी workload के लिए है। बाक़ी जिन कार्यों में Python या Node.js चाहिए और load हो सकता है पर हर request का समय कम है, उन्हें AppSail पर रखा जा सकता है। बाक़ी विचार योजना बनाने वाले पर छोड़ा गया, और आगे का काम जारी रखने की अनुमति दी गई।

| Platform | क्या चलेगा | पहचान |
|---|---|---|
| **Cloud Run** | Core API; भारी कार्य (PDF/OCR/import, लंबे कार्य, Cowork जैसी लंबी या streaming सेवा, migration/backup Job) | लंबा समय, अधिक memory, streaming, state/checkpoint, 30 s से अधिक |
| **Catalyst AppSail** | बाक़ी Python/Node कार्य जिनमें load हो सकता है पर **हर request का समय कम** है: सीमित QuickML gateway, और छोटे-तेज़ integration/formatter जैसे कार्य जो खंड 1.2 की कसौटी पर खरे उतरें | AppSail सीमाएँ (खंड 1.1): 30 s प्रति request, 2048 MB memory, 100 concurrent प्रति instance, अधिकतम 5 instances |

- इससे पहले की "AppSail केवल एक gateway" वाली सख्त भाषा ढीली की गई है: AppSail अब कसौटी पर खरे **कई** कार्यों के लिए खुला है, पर हर कार्य को खंड 1.2 की कसौटी, मापे हुए परीक्षण और अपने security gate (खंड 6.1) से गुज़रना होगा। "सबकुछ AppSail पर" या "कसौटी के बिना AppSail पर" नहीं।
- **जो कायम है:** service-map का "एक कार्य एक ही platform" ("एक कार्य Google, Catalyst और AWS तीनों पर नहीं चलेगा") और "Core API: Cloud Run"। स्रोत: #979 का `infrastructure/SERVICE-MAP.md` (merge नहीं हुआ) और संस्थापक का handoff (repo में नहीं)। कोई कार्य AppSail पर जाए तो वह Core से **हटेगा**, दोहराया नहीं जाएगा।
- **Approval:** AppSail के लिए Catalyst **Production environment बनाना** संस्थापक approval का कदम बना रहता है (खाते में अभी केवल Development है, खंड 1.1)। Credits: ₹1 लाख तक, 8 माह, तारीखें और लागू सेवाएँ अनसत्यापित (खंड 1.5)। "Credits की चिंता नहीं" से कसौटी या सुरक्षा ढीली नहीं होती।
- **Portability (खंड 0, नियम 6) बनी रहती है:** AppSail कोड साधारण Node/Python app रहे जो Cloud Run/VPS पर भी चल सके।

## 1. निर्णय-तालिका

"Cloud Run न्यूनतम 0 instance" पर idle खर्च शून्य है (गणना, खंड 1.4)। इसलिए AppSail का Core या worker के लिए कोई **सिद्ध** लागत-लाभ आज नहीं है। Catalyst की दरें अब पढ़ी गई हैं (खंड 1.1): AppSail का बिल instance के चलने के समय पर है, request गिनती पर नहीं, और 24x7 एक instance लगभग $7 से $28 प्रति माह पड़ता है (गणना, खंड 1.4)। इसलिए पुरानी "AppSail सस्ता" धारणा सही की गई: AppSail केवल छिटपुट और छोटे कार्य के लिए सस्ता है, सतत traffic के लिए नहीं। AppSail के संभावित लाभ दो: Catalyst credits (संस्थापक का कथन: ₹1 लाख तक, केवल 8 महीने; राशि और तारीखें अनसत्यापित, खंड 1.5) और 900 GB-मिनट का मासिक free tier, तथा QuickML/Zoho के साथ एक ही नेटवर्क में होना।

| घटक | निर्णय (Cloud Run / AppSail / QuickML / अन्य) | कारण | लागत अनुमान और स्थिति | जोखिम | rollback |
|---|---|---|---|---|---|
| Core API | **Cloud Run (यथावत)** | परीक्षित (WIF, Secret Manager, digest deploy, smoke, auto rollback); timeout 300 s बनाम AppSail 30 s; SSE और लंबी कॉल; Neon pool बजट; दूसरी प्रति = दोहराव | गणना: min 0 पर idle $0; min 1 (1 vCPU, 1 GiB) पर लगभग $12.96 प्रति माह idle, free tier और active समय से पहले। AppSail: 24x7 एक instance 512 MB पर लगभग $28 प्रति माह (गणना, खंड 1.4) | AppSail पर 30 s सीमा और 5 instance सीमा से टूटना (इसीलिए नहीं जा रहा) | लागू नहीं (कोई बदलाव नहीं) |
| Heavy-worker / Deep Report PDF | **Cloud Run private service** (संस्थापक का निर्णय: भारी कार्य Cloud Run पर, खंड 0.2)। AppSail पर नहीं | WeasyPrint + fonts + R2 + callback; render समय और RAM अभी UNMEASURED। P3 का benchmark लागत और सीमाएँ मापने के लिए है; AppSail पर ले जाने के लिए नहीं। दोनों पर कभी नहीं | गणना: एक PDF लगभग $0.0012 (खंड 1.4), 20 s मान्यता पर। Hindi fonts, RAM/समय (P3 benchmark); (संदर्भ: AppSail की 2048 MB और 30 s सीमाएँ इस कार्य के लिए वैसे भी तंग होतीं) | `PYTHON_WORKER_URL` खाली करना (job सुरक्षित FAILED) या Cloud Tasks queue pause |
| Async dispatch | **Cloud Tasks** (API चालू करने के लिए संस्थापक approval) | Cloud Run के request-based billing में response के बाद CPU throttle होती है, इसलिए FastAPI `BackgroundTasks` अविश्वसनीय; Tasks + synchronous execution ही repo-डिज़ाइन में चलता है | गणना: पहले 1,000,000 operations प्रति माह free; उसके बाद $0.40 प्रति 1M operations। कुछ हज़ार tasks = $0 | approval न मिले तो महँगा विकल्प | queue pause; विकल्प: CPU-always worker (instance billing, महँगा) |
| Scheduler tick | **Cloud Scheduler, 1 job**, OIDC से `POST /api/v1/system/internal/cron/outbox-tick` (route का `/api/v1/system` prefix `index.ts:179` से; app-level Google OIDC सत्यापन के बिना नहीं, खंड P4) | in-process `setInterval` min 0 पर container जगा नहीं सकता। Catalyst Cron इंटरनेट से Core को बुलाता, यानी दूसरा platform उसी कार्य के लिए | गणना: प्रति billing account 3 job free, इसलिए $0 | duplicate tick (lease परीक्षण से) | job pause |
| Schema migration, backup | **Cloud Run Job** | run-to-completion; AppSail 30 s नहीं झेलता | गणना: Jobs instance-based दर (vCPU 0.000018, memory 0.000002 प्रति सेकंड), न्यूनतम 1 मिनट बिल | लंबा job, DB lock | पिछला schema/backup से restore (runbook अभी मौजूद नहीं: `infrastructure/gcp/README.md:169` में migration Cloud Run Job "अभी बाकी" है; runbook P3/P4 से पहले बनाना होगा) |
| Cowork LangGraph | **Cloud Run private service** | लंबा, streaming, stateful; AppSail 30 s काट देगा | अनुमान: अभी अमापा | state/checkpoint की निरंतरता | Oracle host (rollback window तक) |
| Vishtuti | **Parked** (Oracle पर, निर्णय तक) | अपनी model फ़ाइलें हैं; QuickML पर serve नहीं होतीं | अभी कोई नया खर्च नहीं | model फ़ाइलों का स्थान | यथावत |
| Gemini/Vertex | **मुख्य inference + fallback + dataset/fine-tune (#950)** | Vertex पर fine-tune प्रलेखित है; QuickML के docs में LLM fine-tune का कोई तरीका नहीं (खंड 1.1)। क्रेडिट लगभग मार्च 2027 तक। चालू करने के लिए `GEMINI_API_KEY` attach (P2) | Google credits; प्रति-कॉल दर इस योजना में नहीं मापी गई | credits समाप्ति | provider chain में अगला adapter |
| QuickML LLM/RAG | **QuickML (मापन के बाद, सीमित कार्य)**: क्रम = support reply सुझाव, lead scoring सारांश, रिपोर्ट-पाठ मसौदा (गैर-महत्वपूर्ण), फिर NASVEN के अपने सार्वजनिक/गैर-व्यक्तिगत दस्तावेज़ और कंपनी-स्वामित्व के Jyotish संदर्भ ग्रंथों पर RAG। असली उपयोगकर्ता का जन्म-डेटा नहीं (DPA/retention सत्यापन तक) | संस्थापक अपना AI QuickML पर चाहते हैं; IN DC में LLM Serving, RAG, KB उपलब्ध (पेज का IN कॉलम)। मूल्य token-आधारित है, प्रति-कॉल नहीं | LLM input $0.20 और output $0.40 प्रति 10 लाख tokens; मुफ़्त 10 लाख input और 5 लाख output tokens प्रति माह; सीमा पार करने पर कम से कम $5 प्रति माह प्रति project (खंड 1.1; गणना खंड 1.4) | Hindi/Jyotish गुणवत्ता UNVERIFIED; retention अवधि अप्रकाशित | डिफ़ॉल्ट OFF: PR-Q से adapter fail-closed, फिर flag `AI_QUICKML_ENABLED=false` और कोड का hard cap (सहायक फ़ाइल खंड 4 और 5); Gemini fallback |
| QuickML पहुँच-पद्धति | **P5 में तय होगी:** (A) Core सीधे QuickML REST को OAuth से बुलाए (मौजूदा `quickml-india.mjs`), या (B) Catalyst के भीतर छोटा AppSail "QuickML gateway" (`POST /v1/infer`, bearer token), जिसमें SDK चाहिए तो Node/Python **managed runtime** अनिवार्य (custom container में SDK नहीं) और Production environment चाहिए। चुनाव प्रमाण से, बराबर हो तो A | AppSail यहीं स्वाभाविक बैठता है: छोटा, stateless, Zoho-native, 30 s से कम। B में Zoho refresh token GCP से बाहर रहता है | A: कोई अतिरिक्त सेवा नहीं। B: AppSail खर्च छिटपुट उपयोग पर free tier के भीतर, सतत पर लगभग $7 से $28 प्रति माह प्रति instance (गणना, खंड 1.4) | B में Production environment अभी नहीं बना (खंड 1.1); B में 30 s सीमा (इसलिए `max_tokens` सीमित, p95 लगभग 20 s से कम चाहिए), एक hop अधिक | flag बंद; gateway बंद |
| Formatter (`formatter.mjs`) | **अभी Core/Cowork के भीतर in-process (यह कसौटी की विफलता नहीं, लाभ-शून्यता है)** | शुद्ध string transform जो पहले से Core/Cowork के भीतर चल रहा है; remote service बनाने से network hop, auth और खर्च बढ़ता है, और कोई सिद्ध लाभ नहीं। संस्थापक के नए निर्णय के बाद यह पंक्ति "Retire" की जगह "AppSail उम्मीदवार, पर अभी लाभ सिद्ध नहीं" मानी जाए; कोई औचित्य (जैसे अलग स्केल या Zoho-निकटता) मापकर दिखे तभी खंड 1.2 से गुज़रे | $0 | कोई नहीं | लागू नहीं |
| Zoho Books/Mail/Projects OAuth | **अभी Core में यथावत।** बाद में (P9, पहली बिक्री के बाद) Catalyst Connections + AppSail/Functions का मूल्यांकन | Catalyst Connections Zoho tokens स्वयं सँभालता है, पर PR #943 चल रहा है (संस्थापक के handoff के अनुसार (असत्यापित), UNVERIFIED), अभी migration जोखिम | UNVERIFIED | जल्दबाज़ी में migration | यथावत |
| Zoho Payments / Razorpay | **Core (Cloud Run)** | भुगतान entitlement लॉजिक के साथ ही रहना चाहिए। attach-अंतर P2 में ठीक होगा | गेटवे शुल्क | Zoho Payments के 5 मान अभी attach नहीं (खंड 5) | पिछला revision `nasven-core-api-00002-fcs` |
| Catalyst Job Scheduling/Cron/Signals/Stratus | **Parked** | कोई आवश्यकता नहीं | शून्य | लागू नहीं | लागू नहीं |
| SmartBrowz PDF | **उपयोग नहीं** | WeasyPrint worker से दोहराव (एक कार्य, एक platform); Hindi font fidelity जोखिम। केवल तब मूल्यांकन जब worker benchmark विफल हो | UNVERIFIED | Hindi fonts | लागू नहीं |
| LiveKit / telephony / scraper | **संस्थापक के handoff के अनुसार (असत्यापित) यथावत:** LiveKit Cloud या स्थगन; telephony स्थगन; scraper अलग Cloud Run Job | UDP/लंबी चलने वाली; serverless HTTP के लिए नहीं | अभी अमापा | लागू नहीं | स्थगन |

### 1.1 सत्यापित AppSail सीमाएँ और QuickML क्षमताएँ

AppSail की सीमाएँ, मूल्य-व्यवहार, QuickML की क्षमताएँ और मूल्य-तालिका [catalyst-quickml-cost-and-eval.md](catalyst-quickml-cost-and-eval.md) के खंड 1.1 में हैं (सामग्री वही, केवल फ़ाइल बदली)।

### 1.2 AppSail पर क्या जाएगा: कसौटी और कार्य-वार निर्णय (service-map §12 के टकराव का उत्तर)

संस्थापक के handoff की service-map (§12, repo में नहीं) की AppSail पंक्ति कहती है "केवल <30s deterministic formatter/Zoho integration"। संस्थापक के निर्णय (खंड 0.2) के बाद इस योजना का संशोधित उत्तर: AppSail उन सभी कार्यों के लिए खुला है जो नीचे की **कसौटी** पर खरे उतरें और जिनका मापा हुआ परीक्षण हो चुका हो। कसौटी हर कार्य पर अलग से लगेगी।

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
| LiveKit/telephony/media | संस्थापक के handoff के अनुसार (असत्यापित) (LiveKit Cloud या स्थगन) | UDP, कसौटी 4 पर विफल |
| **QuickML gateway** (पद्धति B) | **AppSail उम्मीदवार** (P5 का प्रमाण चुने तो) | कसौटी अमापा; managed runtime, Production environment के बाद, payload 16 KB, timeout 25 s से कम, prompts का logging नहीं |
| **छोटे Node/Python integration/formatter endpoints** | **संभावित उम्मीदवार, कोई नाम तय नहीं** | जो आज Core के भीतर हैं और कसौटी 1 से 5 पर खरे दिखें। पहचान और माप अभी नहीं हुआ (अमापा)। पहचान एक अलग audit से होगी, जिसका कोई नतीजा इस योजना में नहीं है |
| Zoho Books/Mail/Projects OAuth | अभी Core में; P9 में Connections के साथ मूल्यांकन | refresh-token स्वामित्व का निर्णय बाक़ी (खंड 1 की तालिका) |

- **जाएगा (शर्तों सहित):** सभी 9 कसौटी पर खरा कार्य। पहला उम्मीदवार QuickML gateway (पद्धति B), Node/Python managed runtime में (SDK के लिए), Production environment बनने के बाद (संस्थापक approval)।
- **नहीं जाएगा:** Core API, भारी कार्य (PDF/OCR/import, worker), Cowork LangGraph, migration/backup, scraper, media/telephony, Scheduler tick, और कोई भी कार्य जो कसौटी पर खरा सिद्ध न हुआ हो।
- **Zoho integrations (Books/Mail/Projects):** अभी Core में; P9 में Connections के साथ मूल्यांकन।
- इस प्रकार §12 की "formatter/Zoho integration" वाली अनुमति अब "कसौटी-आधारित उम्मीदवार सूची (QuickML gateway पहला, छोटे integration/formatter endpoints संभावित) + भविष्य का Zoho integration मूल्यांकन" बनती है। यह परिवर्तन संस्थापक approval के बाद P1 में service-map में दर्ज होगा।

### 1.3 service-map §12 की प्रस्तावित पंक्तियाँ (11 कॉलम, वही शैली)

स्थिति का अर्थ #979 के `infrastructure/SERVICE-MAP.md` के अनुसार (Planned/Parked; Live का दावा नहीं)। Cloud Run Worker, Cloud Tasks, Cloud Scheduler की पंक्तियाँ संस्थापक के handoff की हैं (repo में नहीं), यहाँ evidence अद्यतन के साथ दोहराई गई हैं। इन सेवाओं का कोड-स्तर स्थिति-लेबल **Proposed** है (PR खुले, `main` में नहीं), Built या Live नहीं।

| Platform | Service | वर्तमान उपयोग | लक्ष्य उपयोग | Owner | Allowed work | Prohibited/duplicate work | Data/secret सीमा | लागत/credit स्रोत | स्थिति | प्रमाण |
|---|---|---|---|---|---|---|---|---|---|---|
| Zoho Catalyst | QuickML LLM/RAG/KB | `catalyst.adapter.ts` canned/simulated (PR-Q उसे fail-closed करता है); pilot offline | P5 में मापन, P6 में flag के पीछे सीमित कार्य, केवल eval + hard cap + संस्थापक के flag-approval के बाद | AI | Bounded LLM/RAG, citations, timeout 20 s | Cowork orchestration, payment, DB, असली PII (DPA तक) | India DC पुष्टि, dedicated OAuth scope, retention जाँच, `AI_QUICKML_ENABLED` | Catalyst credits (संस्थापक का कथन: ₹1 लाख तक, 8 माह; तारीखें अनसत्यापित, खंड 1.5); token-दर खंड 1.1; कोड का मासिक hard cap | Planned | खंड 1.1, `quickml-india.mjs`, P5 eval रिपोर्ट (भविष्य) |
| Zoho Catalyst | AppSail | कोई नहीं (केवल formatter rehearsal, जो production उपयोग नहीं) | कसौटी-आधारित (खंड 1.2): पहला उम्मीदवार QuickML gateway (पद्धति B), managed runtime में, Production environment के बाद; अन्य छोटे-तेज़ Node/Python endpoints हर एक अलग approval और माप से | Integration | कसौटी 1 से 9 पर खरे कार्य; gateway: `POST /v1/infer`, payload 16 KB, 25 s से कम | Core API, भारी कार्य (PDF/OCR/import), agent, media, scraper, कसौटी पर अपरीक्षित कार्य | Dedicated CLI token (Rule 24 में पंजीकृत), bearer auth, prompts log नहीं | Catalyst credits; $0.0013 प्रति GB-मिनट, 900 GB-मिनट मुफ़्त | Planned/Parked | AppSail limits FAQ, P5 निर्णय |
| Zoho Catalyst | Job Scheduling/Job Pool | उपयोग प्रमाण नहीं | केवल Zoho-side job, यदि आवश्यक | Integration | Catalyst कार्य trigger | Core outbox का दोहराव | Dedicated credential | Catalyst credits | Parked | Catalyst docs |
| Zoho Catalyst | Signals | उपयोग प्रमाण नहीं | Zoho event, यदि आवश्यकता | Integration | Zoho event से bounded handler | Payment webhook दोहराव | Signature/idempotency | Catalyst credits | Parked | Catalyst docs |
| Zoho Catalyst | Stratus | उपयोग प्रमाण नहीं | स्वीकृत export/backup की दूसरी प्रति | Platform | Object copy | Primary private storage दोहराव | Private bucket, checksum | Catalyst credits | Parked | Catalyst docs |
| Google Cloud | Cloud Run Worker | Heavy-worker का live स्थान UNVERIFIED | Private PDF/OCR/import worker (`nasven-heavy-worker`) | Worker | Synchronous job, R2 output, callback, `jobId` से idempotent | Public API, Cowork graph | Internal IAM + worker secret | Google credits; गणना खंड 1.4 | Planned | Heavy-worker Dockerfile/`main.py`, P3 benchmark |
| Google Cloud | Cloud Tasks | API अभी चालू नहीं (सत्यापित) | Worker dispatch | Core | Durable queue, retry, rate limit | Scheduler का दोहराव | OIDC/IAM, payload में secret नहीं | पहले 1M operations free | Planned | `gcloud services` (read-only), P3 |
| Google Cloud | Cloud Scheduler | 0 jobs (सत्यापित) | 1 job: outbox tick | Core | Authenticated recurring trigger | Business logic | OIDC | 3 jobs free | Planned | `system.routes.ts:21`, P4 |

### 1.4 और 1.5 लागत, credits और बजट

लागत-गणना (खंड 1.4) और credits/बजट (खंड 1.5) [catalyst-quickml-cost-and-eval.md](catalyst-quickml-cost-and-eval.md) में हैं, साथ में पायलट का hard cost cap (खंड 4 वहीं)।

## 2. Catalyst SDK/CLI व्यवस्था

CLI install, token और CI deploy की व्यवस्था [catalyst-quickml-cost-and-eval.md](catalyst-quickml-cost-and-eval.md) के खंड 2 में है।

## 3. QuickML योजना

QuickML का eval, routing, fail-closed शर्तें और cost cap [catalyst-quickml-cost-and-eval.md](catalyst-quickml-cost-and-eval.md) के खंड 3 से 6 में हैं।

## 4. चरणबद्ध क्रम (P0 से P9)

हर चरण = एक PR, क्रम में। राजस्व-मार्ग: P0, P1, P2, P3, P4, P8। QuickML-मार्ग: P5, P6, P7, जो P1 (नियम-संशोधन) के बाद अलग branch पर समानांतर चलेगा और राजस्व-मार्ग को रोकेगा नहीं। संस्थापक के निर्देश का सम्मान करते हुए P5 को P2 के ठीक बाद अगली प्राथमिकता रखा गया है। P6 को Gemini fallback चाहिए, जो P2 में `GEMINI_API_KEY` attach होने के बाद ही AVAILABLE है, इसलिए P6 की शर्त P2 और P5 दोनों हैं। प्रामाणिक वाक्य: P5 P1 के बाद समानांतर शुरू हो सकता है; "P2 के ठीक बाद" केवल प्राथमिकता-क्रम है; P6 P2 और P5 दोनों पूरे होने से पहले शुरू नहीं होगा।

**क्रम में बदलाव (खंड 0.1):** P0 = #976, P1 = #979, P3 = #977 और P4 = #978 खुले हैं (Proposed), `main` में नहीं; चारों पर स्वतंत्र समीक्षा की findings बंद होनी हैं। **PR-Q (Catalyst adapter fail-closed) P2 से पहले** आता है। Cloud Tasks API चालू करना, bootstrap apply आदि केवल उन findings के बंद होने और merge के बाद, और live IAM बदलाव पहले अलग before/after diff और approval के साथ। हर चरण पर खंड 6.1 के सुरक्षा-द्वार लागू हैं।

```mermaid
flowchart LR
  P0[P0 paid report security] --> P1[P1 governance docs]
  P1 --> PQ[PR-Q adapter fail-closed]
  PQ --> P2[P2 secrets attach]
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

ASCII रूप: `P0 -> P1 -> PR-Q -> P2 -> P3 -> P4 -> P8` (राजस्व); `P1 -> P5 -> P6 (-> P7 यदि पद्धति B)`, साथ में `P2 -> P6` (QuickML); `P8 -> P9`।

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

- **स्थिति:** PR #979 (Proposed) में `infrastructure/SERVICE-MAP.md`, Rule 28 का सुरक्षा-द्वार खंड और PR template है। स्वतंत्र समीक्षा (Rule 08 §2.3: अधिकतम 400 पंक्ति और 8 फ़ाइल प्रति PR) के अनुसार P1 **क्रमिक, केंद्रित docs PR** में बँटे, हर एक अधिकतम 8 फ़ाइल:
  - **P1a, नियम-वाक्य:** `rules/00-SAMVIDHAN.md` §1.2, `rules/03-infrastructure-vps.md`, `rules/05-deployment.md`, `rules/18-runtime-portability.md`, `AI_INSTRUCTIONS.md` में "Cloud Run is not used" और AppSail-प्रतिबंध पर "Superseded" चिह्न (पुराना वाक्य मिटाए बिना); Portability (`rules/00` §1.1) यथावत।
  - **P1b, secret/security नियम:** `rules/24` (secret store का एक authoritative स्वामी) और `rules/02-security.md`, `rules/28-security-gates.md` का विस्तार (खंड 6.1)।
  - **P1c, नक्शा और स्थिति:** `infrastructure/SERVICE-MAP.md` (स्थान तय: #979 ने यही चुना है), `infrastructure/DEPLOYMENT-PORTABILITY.md`, `infrastructure/cloud-run/README.md` (superseded चिह्न), `README.md:3,12`, `infrastructure/gcp/README.md` (स्थिति ईमानदार: Tested, production traffic नहीं), `backend/docs/ai-providers.md`, `.github/pull_request_template.md`।
  - यह विभाजन #979 के मौजूदा 14 फ़ाइल/417 पंक्ति को बाँटने का प्रस्ताव है; कौन-सा हिस्सा किस PR में जाए, #979 के स्वामी और संस्थापक तय करें। दायरा वही रहता है: संस्थापक के 2027-01-01 निर्णय की दिनांकित प्रविष्टि (feature freeze अपवाद), platform-routing नियम (खंड 0.2), सुरक्षा-द्वार (खंड 6.1)।
- **Tests:** docs-only; `grep` जाँच और लिंक/संदर्भ जाँच।
- **Acceptance evidence:** `grep` में कोई "Cloud Run is not used" / "AppSail banned" superseded चिह्न के बिना न बचे।
- **Rollback:** PR revert।
- **लागत सीमा / kill switch:** $0।
- **संस्थापक approval:** हाँ, हर नियम-संशोधन पर। साथ में निर्णय: PR #960 (governance) और #969 (पहली योजना) का क्या हो, ताकि दो governance PR न रहें (P1 उन्हें supersede करे या वे rebase हों); उनकी स्थिति इस योजना में UNVERIFIED है।
- **PR शीर्षक सुझाव:** `docs(governance): <P1a/P1b/P1c का विषय>`; पहली पंक्ति `API compatibility: internal` और उसके सीधे बाद `Internal rationale: ...` (PR template)।

### P2: Infra config, secrets attach

- **पूर्व-शर्त (स्वतंत्र समीक्षा, P1):** **PR-Q merge हो चुका हो।** कारण: `core_api_runtime.py` (`render`, पंक्ति 119 से) हर protected secret को जिसका enabled version है अपने-आप attach करता है, और `CATALYST_AI_TOKEN` उस सूची में है; P2 का सामान्य re-deploy उसे भी attach कर देगा, जबकि PR-Q के बिना adapter token/project ID/AppSail port देखकर बनावटी उत्तर "AVAILABLE" दिखा सकता है (सहायक फ़ाइल खंड 4)। यह source से संभावित स्थिति है, live सक्रियता का दावा नहीं। Re-deploy से पहले `render` का dry-run भी देखें कि `CATALYST_AI_TOKEN` सूची में क्या दिखता है (केवल नाम)।
- **दायरा:** अनलग्न secrets attach करना (Gemini, और `zohoConfigured()` के पाँच मान: `ZOHO_PAYMENTS_ACCOUNT_ID`, `_API_KEY`, `_CLIENT_ID`, `_CLIENT_SECRET`, `_REFRESH_TOKEN`; `_SIGNING_KEY` उनमें नहीं है) `deploy-core-cloud-run.yml` दोबारा चलाकर; `ZOHO_PAYMENTS_ENV` सेट करना; केवल नाम/attach-स्थिति `gcloud run services describe` से जाँचना (मान कभी नहीं); Zoho Payments sandbox smoke।
- **फ़ाइलें:** अपेक्षित: `infrastructure/gcp/core-api-runtime.json` (variable `ZOHO_PAYMENTS_ENV`), कोई workflow परिवर्तन नहीं। (UNVERIFIED: क्या secret versions revision 00002 के बाद बनीं, जिससे वे attach नहीं हुईं; यदि हाँ तो केवल re-deploy काफ़ी।)
- **Tests:** webhook replay; sandbox checkout।
- **Acceptance evidence:** env-name सूची का diff (केवल नाम); Gemini adapter capability = AVAILABLE और 1 असली synthetic-prompt कॉल; **Catalyst capability = NOT_CONFIGURED और उसके कॉल शून्य** (attach के बाद भी); Zoho sandbox checkout।
- **Rollback:** पिछले revision `nasven-core-api-00002-fcs` पर traffic (कमांड `infrastructure/gcp/README.md` में)।
- **लागत सीमा / kill switch:** Gemini कॉल-खर्च Google credits से; kill = पिछला revision।
- **संस्थापक approval:** `production` environment पर deploy approval।
- **PR शीर्षक सुझाव:** `chore(infra): attach Gemini and Zoho Payments secrets to Core API`।

### P3: Private heavy-worker (Cloud Run) और dispatch

- **दायरा:** नई Cloud Run सेवा `nasven-heavy-worker` (private, min 0, concurrency 1 से 2, 2 vCPU/4 GiB का ट्रायल, `plan/stateless-compute.md` के अनुसार); Artifact Registry image; Core में `PYTHON_WORKER_URL` + ID-token auth; Cloud Tasks queue (`cloudtasks.googleapis.com` चालू करने हेतु approval); worker request के भीतर synchronous चलाए; `jobId` से idempotent; callback replay सुरक्षित (`worker-callback-replay.yml`); R2 private output। **Benchmark:** 20 synthetic हिंदी Deep Reports, p50/p95 समय, peak RAM, PDF आकार, लागत; इसी से लागत और सीमाएँ मापी जाएँगी (worker Cloud Run पर ही रहेगा, खंड 0.2)।
- **फ़ाइलें:** `backend/services/heavy-worker/` (`app/main.py`, Dockerfile), Core का `jobs.dispatcher.ts` और config, `infrastructure/gcp/` के संबंधित runtime/vars। (Workflow जोड़ने से पहले `backend/scripts/ci/workflow_policy.py` जाँचें।)
- **Tests:** duplicate dispatch से एक ही PDF; callback replay; worker बीच में मरे तो retry या FAILED, दोहरा debit नहीं।
- **Acceptance evidence:** खंड 8 (P3)।
- **Rollback / kill:** केवल `PYTHON_WORKER_URL` खाली करना पर्याप्त प्रमाण नहीं (स्वतंत्र समीक्षा)। P3 में स्पष्ट **dispatch-disabled flag** (नया dispatch बंद, jobs सुरक्षित FAILED), Cloud Tasks queue pause और **queue drain** (पहले से queued tasks का निपटान) का क्रम लिखा और परीक्षित हो, और साथ में paid-job लेखा: रुके हुए/FAILED paid job पर दोहरा debit या बिना डिलीवरी का debit नहीं, बिना debit के refund/retry का रास्ता। Tests: flag ON के बाद नया dispatch शून्य; queue में पड़े task का परिणाम एक ही बार; FAILED job पर debit-स्थिति का assertion।
- **लागत सीमा / kill switch:** max instances 3; Tasks की अधिकतम concurrent dispatch; मासिक budget alert (Google Cloud project के लिए बजट UNVERIFIED, P3 से पहले बनाना होगा); kill = ऊपर के दो।
- **संस्थापक approval:** Cloud Tasks API चालू करना (या महँगा CPU-always worker चुनना); `production` deploy।
- **PR शीर्षक सुझाव:** `feat(worker): private Cloud Run heavy-worker with Cloud Tasks dispatch`।

### P4: Scheduler

- **स्थिति:** PR #978 (Proposed), P3 (#977) के ऊपर stacked। #976, #977 और #978 की findings बंद होकर merge से पहले Cloud पर कुछ लागू नहीं होगा।
- **दायरा:** asia-south1 में 1 Cloud Scheduler job, OIDC से `POST /api/v1/system/internal/cron/outbox-tick` (system router `/api/v1/system` पर mount है, `index.ts:179`; route-local पथ `/internal/cron/outbox-tick` अकेला गलत है; job reconcile का पथ `/api/v1/jobs/internal/reconcile`, #978), अंतराल 1 मिनट (प्रस्ताव; लागत गणना में मुफ़्त), duplicate-tick/lease परीक्षण, overdue alert, और scheduler का reconcile (छूटे/अटके jobs का मिलान; विस्तृत दायरा P4 की अपनी योजना में तय होगा, यहाँ अनुमान नहीं लिखा)। Scheduler का service account केवल आवश्यक invoker role रखे (खंड 6.1 gate 5)।
- **Authentication gate (स्वतंत्र समीक्षा, P1):** आज `main` पर `cron.controller.ts` केवल `X-Internal-Secret` मानता है, इसलिए अकेला OIDC bearer 403 पाएगा। Scheduler job बनाने से **पहले** app-level सत्यापन merged हो: Google-signed OIDC (सटीक audience, issuer, expiry और समर्पित scheduler service account की पहचान) या संस्थापक द्वारा स्वीकृत स्पष्ट वैकल्पिक तरीका। PR #978 का `schedulerAuthMiddleware` यही है (Proposed, merge नहीं)। Cloud Run ingress अभी सबके लिए खुला है (खंड 5), इसलिए platform IAM को app-auth का प्रमाण न माना जाए।
- **फ़ाइलें:** `backend/services/core-api/src/modules/system/system.routes.ts` (endpoint मौजूद), `cron.controller.ts`, `scheduler-auth.middleware.ts` (#978), infra config/runbook; in-process timer बंद।
- **Tests:** duplicate tick से दोहरी प्रोसेसिंग नहीं; overdue alert परीक्षण। Negative: बिना credential, गलत service account, गलत audience, expired token पर 403/401; सही पहचान पर केवल एक tick; duplicate सुरक्षित; logs में कोई authorization मान नहीं।
- **Acceptance evidence:** 24 घंटे के logs में tick गिनती।
- **Rollback:** job pause।
- **लागत सीमा / kill switch:** 3 free jobs के भीतर ($0); kill = job pause।
- **संस्थापक approval:** `production` में job/IAM बदलाव, IAM/WIF का अंतर दिखाने के बाद (खंड 6.1)।
- **PR शीर्षक सुझाव:** `chore(infra): add Cloud Scheduler outbox tick job`।

### P5: QuickML spike और eval (production wiring नहीं)

- **दायरा:** eval-सेट और harness `infrastructure/pilots/quickml-eval/` (प्रस्तावित), `quickml-india.mjs` का विस्तार; केवल synthetic डेटा; रिपोर्ट `plan/` या `docs/` में; पद्धति A बनाम B तय करना; खंड 7.3 के खुले बिंदु भरना (खाते की मॉडल-सूची, retention, rate सीमा, reasoning tokens की गिनती, Hindi/Jyotish गुणवत्ता); load test, और support से rate सीमा पूछना।
- **पूर्व-शर्तें:** Catalyst login (खंड 2); संस्थापक द्वारा Self Client बनाना (scope `QuickML.fullaccess.READ`, `QuickML.deployment.READ`) या console से मॉडल-सूची देना; console में QuickML LLM endpoint(s) बनाना (endpoint बदलते नहीं, eval के लिए एक से अधिक); Credits Info की पुष्टि (खंड 1.5); खर्च-सीमा approval; Catalyst budget alert (हार्ड cap नहीं)।
- **फ़ाइलें:** `infrastructure/pilots/quickml-eval/` (नई), `infrastructure/pilots/lesson/quickml-india.mjs`।
- **Tests:** harness के unit tests (parser fail-closed); eval स्वयं। **असली QuickML कॉल से पहले** सहायक फ़ाइल खंड 5 का per-run अधिकतम request/token/₹, concurrency 1, शेष-राशि का worst-case preflight, timeout पर अज्ञात परिणाम खर्च में गिनना (auto-retry नहीं), stop-on-cap और durable ledger/kill switch, और उनके synthetic boundary tests। इनके बिना कोई असली QuickML कॉल नहीं (alert अपने-आप रोकता है, यह बिना account-विशिष्ट प्रमाण नहीं माना जाता)।
- **Acceptance evidence:** हस्ताक्षरित eval रिपोर्ट, console से मापी प्रति 1,000 कॉल लागत, p95 latency।
- **Rollback:** pilot फ़ाइलें हटाना; production में कुछ नहीं बदला।
- **लागत सीमा / kill switch:** सहायक फ़ाइल खंड 5 के code-स्तर hard cap (प्रस्ताव: मासिक ₹2,500, छत ₹12,500 से ऊपर कभी नहीं; राशि संस्थापक देगा, credits की राशि और तारीखें अनसत्यापित)। Budget alert केवल चेतावनी है, और Development का उपयोग भी बिल होता है; असली रोक कोड का cap।
- **संस्थापक approval:** endpoint बनाना, खर्च-सीमा, पास-सीमाएँ (प्रस्तावित 85/90 प्रतिशत), Jyotish समीक्षक का नाम।
- **PR शीर्षक सुझाव:** `feat(ai): add QuickML evaluation harness and pilot report`।

### P6: `catalyst.adapter.ts` को असली बनाना (flag डिफ़ॉल्ट OFF)

- **पूर्व-शर्त:** PR-Q merged; सहायक फ़ाइल खंड 4 की तीनों शर्तें (eval पास, hard cap और ledger merged, संस्थापक का flag-approval)। P6 **नकली उत्तर को ठीक करने का पहला स्थान नहीं है**: वह PR-Q में पहले होता है।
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

- Cowork Cloud Run पर; Zoho Connections का मूल्यांकन (पहली बिक्री के बाद); Vishtuti/LiveKit/telephony/scraper संस्थापक के handoff के अनुसार (असत्यापित)।
- **दायरा/फ़ाइलें/tests/evidence/rollback/लागत:** हर उप-कार्य के लिए अलग योजना और अलग approval, बिना उसके शुरू नहीं। लागत सीमा और kill switch उस समय की योजना में परिभाषित होंगे।
- **संस्थापक approval:** हर उप-कार्य पर।
- **PR शीर्षक सुझाव:** `chore(infra): <उप-कार्य>` या `docs(plan): <उप-कार्य>`।

## 5. Google Cloud के खुले बिंदु

**सत्यापित स्थिति** (read-only `gcloud`, NASVEN का Google Cloud project, 2027-01-01):

- Cloud Run में एक ही सेवा `nasven-core-api`, asia-south1, revision `nasven-core-api-00002-fcs` (2027-01-01T16:20:45Z), 1 vCPU / 1Gi, concurrency 20, timeout 300 s, max 4, ingress all। कोई Cloud Run job नहीं। Artifact Registry repo `nasven` है।
- Cloud Scheduler: **0 jobs**। Cloud Tasks API: **चालू नहीं** (2027-01-01 की read-only जाँच का स्नैपशॉट; इसके बाद दोबारा नहीं देखा, इसलिए आज की स्थिति UNVERIFIED)। चालू APIs: Run, Scheduler, Secret Manager, Artifact Registry, Logging, Monitoring, aiplatform, billingbudgets।
- **सेवा से जुड़े secrets (केवल नाम):** DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, MIGRATION_ADMIN_SECRET, PORTAL_ENCRYPTION_KEY, ADMIN_ALLOWED_IPS, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, OIDC_PRIVATE_KEY, INTERNAL_WORKER_SECRET, ADMIN_EMERGENCY_KEY, TURNSTILE_SECRET_KEY, SMTP_USER, SMTP_PASS, RAZORPAY_* (3), ASTROLOGY_RAZORPAY_* (3), ZOHO_PAYMENTS_WEBHOOK_SECRET, COWORK_GITHUB_CLIENT_ID/SECRET, COWORK_LANGGRAPH_SECRET, ZOHO_BOOKS_CLIENT_ID/SECRET, FIREBASE_SERVICE_ACCOUNT_JSON, CLOUDFLARE_API_TOKEN।
- **जुड़े नहीं, जबकि Secret Manager में हर एक का 1 ENABLED version है** (`versions list` से, कोई मान नहीं पढ़ा): `nasven-system-production-gemini-api-key`, `-catalyst-ai-token`, `-zoho-payments-api-key`, `-zoho-payments-account-id`, `-zoho-payments-client-id`, `-zoho-payments-refresh-token`, `-zoho-payments-signing-key`। **`-zoho-payments-client-secret` इस सूची में नहीं है** (नीचे का अंतर देखें)। साधारण env में नहीं: `PYTHON_WORKER_URL`, `ZOHO_PAYMENTS_ENV`, `CATALYST_PROJECT_ID`, `COWORK_LANGGRAPH_URL`, CRAWL4AI।
- **Zoho Payments का परिणाम:** `backend/services/core-api/src/modules/payments/zoho.client.ts:30-34` के `zohoConfigured()` को `ZOHO_PAYMENTS_ACCOUNT_ID`, `API_KEY`, `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN` पाँचों चाहिए; केवल webhook secret attach है, इसलिए Cloud Run पर Zoho checkout आज **नहीं बनेगा**। **Inventory का अंतर (स्वतंत्र समीक्षा):** ऊपर की सूची में इन पाँच में से चार (`account-id`, `api-key`, `client-id`, `refresh-token`) के secret हैं, `CLIENT_SECRET` का नहीं; `signing-key` `zohoConfigured()` का हिस्सा नहीं है (`core-api-runtime.json` में `ZOHO_PAYMENTS_CLIENT_SECRET` सूचीबद्ध है)। यानी "5 मान attach नहीं" से पहले की गिनती ग़लत थी: P2 से पहले Secret Manager में `client-secret` के अस्तित्व और enabled version की जाँच केवल नाम/status से हो, मान कभी नहीं पढ़ा जाए। `ZOHO_PAYMENTS_ENV` भी सेट नहीं (डिफ़ॉल्ट production)।
- **Gemini का परिणाम:** `gemini.adapter.ts:23` में उपलब्धता = `GEMINI_API_KEY` ग़ैर-ख़ाली। Attach नहीं, इसलिए Cloud Run पर Gemini **NOT_CONFIGURED**। Cloudflare Workers AI chain में पहला है। सत्यापित (`gcloud run services describe nasven-core-api`, केवल env नाम और प्रकार): `CLOUDFLARE_ACCOUNT_ID` plain variable के रूप में सेट है और `CLOUDFLARE_API_TOKEN` secret के रूप में attach है। UNVERIFIED केवल `CLOUDFLARE_AI_MODEL` और असली Workers AI कॉल की सफलता है। इसलिए Workers AI adapter की स्थिति: संभवतः configured, कॉल परीक्षित नहीं।
- **Catalyst adapter (सत्यापित):** `catalyst.adapter.ts` की `generateText` (`main` पर) canned string बनाती है, कहीं Catalyst नहीं बुलाया जाता। `isAvailable()` तब true है जब `CATALYST_PROJECT_ID` + `CATALYST_AI_TOKEN` सेट हों या `X_ZOHO_CATALYST_LISTEN_PORT` हो। `suggestReply` में confidence 0.92 और latency 25 हार्डकोडेड हैं। chain में चौथा है; नकली "catalyst" उत्तर असली जैसा दिख सकता है। **यह PR-Q में ठीक होता है (P2 से पहले), P6 में नहीं**: सहायक फ़ाइल खंड 4 और 6। `main` पर आज भी वही स्थिति है।
- **`PYTHON_WORKER_URL`:** डिफ़ॉल्ट `http://127.0.0.1:8000` (`core/config/env.ts:152`)। `jobs.dispatcher.ts` `/internal/jobs/dispatch` पर `X-Internal-Secret` के साथ POST करता है, 3 प्रयास (0, 500, 1500 ms), 10 s timeout, फिर `system_jobs` को FAILED ("Heavy worker unreachable after retries")। इसलिए Cloud Run पर Deep Report job सुरक्षित रूप से पर हमेशा विफल होता है। Dispatcher केवल स्वीकृति तक प्रतीक्षा करता है। Python worker FastAPI `BackgroundTasks` (process-internal, semaphore 2) उपयोग करता है, जो Cloud Run के request-based billing में response के बाद CPU throttle होने से अविश्वसनीय है। इसीलिए Cloud Tasks + synchronous execution।
- **Scheduler tick:** `POST /internal/cron/outbox-tick` मौजूद (`system.routes.ts:21`)। कोई job नहीं, इसलिए min 0 पर outbox Cloud Run पर tick नहीं करता।
- **Budget:** billingbudgets API चालू है; budget सूची में केवल एक अलग (Firebase) project का spend cap मिला। NASVEN के production project के लिए कोई budget सत्यापित नहीं (UNVERIFIED; `infrastructure/gcp/README.md` चरण 1.2 संस्थापक से बनवाने को कहता है)।

**खुले बिंदु:**

1. Cloud Tasks API चालू करें (approval) बनाम CPU-always-allocated worker (महँगा) बनाम हर रिपोर्ट पर Cloud Run Job (instance billing, न्यूनतम 1 मिनट)।
2. `PYTHON_WORKER_URL` Cloud Run पर unset और vars JSON में नहीं; P3 में worker बनने पर सेट होगा। तब तक Deep Report PDF jobs सुरक्षित FAILED।
3. Cloud Scheduler 0 jobs: P4 में।
4. अनलग्न secrets: P2 में re-deploy।
5. NASVEN के Google Cloud project के लिए budget alert P3 से पहले; Catalyst budget alert P5 से पहले (यह हार्ड cap नहीं, खंड 1.5)।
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
| `README.md:3,12` | उत्पादन VPS पर, `api.nasven.com` स्थिर IP पर | `infrastructure/gcp/README.md` Core को Cloud Run पर LIVE कहता है (स्थिति 1 जन 2027) जबकि संस्थापक के handoff के अनुसार (असत्यापित) "Tested, production traffic नहीं" | दोनों में एक ही ईमानदार स्थिति | संस्थापक | #960/#969 |
| `infrastructure/gcp/README.md` | Core API "LIVE" | सत्यापित प्रमाण "Tested" स्तर का है (deploy/smoke), production traffic का नहीं | शब्दावली Tested/Live (`SERVICE-MAP.md` के अर्थ) से मिलाना | संस्थापक | #969 |
| `rules/24` बनाम Secret Manager | Rule 24: सभी secrets केवल GitHub repository secrets में | Cloud Run कार्य (`gcp-secrets.yml`, `nasven-system-<env>-*`) Secret Manager को authoritative बनाता है; संस्थापक के handoff की service-map भी Secret Manager कहती है (असत्यापित) | एक authoritative स्टोर तय करना; नए नाम (Catalyst CLI token, QuickML OAuth client) पंजीकृत करना और `protected_env` में जोड़ना | संस्थापक | #960 |
| `plan/stateless-compute.md` | PLANNED; QuickML adapter के ज़रिए, AppSail "वैकल्पिक, छोटे नियंत्रित रूपांतरण, idle बिल अलग से मापें" | विरोध नहीं, पर इस योजना से जुड़ा | इस योजना का संदर्भ जोड़ना | संस्थापक | #969 |

### 6.1 सुरक्षा-द्वार: नया rule प्रस्तावित (P1 में, संस्थापक approval से)

**स्रोत:** संस्थापक का निर्देश ("security का विशेष ध्यान हमेशा, security audit भी करवाना, GitHub Actions workflow पर भी यही लागू"); rule lifecycle = संस्थापक का handoff (`nasven-system-master-handoff.md` §14, repo में नहीं, असत्यापित); मौजूदा नियम `rules/28-security-gates.md`, `rules/02-security.md`, `rules/24-github-actions-secrets-mandatory.md`; repo की `.github/workflows/workflow-policy.yml`, `backend/scripts/ci/workflow_policy.py`, `.github/workflows/secret-scan.yml`, `.github/dependabot.yml`।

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

**Rule प्रस्ताव का विवरण (handoff §14 के 8 बिंदु, असत्यापित संदर्भ):**

1. **कारण और प्रमाण:** संस्थापक का निर्देश; खुले PR #976 और #977 की security review अभी चल रही है (नतीजा नहीं आया); ऊपर का अवलोकन कि policy स्क्रिप्ट केवल नए high findings पर fail होती है, इसलिए कई शर्तें अभी स्वतः लागू नहीं।
2. **संस्थापक approval:** निर्देश दिया गया है; rule के रूप में औपचारिक approval **अभी बाक़ी है** और P1 के merge पर ही मानी जाएगी।
3. **Scope:** इस repo के सभी PR (code, docs, infra, workflows), हर platform (Cloud Run, AppSail, Cloudflare आदि) और हर एजेंट/मानव।
4. **अपवाद:** केवल docs-मात्र PR पर gate 1 का हल्का रूप (authn/SSRF जैसे प्रश्न लागू नहीं, पर secret/PII की जाँच बनी रहे); gate 2 का कोई अपवाद नहीं। अपवाद संस्थापक लिखित में देगा और PR में दर्ज होगा।
5. **लागू होने की तिथि:** P1 के merge के दिन से नए PR पर; मौजूदा खुले PR (#976, #977 सहित) की समीक्षा उन्हीं gate की सूची से की जा सकती है, पर इसे अनिवार्य बनाना संस्थापक का निर्णय। Transition अवधि: पुराने workflow debt के लिए अलग सूची और समय-सीमा, संस्थापक तय करे (यहाँ कोई तारीख नहीं गढ़ी)।
6. **संबंधित docs/tests:** `rules/28`, `rules/02`, `rules/24`, `.github/pull_request_template.md` में security checklist, `backend/scripts/ci/workflow_policy.py` और `backend/tests/test-workflow-policy.py` (जो शर्तें स्वचालित हो सकें), `infrastructure/SERVICE-MAP.md`।
7. **पुराने rule से संबंध:** **पूरक/विस्तार।** `rules/28` (workflow gates) और `rules/24` (secrets, secret-scan) यथावत रहें; `rules/02` में PR-स्तर की समीक्षा-सूची जुड़े। कोई पुराना rule supersede नहीं होता।
8. **समीक्षा:** #976 और #977 की security review के नतीजे आने पर, और पहले तीन PR के बाद, gate सूची की उपयोगिता की समीक्षा; जो gate स्वचालित हो जाए उसे समीक्षा-सूची से हटाना।

**सीमा:** इस खंड का कोई gate अभी लागू नहीं है। यह प्रस्ताव है, जो P1 में संस्थापक approval के बाद ही rule बनेगा। तब तक हर चरण में संस्थापक का निर्देश स्वयं लागू माना जाए (security-केंद्रित समीक्षा हर PR पर, Actions पर भी)।

## 7. जोखिम, खुले प्रश्न और UNVERIFIED

### 7.1 जोखिम

- Catalyst CLI token व्यक्ति से बँधा है, कभी expire नहीं होता, और केवल generate वाले terminal से revoke होता है (keyless रास्ता नहीं मिला)।
- Catalyst की 5 instance और 30 s सीमाएँ।
- QuickML की Hindi/Jyotish गुणवत्ता।
- दो docs पेज में मॉडल-सूची अलग (Qwen 2.5 बनाम GLM-4.7-Flash/Qwen3.6)।
- `main` के adapter से चुपचाप नकली उत्तर और गढ़ा हुआ confidence, credentials आते ही, P2 के सामान्य re-deploy से भी (PR-Q से पहले)।
- Catalyst का CLI token और QuickML inference का credential एक ही नाम (`CATALYST_AI_TOKEN`) में मिल सकते हैं (सहायक फ़ाइल खंड 2)।
- QuickML का आज का कोई भी "cap" (`catalystDailyQuotaLimit`) केवल process-memory का है: restart और हर instance पर शून्य, और runtime में बदला जा सकता है (सहायक फ़ाइल खंड 5)।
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
12. **Rule 08 §2.3 (अधिकतम 400 पंक्ति, 8 फ़ाइल प्रति PR) पर निर्णय:** यह PR केवल docs है, पर +~770 पंक्ति, 2 फ़ाइल है (दोनों फ़ाइलें 500 पंक्ति से छोटी)। दो फ़ाइलों में बाँटने से पढ़ना आसान हुआ, PR का कुल आकार नहीं घटा। विकल्प: (क) संस्थापक का लिखित अपवाद PR-body में (कारण: एक ही पहल, केवल docs, कोई code/Cloud बदलाव नहीं; समय-सीमा: इसी PR तक), (ख) क्रमिक PR: #975 में केवल निर्णय और चरण, सहायक फ़ाइल अलग stacked PR में। सिफ़ारिश: (क), क्योंकि (ख) में मुख्य योजना की कड़ियाँ उस समय टूटी रहेंगी जब तक सहायक PR merge न हो।
13. PR-Q को push करके PR खोलने और merge की स्वीकृति (P2 की पूर्व-शर्त)।
14. Pilot के cost cap की राशियाँ (सहायक फ़ाइल खंड 5 के प्रस्ताव: मासिक ₹2,500, 10 लाख tokens/दिन, 500 कॉल/दिन, 20 प्रति उपयोगकर्ता, 100 प्रति org, 14 दिन की खिड़की) और छत ₹12,500।
15. `CATALYST_AI_TOKEN` में क्या रखा जाना है (CLI token या QuickML OAuth credential); सिफ़ारिश: CLI token कभी नहीं।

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
| 12 | NASVEN GCP project का budget | **खुला** | GCP; दायरा नहीं। (Catalyst budget की सीमाएँ खंड 1.5 में) |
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
| PR-Q | `test-ai-providers.ts`: token/project/AppSail port सेट होने पर भी Catalyst NOT_CONFIGURED, तीनों विधियाँ error, कोई network कॉल या usage गणना नहीं; पुराने adapter पर वही test विफल (exact-head CI के साथ) |
| P2 | PR-Q merged; attach-स्थिति सूची (केवल नाम); Zoho sandbox checkout + webhook replay; Gemini adapter capability = AVAILABLE और 1 असली कॉल (synthetic prompt); Catalyst capability = NOT_CONFIGURED |
| P3 | paid test user से हिंदी Deep Report से owner-only download तक end-to-end; duplicate dispatch से एक ही PDF; worker बीच में मारने पर retry या FAILED, दोहरा debit नहीं; दूसरे user का download अस्वीकृत; benchmark तालिका |
| P4 | खंड 6.1 के gate की PR-टिप्पणी (IAM/WIF अंतर सहित); 24 घंटे के logs में tick गिनती; duplicate tick से दोहरी प्रोसेसिंग नहीं; overdue alert परीक्षण |
| P5 | eval रिपोर्ट; console से प्रति 1,000 कॉल लागत; p95 latency |
| P6 | flag off = fail-closed (PR-Q वाला व्यवहार, test); flag on = असली कॉल और usage row, केवल eval + ledger/cap + approval के बाद; cap लगने पर fallback; "catalyst" नाम से कभी canned text या गढ़ा हुआ confidence नहीं |
| P7 | Production environment approval दर्ज; managed runtime पर SDK कॉल सफल; token के बिना gateway 401; सीमा से बड़ा 413; 30 s बजट का सम्मान; cold-start p95 मापा हुआ |
| P8 | error rate, latency, लागत, rollback drill |
| P9 | हर उप-कार्य की अपनी योजना में परिभाषित |

## अगला एक कदम

**PR-Q (Catalyst adapter fail-closed) का push और review, P2 से पहले।** उसके साथ: #976, #977, #978 की findings बंद होना और #979 का Rule 08 के अनुसार विभाजन। उनके merge से पहले Cloud पर कुछ लागू नहीं होगा; live IAM बदलाव अलग before/after diff और approval के साथ। समानांतर में संस्थापक Catalyst login/token (सहायक फ़ाइल खंड 2) और खंड 7.2 के उत्तर तैयार करे।

## स्रोत

- सहायक फ़ाइल: [catalyst-quickml-cost-and-eval.md](catalyst-quickml-cost-and-eval.md)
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
- Repo: `backend/services/core-api/src/modules/ai/adapters/catalyst.adapter.ts`, `backend/services/core-api/src/modules/payments/zoho.client.ts:28-36`, `infrastructure/pilots/lesson/quickml-india.mjs`, `infrastructure/gcp/README.md`, `plan/stateless-compute.md`, `infrastructure/SERVICE-MAP.md` (PR #979, `main` में नहीं), संस्थापक के handoff (repo में नहीं, असत्यापित): `03-vps-migration-service-map.md` §12 और §7, `nasven-system-master-handoff.md` §14, `rules/02-security.md`, `rules/24-github-actions-secrets-mandatory.md`, `rules/28-security-gates.md`, `.github/workflows/workflow-policy.yml`, `backend/scripts/ci/workflow_policy.py`, `.github/workflows/secret-scan.yml`, `.github/dependabot.yml`, संस्थापक का निर्देश (platform-routing और सुरक्षा)

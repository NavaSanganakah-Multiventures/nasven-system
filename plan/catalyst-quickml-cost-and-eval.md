# Catalyst और QuickML: तथ्य, लागत, cost cap और eval

- तारीख: 2027-01-02
- स्थिति: **PLANNED** (केवल योजना। कोई deploy, खर्च या नियम-परिवर्तन इससे अधिकृत नहीं।)
- यह फ़ाइल [catalyst-appsail-quickml-execution-plan.md](catalyst-appsail-quickml-execution-plan.md) की सहायक है (मुख्य योजना बहुत लंबी हो गई थी, इसलिए तथ्य, लागत और cost cap यहाँ अलग रखे गए; Rule 08 के आकार-निर्णय के लिए मुख्य योजना का खंड 7.2, प्रश्न 12 देखें)। **खंड-संख्याएँ मुख्य योजना की संख्याओं से मिलती हैं:** यहाँ खंड 1.1, 1.4, 1.5, 2 और 3 मुख्य योजना से ज्यों-के-त्यों आए हैं; खंड 4 से 6 इस अद्यतन में नए हैं।
- लेबल: **सत्यापित**, **गणना**, **अनुमान**, **UNVERIFIED** का अर्थ मुख्य योजना जैसा है।

## 1. तथ्य, लागत और credits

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

1. Sandbox में: repo के बाहर की token फ़ाइल, mode 600 (`chmod 600`); एजेंट उपयोग: `catalyst <cmd> -ni --token "$(cat <फ़ाइल>)"`। फ़ाइल का पथ और मान कहीं लिखा या chat में नहीं दिया जाता।
2. CI के लिए: पंजीकृत secret (Rule 24 में नाम दर्ज) जो GitHub secret या Google Secret Manager में हो (खंड 6 का Rule 24 बनाम Secret Manager प्रश्न पहले सुलझे)। नया नाम `infrastructure/gcp/core-api-runtime.json` के `protected_env` में भी सूचीबद्ध होगा (मौजूदा प्रविष्टि: `CATALYST_AI_TOKEN`, `github: null`; variable `CATALYST_PROJECT_ID`)।

**CI deploy पद्धति (2027-01-02 को सुधारा गया):** अब तक की खोज में Catalyst का keyless OIDC/WIF deploy नहीं मिला, इसलिए CI में CLI token (`--token`) ही प्रलेखित रास्ता है। यह कभी expire नहीं होता, इसलिए उसका रद्द करना ही एकमात्र नियंत्रण है, और यह सुरक्षा-द्वार (मुख्य योजना खंड 6.1, least privilege) से सीधे टकराता है। इसलिए शर्तें:

1. **दो अलग credential, कभी एक नहीं:** (क) **CLI deploy token**: केवल P7 के deploy workflow के लिए, GitHub के protected environment secret में, **Cloud Run में कभी attach नहीं**; (ख) **QuickML inference credential**: Self Client का OAuth (refresh token से 1 घंटे का access token), केवल QuickML scope (`QuickML.deployment.READ`), P5/P6 के लिए। CLI token का QuickML scope नहीं है (`INVALID_OAUTHSCOPE`, सत्यापित), और inference चलाने वाले runtime के पास deploy की शक्ति नहीं होनी चाहिए।
2. **`CATALYST_AI_TOKEN` का अर्थ P6 में तय होगा:** आज की पंजीकृत प्रविष्टि (`protected_env`, `github: null`) में यह नहीं बताया कि इसमें कौन-सा credential है (UNVERIFIED)। इसमें CLI token न रखा जाए। P6 में इसे QuickML-scope credential के नाम से बदलना या हटाना होगा; तब तक PR-Q (खंड 6) इसे निष्क्रिय रखता है।
3. **Scope:** CLI token का दायरा उस Zoho user की Catalyst profile से तय होता है, जिसने उसे बनाया। प्रति-token संकीर्ण scope का कोई प्रलेखित तरीका नहीं मिला (UNVERIFIED)। इसलिए **समर्पित Zoho user** और उसकी न्यूनतम profile (केवल AppSail और जो deploy में अनिवार्य है)।
4. **Revocation:** `catalyst token:revoke <id>` केवल generate वाले device से चलता है (सत्यापित)। इसलिए: token स्थायी, नियंत्रित मशीन से generate हो (व्यक्तिगत laptop से नहीं), उसका device दर्ज रहे, और **पहले उपयोग से पहले revoke का अभ्यास** हो। Device खो जाए तो org administrator द्वारा उस user को अक्षम करने से token निष्क्रिय होगा या नहीं, यह UNVERIFIED है; जब तक सिद्ध न हो, इस पर निर्भर न रहें।
5. **Rotation:** प्रस्ताव (अनुमान): हर 90 दिन और किसी संदेह पर तुरंत; rotation पर पुराना token उसी device से revoke।
6. **Workflow:** केवल `workflow_dispatch` और environment approval; `pull_request` trigger पर token नहीं; `workflow-policy.yml`/`backend/scripts/ci/workflow_policy.py` से गुज़रे; पहले `development`; secret का नाम Rule 24 में पंजीकृत (खंड 6 का Rule 24 बनाम Secret Manager प्रश्न पहले सुलझे)।

**अगले sandbox सत्र के चरण:**

1. संस्थापक ऊपर के कमांड अपनी मशीन पर चलाए, token repo के बाहर की फ़ाइल में रखे (mode 600)।
2. अलग `HOME` सेट करके `catalyst whoami -ni --token "$(cat ...)"` और `project:list`।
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

## 4. QuickML के fail-closed नियम (डिफ़ॉल्ट OFF)

**स्रोत (सत्यापित, main `184abce0`):** `catalyst.adapter.ts` की `isAvailable()` तब true लौटाती थी जब `CATALYST_PROJECT_ID` और `CATALYST_AI_TOKEN` दोनों सेट हों या `X_ZOHO_CATALYST_LISTEN_PORT` हो; तब तीनों विधियाँ बिना किसी network कॉल के बनावटी उत्तर देती थीं (`suggestReply` में `confidence: 0.92`, latency 25 हार्डकोडेड)। `infrastructure/gcp/core_api_runtime.py` (`render`, पंक्ति 119 से) हर protected secret को, जिसका enabled version मौजूद हो, अपने-आप attach करता है; `CATALYST_AI_TOKEN` उस सूची में है और उसका 1 ENABLED version Secret Manager में है (मुख्य योजना खंड 5)। यानी P2 का सामान्य re-deploy, `CATALYST_PROJECT_ID` सेट होते ही, नकली उत्तर को "AVAILABLE" बना सकता है। यह source से संभावित स्थिति है, live सक्रियता का दावा नहीं।

**QuickML तभी ON हो सकता है जब ये तीनों शर्तें एक साथ पूरी हों, और तीसरी संस्थापक की अलग स्वीकृति है:**

1. **Eval:** खंड 3 का 100-item synthetic eval चल चुका हो और संस्थापक की तय की गई पास-सीमा (प्रस्ताव: support 85%, Jyotish तथ्य 90%) पार हुई हो। रिपोर्ट में model, endpoint, तारीख, अंक और समीक्षक दर्ज हों।
2. **Hard cap:** खंड 5 का code-स्तर cap और durable ledger merge हो चुके हों और उनके boundary tests पास हों। Catalyst budget केवल alert है (खंड 1.5), cap नहीं।
3. **Flag:** `AI_QUICKML_ENABLED` संस्थापक के लिखित approval से ON। (नाम प्रस्तावित; Rule 24 और `core-api-runtime.json` में variable के रूप में पंजीकृत होगा।) Flag का ON होना eval या cap का विकल्प नहीं है।

**fail-closed व्यवहार (हर स्थिति में):**

| स्थिति | व्यवहार |
|---|---|
| Flag OFF, या adapter में असली client नहीं | `isAvailable()` false, capability `NOT_CONFIGURED`; generate, suggest और analyze तीनों error फेंकें; orchestrator अगले provider पर जाए; कोई बनावटी उत्तर नहीं, कोई गढ़ा हुआ `confidence` नहीं, कोई network कॉल नहीं |
| Token/project ID/AppSail port सेट है, पर flag OFF | वही (credentials अकेले availability नहीं बनाते) |
| Cap पार, ledger पढ़ नहीं सकता, या timeout के बाद परिणाम अज्ञात | अनुरोध अस्वीकृत, QuickML कॉल नहीं; fallback Gemini या deterministic (उत्तर में `fallbackOccurred`); अज्ञात परिणाम खर्च में गिना जाए, auto-retry नहीं |
| असली ग्राहक-डेटा | कभी नहीं जाता (डिफ़ॉल्ट), जब तक DPA/retention दर्ज न हों और संस्थापक लिखित approval न दे (खंड 3) |

**आज के code में यह guard नहीं है।** इसका सबसे छोटा रूप अलग code-PR (PR-Q, खंड 6) में तैयार है और P2 से पहले merge होना चाहिए। Eval, cap और flag वाले शेष नियम P5 और P6 में बनेंगे।

## 5. Pilot का cost cap (code में hard cap; Catalyst budget केवल alert)

**आज की स्थिति (सत्यापित, `ai.orchestrator.ts`):** `catalystDailyQuotaLimit` (डिफ़ॉल्ट 500) और `catalystCurrentUsage` केवल process की memory में हैं; restart पर शून्य, हर Cloud Run instance का अपना गणक, और `updateConfig` से runtime में बदला जा सकता है। इसलिए यह cap नहीं है, केवल एक नरम सीमा है। QuickML के लिए cap स्थायी (durable) गणक पर बनेगा।

**मूल्य-आधार (गणना; दरें खंड 1.1 की सत्यापित तालिका से; 85 INR/USD मान्यता, अनुमान):** input $0.20 प्रति 10 लाख tokens = ₹17; output $0.40 प्रति 10 लाख = ₹34। Free tier (10 लाख input, 5 लाख output प्रति माह) खाते-भर का है और इस cap में **नहीं** गिना गया (सबसे बुरे मामले की गणना)।

**प्रस्तावित सीमाएँ (सब संस्थापक के अनुमोदन पर; राशियाँ प्रस्ताव/अनुमान हैं, कोड में config के रूप में, कठोर ऊपरी सीमा के साथ):**

| सीमा | प्रस्तावित मान | आधार |
|---|---|---|
| मासिक ₹ सीमा (ledger) | ₹2,500 | अनुमान: संस्थापक के कथन (₹1 लाख, 8 माह, अनसत्यापित) के औसत ₹12,500 प्रति माह का 20%। ऊपरी छत: ₹12,500 से अधिक कभी नहीं |
| टोकन प्रति दिन (input + output कुल) | 10 लाख | अनुमान। सब output मानें तो 10 लाख x ₹34 ÷ 10 लाख = ₹34 प्रति दिन (गणना), यानी 30 दिन में ₹1,020, मासिक सीमा के भीतर |
| कॉल प्रति दिन (कुल) | 500 | आज के `catalystDailyQuotaLimit` का मान; अब durable |
| प्रति उपयोगकर्ता प्रति दिन | 20 | अनुमान |
| प्रति org प्रति दिन | 100 | अनुमान |
| `max_tokens` प्रति कॉल | 1,024 | orchestrator का मौजूदा डिफ़ॉल्ट; API सीमा 4,096 |
| Prompt की सीमा | orchestrator की मौजूदा 8,000 अक्षर | `ai.orchestrator.ts` का `slice(0, 8000)` |
| Concurrency | 1 | pilot; दोहरी-गिनती और अनियंत्रित खर्च से बचाव |
| समय-बद्ध kill switch | pilot की खिड़की अधिकतम 14 दिन, फिर flag अपने-आप OFF (समाप्ति-तारीख config में) | अनुमान |

**सबसे बुरे मामले की प्रति-कॉल लागत (गणना):** input 8,000 tokens (मान्यता: 1 token प्रति अक्षर, जो रूढ़िवादी है; हिंदी में असली अनुपात UNMEASURED) x ₹17 ÷ 10 लाख = ₹0.136; output 1,024 x ₹34 ÷ 10 लाख = ₹0.035; कुल लगभग ₹0.17। एक eval run (100 items, 1 endpoint) का सबसे बुरा मामला 100 x ₹0.17 = लगभग ₹17।

**यंत्र (mechanism) जो P5 से पहले बनना चाहिए:**

1. **Durable spend ledger** (Neon में): हर कॉल से पहले सबसे बुरे मामले की लागत (ऊपर की ₹0.17) "आरक्षित" होती है; शेष राशि से कम हो तो कॉल अस्वीकृत। कॉल के बाद `usage` (`prompt_tokens`, `completion_tokens`) से असली लागत से बदली जाती है।
2. **Timeout/अज्ञात परिणाम:** आरक्षित राशि खर्च गिनी जाती है और कोई auto-retry नहीं (QuickML में operation-key से परिणाम खोजने का तरीका नहीं है)।
3. **Fail-closed:** ledger पढ़ना या लिखना विफल हो तो कॉल अस्वीकृत।
4. **Counter अलग-अलग स्तर पर:** कुल, प्रति दिन, प्रति उपयोगकर्ता, प्रति org; कोई भी पार तो अस्वीकृत।
5. **Kill switch:** `AI_QUICKML_ENABLED` और समाप्ति-तारीख; दोनों में से कोई भी बंद तो कॉल नहीं।
6. **Catalyst budget:** केवल alert, और Production environment को बंद करने वाला देर से काम करने वाला cut-off (हर 30 मिनट जाँच; Development नहीं रुकता)। AppSail के लिए Production environment बनाना संस्थापक approval है। बाक़ी खंड 1.5 के अनुसार।

**सीमा पार होने पर:** (क) QuickML कॉल नहीं जाती; (ख) अनुरोध Gemini (या deterministic) पर जाता है, और उत्तर में स्पष्ट `fallbackOccurred`; (ग) उपयोगकर्ता को सामान्य संदेश ("इस समय यह सुविधा उपलब्ध नहीं, सामान्य उत्तर दिया गया"), खर्च की राशि या cap का विवरण नहीं; (घ) संस्थापक को alert (log/ईमेल, जो भी channel तय हो); (ङ) cap अपने-आप नहीं बढ़ता: बढ़ाना संस्थापक का लिखित निर्णय।

**Pilot की शर्तें (सब अभी खुली या प्रस्ताव):** केवल synthetic या सार्वजनिक डेटा; 100-item eval (खंड 3); संस्थापक की पास-सीमा; Gemini fallback हर कार्य पर; retention और DPA खुले प्रश्न; असली ग्राहक-डेटा नहीं। AppSail gateway (पद्धति B) चुना जाए तो कसौटी: p95 (लक्ष्य लगभग 10 s, कठोर 30 s), memory 2 GB से कम; Production environment बनाना संस्थापक approval।

**Synthetic boundary tests (P5 से पहले, कोई असली QuickML कॉल नहीं):** cap से एक कम पर अनुमति, cap पर अस्वीकृति; आरक्षित राशि से शेष कम हो तो अस्वीकृति; timeout पर आरक्षित राशि खर्च में गिनी जाए; ledger विफल हो तो अस्वीकृति; दो समानांतर अनुरोध (concurrency 1) में एक ही आगे; समाप्ति-तारीख के बाद अस्वीकृति।

## 6. PR-Q: Catalyst adapter का fail-closed guard (छोटा code-PR, P2 से पहले)

- **कारण:** खंड 4 के पहले पैराग्राफ का जोखिम; #975 की स्वतंत्र समीक्षा का पहला (P1) बिंदु।
- **Branch और स्थिति:** `fix/catalyst-adapter-fail-closed`, आधार `main`; #975 से अलग। स्थिति: **तैयार, push नहीं हुआ, खुला PR नहीं, merge नहीं।** (यह वाक्य PR खुलने पर अद्यतन हो।)
- **फ़ाइलें (2):** `backend/services/core-api/src/modules/ai/adapters/catalyst.adapter.ts`; `backend/tests/test-ai-providers.ts` (CI में पहले से चलता है, कोई workflow बदलाव नहीं)।
- **बदलाव:** `isAvailable()` सदा false; तीनों विधियाँ `NOT_CONFIGURED` error फेंकें; बनावटी उत्तर, `confidence: 0.92` और latency हटी।
- **Tests:** token, project ID और AppSail port सेट होने पर भी adapter unavailable; तीनों विधियाँ error फेंकती हैं; capability `NOT_CONFIGURED`; `provider=catalyst` माँगने पर भी उत्तर catalyst का नहीं; Catalyst usage गणक नहीं बढ़ता; `fetch` कभी नहीं बुलाया गया। पुराने adapter पर 9 assertions विफल, नए पर सब पास।
- **Acceptance:** `npx tsx backend/tests/test-ai-providers.ts` सब पास; `test-vartalekh-ai-generation.ts` अप्रभावित; CI के सभी required checks हरे (exact head पर)।
- **Rollback:** PR revert। Flag आवश्यक नहीं (यह अब भी बंद ही है)।
- **जो इसमें नहीं है:** असली QuickML client, `AI_QUICKML_ENABLED`, ledger और cap (ये P6 और खंड 5 में)। `deterministic` adapter में भी निश्चित `confidence` (0.88) है, पर वह provider नाम `deterministic` से ईमानदारी से चिह्नित है; उसे बदलना अलग निर्णय है।

# NASVEN — वास्तविक क्रियान्वयन योजना (1 जनवरी 2027)

> **स्थिति:** संस्थापक समीक्षा हेतु प्रस्तावित कार्य-योजना। यह फ़ाइल स्वयं कोई deployment, migration या merge स्वीकृति नहीं है।
>
> **आधार:** 1 जनवरी 2027 का ताज़ा code audit, `main` commit `a9f6c5b58718754609322538106fa434f853e175`, खुले PR/issue और संस्थापक के नवीनतम निर्णय।
>
> **मुख्य लक्ष्य:** पहले एक सशुल्क ज्योतिष-रिपोर्ट प्रवाह को सुरक्षित और सिद्ध करना, फिर ज्योतिषियों के लिए prepaid service-credit प्रणाली, white-label subdomain और Pururupa paid add-on को क्रम से खोलना; साथ में VPS निर्भरता समाप्त करना और मार्च 2027 से पहले credits को स्थायी संपत्ति में बदलना।

## 1. वर्तमान सत्य

- उत्पाद का केंद्र लगभग 70% बना है: astrology core, OIDC/RBAC और frontend अपेक्षाकृत परिपक्व हैं।
- सशुल्क बिक्री अभी दो P1 दोषों पर अटकी है:
  1. PR #955 में Zoho entitlement fix है, परंतु `contract` check विफल है। वर्तमान main में entitlement केवल Razorpay आदेश देखता है, इसलिए Zoho से भुगतान किया ग्राहक रिपोर्ट नहीं खोल पाएगा।
  2. निजी रिपोर्ट PDF की पहुँच केवल org-मेल से जाँच होती है, रिपोर्ट-स्वामी से नहीं। यह privacy दोष issue #946 में दर्ज है।
- PR #965 सार्वजनिक दस्तावेज़ों से संवेदनशील पहचान विवरण हटाता है, परंतु उसके `contract` checks विफल हैं। संस्थापक समीक्षा और हरे checks के बिना merge नहीं होगा। पुरानी git history अलग जोखिम है; history rewrite इस योजना का स्वतः भाग नहीं है।
- Wallet/BYOK (#958) और white-label tenant (#947) का main में कार्यान्वयन अभी नहीं है।
- Catalyst adapter simulated है; वास्तविक QuickML/AppSail उपयोग code में सिद्ध नहीं है।
- Firebase की भूमिका FCM push तक सीमित है। Firebase Auth/Firestore जोड़कर दोहरी पहचान या दोहरा database नहीं बनाना है।
- Secret Manager और Cloud Run/stateless migration योजना व तैयारी में हैं; production cutover सिद्ध नहीं है। README के अनुसार production अभी VPS पर है, परंतु live स्थिति प्रत्येक cutover से पहले अलग से सत्यापित होगी।
- Storage में R2 adapter और VPS vault दोनों मौजूद हैं। एक authoritative स्थान तय किए बिना migration आगे नहीं बढ़ेगा।

## 2. संस्थापक के स्थिर निर्णय

1. **पहला माप पहला सशुल्क ग्राहक है।** नया उत्पाद, नया repo या बड़ा नया module पहले नहीं खुलेगा।
2. **Marketplace नहीं बनाना है और अभी MOA नहीं बदलना है।** कंपनी B2B software/service credits बेचेगी। ज्योतिषी अपने ग्राहक से स्वयं भुगतान लेगा और स्वयं invoice देगा। व्यक्तिगत consultation proprietorship से चलेगी; कंपनी उसे वास्तविक B2B platform सेवा देगी।
3. **Free plan नहीं होगा।** ज्योतिषी पहले prepaid service credits खरीदेगा। Credits केवल कंपनी की software/report/AI/platform सेवाओं में चलेंगे; cash withdrawal, transfer या तीसरे पक्ष को भुगतान नहीं होगा।
4. **Razorpay BYOK रहेगा।** हर ज्योतिषी अपना Razorpay account जोड़ेगा। Partner OAuth वर्तमान launch की शर्त नहीं है। Secret केवल Google Secret Manager या envelope encryption में रहेगा; plaintext database, frontend, logs या GitHub में नहीं।
5. **White-label website/subdomain** पहले सशुल्क प्रवाह सिद्ध होने के बाद क्रम से आएगा।
6. **Pururupa** पहले आंतरिक रूप से सिद्ध होगा, फिर website/subdomain लेने वाले ज्योतिषियों के लिए paid add-on बनेगा। अलग wallet या free plan नहीं होगा; वही prepaid service-credit wallet चलेगा। सामान्य जनता के लिए अलग AI media SaaS नहीं बनाना है।
7. **VPS पूरी तरह बंद करना है**, परंतु एक साथ सब कुछ स्थानांतरित नहीं करना है। Managed सेवाओं की भूमिका अलग-अलग और गैर-दोहराई होगी।
8. **Dataset निजी संपत्ति है।** मुख्य प्रति private repository में और दूसरी प्रति cloud backup में रहेगी; सार्वजनिक या साझा नहीं होगी।
9. **Merge संस्थापक करेंगे।** Agent केवल review, evidence और merge-ready comment देगा।

## 3. Merge queue का नियम

कोई PR तभी merge-ready कहा जाएगा जब सभी शर्तें एक साथ पूरी हों:

- PR non-draft हो और mergeable state `clean` हो।
- वर्तमान head पर सभी आवश्यक CI/CD checks हरे हों; pending, failing, skipped required check या unreadable result हरा नहीं माना जाएगा।
- AI review pass का स्पष्ट प्रमाण हो, जैसे “No Issues Found / Recommendation: Merge” या “safe to merge; no actionable issues”।
- Unresolved AI review comments शून्य हों। Outdated thread भी unresolved है तो merge-ready नहीं कहा जाएगा, जब तक वह resolve या संस्थापक द्वारा स्पष्ट रूप से स्वीकार न हो।
- HOLD, Director/founder approval, rollback artifact या अन्य विशेष शर्त शेष न हो।
- Overlapping PR में consolidated चुनाव निर्विवाद सिद्ध हो।
- Merge से ठीक पहले head SHA, checks, AI review और unresolved threads पुनः जाँचे जाएँ।
- Repo नियम के अनुसार नया PR या नया substantive commit आने के बाद न्यूनतम review window और Director approval की शर्त भी लागू रहेगी।

1 जनवरी 2027 की जाँच में इस कठोर नियम से केवल PR #966 merge-ready पाया गया और उस पर evidence सहित comment किया गया। अन्य हरे PR भी unresolved AI comments, HOLD/approval शर्त, overlap या AI review pass के अभाव के कारण merge-ready नहीं कहे गए। यह स्थिति head बदलते ही पुनः जाँचनी होगी।

## 4. चरण 0 — सशुल्क द्वार बंद करना

### 4.1 PR #955 — Zoho entitlement

- `contract` check की वास्तविक विफलता ठीक करो; check को bypass या कमजोर मत करो।
- Razorpay और Zoho दोनों भुगतान मार्गों से entitlement grant, report access, revoke/refund और webhook replay का परीक्षण करो।
- AI review comments resolve करो और CI हरा करो।
- संस्थापक merge के बाद staging/production smoke test का प्रमाण issue #946 में दर्ज करो।

**स्वीकृति मापदंड:** Zoho से भुगतान किया परीक्षण ग्राहक अपनी रिपोर्ट खोल सके, बिना भुगतान वाला उपयोगकर्ता न खोल सके, और दोहरा webhook दोहरी entitlement न बनाए।

### 4.2 निजी रिपोर्ट PDF privacy

- Download और delete दोनों मार्गों पर रिपोर्ट-स्वामी, org role और आवश्यक entitlement की जाँच लगाओ।
- परीक्षण तीन प्रकार के उपयोगकर्ता से हो: स्वामी, उसी org का अन्य सदस्य, अन्य org का सदस्य।
- File ID अनुमान, पुराना link, deleted report और revoked entitlement के मामले भी जाँचो।
- जन्म-विवरण वाली PDF के access log में संवेदनशील सामग्री न लिखो।

**स्वीकृति मापदंड:** केवल अधिकृत स्वामी/भूमिका निजी PDF खोल या हटाए; अन्य सभी को सुरक्षित अस्वीकृति मिले।

### 4.3 PR #965 — सार्वजनिक दस्तावेज़ स्वच्छ करना

- `contract` checks हरे करो।
- Diff में केवल आवश्यक संवेदनशील विवरण हटे; CIN और आवश्यक सार्वजनिक कंपनी जानकारी अनावश्यक रूप से न हटे।
- संस्थापक समीक्षा के बाद ही merge हो।
- Merge के बाद main की संबंधित फ़ाइलों में pattern पुनः जाँचो। Git history का जोखिम अलग निर्णय के रूप में दर्ज रहे।

### 4.4 पहला सशुल्क परीक्षण

- एक demo खाता और एक ही सशुल्क वस्तु: ज्योतिष रिपोर्ट।
- सीमित तीन-दिन का trial; unlimited trial नहीं।
- भुगतान, invoice, entitlement, PDF access, support और refund मार्ग पहले से लिखित हों।
- पहला वास्तविक भुगतान और ग्राहक की सफल report delivery ही चरण पूर्ण होने का प्रमाण होगा।

## 5. चरण 1 — merge queue साफ़ करना

क्रम प्राथमिकता से होगा, परंतु हर PR merge queue नियम से गुजरेगा:

1. #955 — सशुल्क द्वार।
2. PDF privacy fix — सशुल्क द्वार।
3. #965 — सार्वजनिक सुरक्षा।
4. #966 — merge-ready comment हो चुका है; संस्थापक अंतिम head/check देखकर merge करें।
5. #943, #951, #956, #963 — unresolved AI comments resolve करके पुनः AI review और CI।
6. #959 — अलग Director approval दर्ज होने के बाद ही।
7. #960, #961, #957 — unresolved AI comments और governance/staging निर्णय स्पष्ट करके।
8. #964 और Node 22 समूह #900/#901 — HOLD निर्णय संस्थापक स्पष्ट करें; Cloud Run image के साथ एक बार में करना हो तो वही क्रम लिखित हो।
9. Dependabot समूह #898, #913, #914, #915, #962 — एक consolidated चुनाव, overlap समाप्त करके; AI review skipped हो तो pass नहीं माना जाएगा।
10. #968 — gitleaks हरा होने और “do not merge” शर्त हटने के बाद ही। #967 merge नहीं होगा।
11. #917 — Director approval और rollback artifact दोनों पूरे होने तक HOLD।

हर merge के बाद main CI और संबंधित smoke test देखो। अगला PR तभी आगे बढ़े जब पिछला merge स्थिर हो।

## 6. चरण 2 — managed migration और VPS बंद करना

### 6.1 भूमिका विभाजन

- **Google Cloud:** core-api/heavy-worker हेतु Cloud Run, Cloud Tasks/Jobs/Scheduler, Secret Manager, Workload Identity Federation, Artifact Registry और मापा हुआ Vertex/Gemini प्रयोग।
- **Firebase:** `nasven-system` में केवल FCM push। Pururupa में उसकी मौजूदा App Hosting/Firestore भूमिका अलग रहेगी।
- **Zoho Catalyst:** पहले एक सीमित वास्तविक QuickML कार्य मापकर सिद्ध करो। AppSail केवल हल्के, मापे गए कार्य हेतु; ज्योतिष गणना या भारी render वहाँ नहीं।
- **AWS:** backup verification, आपदा-प्रति, निगरानी/alert और Kiro जैसे विकास औज़ार; production दोहराना नहीं।
- **Neon:** PostgreSQL का वर्तमान आधार।
- **Cloudflare:** frontend/edge/DNS की वर्तमान भूमिका।

एक ही production कार्य Google, Catalyst और AWS तीनों पर नहीं चलेगा।

### 6.2 क्रम

1. हरे migration-तैयारी PR क्रम से merge करो।
2. एक सेवा, core-api, का Cloud Run staging pilot Google credits से चलाओ।
3. Staging में entitlement, storage, scheduler/dispatcher, webhook और report PDF सिद्ध करो।
4. Storage का एक authoritative स्थान तय करो। Data स्थानांतरण checksum और restore test सहित हो।
5. Process-भीतर dispatcher/cron के स्थान पर Cloud Tasks/Scheduler जैसा बाहरी trigger लगाओ; scale-to-zero पर कार्य न रुके और दोहरा न चले।
6. Secret Manager pilot एक सेवा पर चलाओ: अलग runtime identity, least privilege, rotation और rollback सहित। फिर क्रम से विस्तार करो।
7. Heavy worker की सीमा, timeout, queue और लागत मापो।
8. LiveKit पर निर्णय लो: managed LiveKit Cloud या telephony स्थगन। स्वयं-host किया media VPS बंद करने से टकराता है।
9. Backup/restore, rollback और DNS cutover का अभ्यास करो।
10. स्थिर अवधि के बाद VPS, standby host और अन्य अनावश्यक host बंद करने की तिथि तय करो।

**स्वीकृति मापदंड:** production traffic managed सेवा पर स्थिर हो, secrets GitHub/VPS `.env` पर निर्भर न हों, storage का एक authoritative स्थान हो, backup restore सिद्ध हो और rollback मार्ग लिखित व परीक्षित हो।

## 7. चरण 3 — BYOK Razorpay और prepaid wallet (#958)

### 7.1 Entity और भुगतान सीमा

- कंपनी ज्योतिषियों को B2B service credits बेचेगी।
- ज्योतिषी के ग्राहक का पैसा सीधे ज्योतिषी के Razorpay/bank account में जाएगा।
- कंपनी ग्राहक का consultation पैसा नहीं छुएगी; Razorpay Route/split settlement वर्तमान चरण में नहीं होगा।
- Proprietorship consultation का भुगतान और invoice स्वयं संभालेगी तथा कंपनी से B2B credits/platform सेवा लेगी।
- हर product का seller checkout से पहले स्पष्ट रहेगा; एक checkout में दो sellers का पैसा नहीं मिलेगा।

### 7.2 Wallet नियम

- Credit ledger append-only हो; हर debit/credit का कारण, tenant, सेवा और idempotency key दर्ज हो।
- सेवा असफल हो तो credit स्वतः वापस हो।
- Advance तुरंत आय नहीं, कंपनी की देनदारी रहे।
- Credit pack, प्रति-सेवा लागत, वैधता और unused balance refund नीति संस्थापक व CA से तय करके एक समान लागू हो।
- GST/receipt voucher/tax invoice की पद्धति Zoho Books में स्पष्ट हो।
- Daily/monthly cap, kill switch और असामान्य उपयोग alert हो।

### 7.3 BYOK सुरक्षा

- Key ID और Key Secret केवल सुरक्षित onboarding प्रवाह से आएँ।
- Secret Google Secret Manager या envelope encryption में रहे; database में केवल reference/metadata रहे।
- Webhook secret अलग सुरक्षित रहे और signature verification अनिवार्य हो।
- Key rotation, disconnect, audit log और tenant isolation परीक्षण हों।
- Test mode और live mode स्पष्ट अलग दिखें।

**स्वीकृति मापदंड:** एक परीक्षण ज्योतिषी अपना Razorpay जोड़कर अपने ग्राहक से भुगतान ले सके, कंपनी केवल service credits काटे, और किसी tenant का secret या ledger दूसरे tenant को न दिखे।

## 8. चरण 4 — white-label subdomain (#947)

- Tenant पहचान hostname से सुरक्षित रूप से resolve हो; केवल frontend parameter पर विश्वास न हो।
- हर tenant का branding, ज्योतिषी profile, सेवाएँ, मूल्य, Razorpay BYOK और wallet एक ही tenant सीमा में रहें।
- Custom domain बाद का चरण हो; पहले नियंत्रित subdomain।
- SEO, canonical URL, sitemap, privacy/terms और seller disclosure tenant अनुसार स्पष्ट हों।
- Admin, astrologer, editor और viewer भूमिकाएँ अलग हों; OWNER/ADMIN wildcard छूट घटाई जाए।
- Cross-tenant data access के negative tests अनिवार्य हों।

**स्वीकृति मापदंड:** दो परीक्षण ज्योतिषी अलग subdomain पर अपना branding और सेवा दिखाएँ, भुगतान अपने-अपने Razorpay में लें और एक-दूसरे का data न देख सकें।

## 9. चरण 5 — Pururupa paid add-on

Pururupa का क्रम:

1. आंतरिक उपयोग में ज्योतिष सामग्री प्रवाह स्थिर करो।
2. सुरक्षित sync, cloud media, durable queue और लागत सीमा पूरी करो।
3. 9:16 MP4 render और अनुमोदित content package तैयार करो।
4. Caption, thumbnail और manual publish export दो; स्वतः प्रकाशन संस्थापक/ज्योतिषी स्वीकृति के बिना नहीं।
5. Website/subdomain लेने वाले 10–20 ज्योतिषियों का आमंत्रण-आधारित paid beta खोलो।
6. वही prepaid wallet चले; प्रति script/render credit लागत और दैनिक सीमा पहले से तय हो।
7. स्थिर होने पर ही व्यापक paid beta।

**स्वीकृति मापदंड:** ज्योतिषी सीमित template से सामग्री बनाए, MP4 प्राप्त करे, credit सही कटे, असफल render पर credit वापस हो और अनुमोदन के बिना कुछ प्रकाशित न हो।

## 10. चरण 6 — dataset, agent और मार्च credits

- Google Welcome/Vertex credits की समाप्ति मार्च 2027 के आसपास है; exact balance और expiry संस्थापक से लेकर calendar में दर्ज करो।
- जनवरी में dataset v1: ग्रंथ-प्रमाण, प्रश्न-उत्तर, रिपोर्ट प्रारूप और अस्वीकृत/गलत उत्तरों के उदाहरण।
- हर entry में स्रोत, परंपरा, संस्करण, सत्यापन स्थिति और उपयोग-अनुमति दर्ज हो।
- पहले RAG + गणना tools + evals; फिर मापा हुआ fine-tune प्रयोग।
- Gemini fine-tune से weights डाउनलोड नहीं होते, इसलिए dataset और eval ही स्थायी संपत्ति हैं।
- मार्च से पहले अंतिम प्रशिक्षण/प्रयोग केवल तब, जब dataset गुणवत्ता और eval सीमा पूरी हो।
- `vishtuti-ai` पृष्ठभूमि शोध रहे; बड़ा model या लंबा context सार्वजनिक दावा नहीं बनेगा जब तक प्रशिक्षण और परीक्षण सिद्ध न हों।

**स्वीकृति मापदंड:** निजी dataset का संस्करण, backup, eval report और agent के उत्तरों की मापी गुणवत्ता मौजूद हो; credits समाप्त होने के बाद भी dataset और eval उपयोग योग्य रहें।

## 11. कार्य-नियम और दिशा

Issue #954/#948 को एक ही नियम में समेटो। प्रस्तावित परीक्षण:

1. क्या कार्य ज्योतिष/वैदिक विज्ञान से जुड़ा है?
2. क्या इससे उत्पाद, dataset या विश्वसनीयता आगे बढ़ेगी?
3. क्या इससे आय आएगी या आवश्यक लागत घटेगी?

सामान्य ग्राहक/विशेष कार्य हेतु कम से कम दो “हाँ” हों। सुरक्षा, भुगतान, privacy और migration जैसे आधारभूत कार्य इस परीक्षण से बाहर नहीं होंगे; वे पहले सशुल्क ग्राहक और विश्वसनीयता के द्वार माने जाएँगे। अंतिम शब्द संस्थापक तय करके `rules/29-karya-niyam.md` में दर्ज करें और #948 को दोहरा issue बंद करें।

दैनिक क्रम में ग्रंथ-अध्ययन सुरक्षित रहे। अध्ययन से सामग्री, सामग्री से dataset, dataset से agent और agent से उत्पाद—यही एक शृंखला रहे।

## 12. क्या नहीं करना

- नया उत्पाद, नया repo या नया बड़ा module पहले सशुल्क ग्राहक से पहले नहीं।
- Marketplace, Razorpay Route/split settlement या Partner OAuth वर्तमान चरण में नहीं।
- Free plan, unlimited trial या बिना cap paid AI नहीं।
- Wallet/BYOK/white-label को सशुल्क द्वार से पहले बड़ा निर्माण नहीं।
- एक साथ सब कुछ Cloud Run पर स्थानांतरित नहीं; deprecated scripts नहीं चलाना।
- Simulated Catalyst रहते बड़ा Catalyst खर्च नहीं।
- Firebase Auth/Firestore जोड़कर दोहरी पहचान/database नहीं।
- Overlapping PR पर बार-बार CI नहीं जलाना।
- Failing check, unresolved AI comment या HOLD PR को merge-ready नहीं कहना।
- Dataset सार्वजनिक या साझा नहीं करना।
- गारंटी वाले ज्योतिषीय दावे या भय-आधारित बिक्री नहीं।
- Secret मान code, issue, PR, log या chat में नहीं रखना।

## 13. संस्थापक निर्णय बिंदु

निम्न निर्णय इस plan PR की समीक्षा में दर्ज हों:

1. पहला सशुल्क product और मूल्य क्या होगा?
2. Credit pack, प्रति-report/render लागत, वैधता और refund नीति क्या होगी?
3. Proprietorship कंपनी को निश्चित platform fee देगी या उपयोग-आधारित credits खरीदेगी?
4. Storage का authoritative स्थान कौन-सा होगा?
5. LiveKit managed होगा या telephony स्थगित रहेगी?
6. Node 22 समूह का HOLD कब और किस क्रम में हटेगा?
7. Dependabot का consolidated चुनाव कौन-सा होगा?
8. Google/AWS/Zoho credits का शेष, expiry और मासिक खर्च सीमा क्या है?
9. Dataset v1 का पहला विषय और eval pass सीमा क्या होगी?
10. कार्य-नियम में दो-हाँ परीक्षण और आधारभूत कार्य की परिभाषा अंतिम रूप से क्या होगी?

## 14. पूर्णता का प्रमाण

यह योजना तब पूर्ण मानी जाएगी जब निम्न प्रमाण मौजूद हों:

- पहला वास्तविक सशुल्क ग्राहक और सफल report delivery।
- Zoho/Razorpay entitlement और PDF privacy के परीक्षण परिणाम।
- PR #965 merge के बाद सार्वजनिक दस्तावेज़ों की पुनः जाँच।
- Merge queue में हर merge का head SHA, CI और AI review प्रमाण।
- Cloud Run staging/production smoke test, Secret Manager pilot और restore test।
- BYOK + wallet का tenant-isolation और ledger परीक्षण।
- दो white-label tenant का cross-tenant negative test।
- Pururupa paid beta में सफल MP4, सही credit debit/refund और अनुमोदन प्रवाह।
- निजी dataset v1, backup और eval report।
- VPS बंद करने की तिथि या शेष निर्भरता की स्पष्ट सूची।

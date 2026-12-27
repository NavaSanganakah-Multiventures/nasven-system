# NASVEN Prachetas — संपूर्ण आर्किटेक्चर एवं क्रियान्वयन ब्लूप्रिंट

> **कंपनी:** `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED` (`CIN: U62011MP2026OPC087708` | `DPIIT: DIPP291795`)
> **ब्रांड प्रेरणा:** **ऋग्वेद `1.5.7` / `1.41.1`** — *प्रचेतस् (`प्र-चेतसे`)* अर्थात *"प्रकृष्ट चेतना वाला / दूरदर्शी ज्ञानी"* — **Natural Intelligence + Artificial Intelligence**
> **दस्तावेज़ स्थिति:** योजना / ब्लूप्रिंट (कोड या मौजूदा `nasven-system` repo में अभी कोई बदलाव नहीं किया गया है)
> **दिनांक:** 27 दिसम्बर 2026

---

## 1. उद्देश्य व मूल सिद्धांत

`NASVEN Prachetas` का लक्ष्य **Google Antigravity 2.0** जैसा ही आधुनिक, अलग-अलग (decoupled), तेज़, सुरक्षित और **100% ओपन-सोर्स आधारित** अपना ब्रांडेड AI कोडिंग व एजेंट प्लेटफ़ॉर्म तैयार करना है — जिसे आज **8 GB RAM** पर आसानी से चलाया जा सके और भविष्य में **10 → 10,000+ यूज़र्स/कंपनियों** तक बिना रीराइट (zero rewrite) स्केल किया जा सके।

### 3 मूल वास्तुशिल्प सिद्धांत
1. **Control Plane ≠ Execution Plane:** `nasven-system` का `core-api` और `langgraph_cowork` (`security.py`) हमेशा **non-executing / fail-closed** रहेंगे (मुख्य प्रोडक्शन सर्वर पर कोई भी मनमाना शेल या कोडिंग एजेंट नहीं चलेगा)। *नोट: Section 5 व Phase 3 में वर्णित पतले control-plane बदलाव (`Bifrost` एंडपॉइंट रूटिंग और outbound WSS Runner Relay) केवल सामान्य PR/CI और Director अनुमोदन से ही होंगे — यह सिद्धांत कोड में सुधार पर रोक नहीं, बल्कि निष्पादन (execution) सीमा लागू करता है।*
2. **Thin Wrapper, Zero Fork-Hell:** `OpenCode` या `VSCodium` के अंदरूनी सोर्स कोड को भारी modify नहीं किया जाएगा। सारी ब्रांडिंग, लॉगिन, अप्रूवल, UI और एक्सटेंशन **अपने खुद के Adapter / Plugin / Extension / Config** लेयर में रहेंगे।
3. **मानक प्रोटोकॉल, शून्य लॉक-इन:** पहचान के लिए `OIDC + PKCE`, प्रदाताओं के लिए `Bifrost`, एजेंट संवाद के लिए `ACP v1`, और टूल्स के लिए `MCP` + `SKILL.md`।

---

## 2. प्रोडक्ट सूट (ब्रांड नामकरण)

| सतह (Surface) | आधिकारिक नाम | ओपन-सोर्स आधार | मुख्य भूमिका |
|---|---|---|---|
| **Agent App (Chat + Manager)** | **`Prachetas`** *(Web/PWA + Desktop)* | मौजूदा `cowork` + `Tauri v2` | सामान्य चैट, समानांतर एजेंट्स, अप्रूवल, आर्टिफैक्ट्स (`Antigravity 2.0 App` जैसा) |
| **IDE (VS Code जैसा)** | **`Prachetas Studio`** | `VSCodium` (`MIT`) + कस्टम Extension | कोडिंग, Visual Diff, टर्मिनल, Extensions/Providers पैनल (`Rule 25`) |
| **CLI** | **`prachetas`** | `OpenCode` (`MIT`, TypeScript/Bun) + Managed Config | टर्मिनल एजेंट, `ACP v1` (`opencode acp`), `@opencode/plugin` |
| **Mobile Companion** | **`Prachetas Mobile`** | `Flutter` (Android पहले) | Remote Control — चैट, लाइव प्रोग्रेस, `Approve/Reject`, नोटिफिकेशन |
| **AI & MCP Gateway** | **`Prachetas Core`** | `Bifrost` (`Apache-2.0`, Go) | 1 एंडपॉइंट → 23+ प्रदाता, Virtual Keys, बजट सीमा, Auto-Failover |
| **एकल पहचान (SSO)** | **`account.nasven.com`** | मौजूदा `OIDC 1.0 + PKCE S256` | सभी सतहों पर एक ही लॉगिन और `org_id` आइसोलेशन |

> [!NOTE]
> प्रारंभिक लाइव जाँच (`2026-12-27`): `registry.npmjs.org` पर `prachetas` व `@nasven/prachetas` दोनों `404` थे और अलग `NavaSanganakah-Multiventures/nasven-prachetas` repo अभी नहीं बनाया गया है (Stage 1 के लिए `nasven-system/prachetas/` तय)। DNS जाँच में `prachetas.ai` / `prachetas.dev` पर `NO_DNS` दिखा (पंजीकरण उपलब्धता की पुष्टि फिर भी रजिस्ट्रार पर करें), जबकि **`prachetas.com` और `prachetas.in` पर `HAS_DNS` (सक्रिय DNS रिकॉर्ड) मिला** — इन्हें उपलब्ध न मानें। पुरानी `Pracetas Information Solutions Pvt Ltd` (2000) Strike Off बताई गई है। अंतिम ट्रेडमार्क/लॉन्च से पहले **IP India (`tmrsearch.ipindia.gov.in`)**, **MCA** और डोमेन रजिस्ट्रार पर आधिकारिक जाँच अवश्य करें।

---

## 3. अंतिम Open-Source स्टैक और RAM बजट (8 GB मशीन)

| लेयर | चुना गया ओपन-सोर्स | लाइसेंस | भाषा | अनुमानित लोकल RAM |
|---|---|---|---|---|
| **Core Agent Engine** | `OpenCode` (`anomalyco/opencode`) | `MIT` | TypeScript / Bun *(Rust desktop pkg; TS Plugins)* | ~150 – 350 MB |
| **IDE Surface** | `VSCodium` + `Prachetas Studio` Extension | `MIT` | TypeScript | ~0.8 – 1.4 GB |
| **AI & MCP Gateway** | `Bifrost` (`maximhq/bifrost`) | `Apache-2.0` | Go | ~50 – 150 MB |
| **Desktop Agent App** | `Tauri v2` + मौजूदा `cowork` Web UI | `MIT`/`Apache-2.0` | Rust + Next.js | ~100 – 400 MB |
| **Mobile Companion** | `Flutter` *(Android पहले)* | `BSD-3` | Dart | फोन पर हल्का रिमोट |
| **कुल अनुमानित लोकल खपत** | — | — | — | **~1.5 – 2.5 GB** *(8 GB में ~5+ GB खाली)* |

> [!WARNING]
> **दिसम्बर 2026 सुरक्षा नोट — `LiteLLM` से बचें:** 2026 में `LiteLLM` पर दो गंभीर supply-chain हमले (मार्च 2026 में `v1.82.7/8`, 21 अक्टूबर 2026 में `v1.107.0` credential-stealer/RAT) और 18 दिसम्बर 2026 को 5 नई proxy-takeover/key-theft कमज़ोरियाँ उजागर हुई हैं। इसलिए AI गेटवे के रूप में **`Bifrost` (`Go`, `Apache-2.0`)** को ही लॉक किया गया है।

> [!TIP]
> **भविष्य में Cloud Scale (Stage 2–3):** `Daytona` जून 2026 से क्लोज़्ड-सोर्स हो चुका है। इसलिए पूर्ण ओपन-सोर्स स्व-होस्टिंग के लिए आगे **`Docker + gVisor (runsc)`** → **`E2B OSS / Firecracker microVMs`** → क्लाउड IDE हेतु **`Coder` (`coder/coder`)** और MCP/A2A सुरक्षा हेतु **`agentgateway`** उपयोग किए जाएँगे।

---

## 4. संपूर्ण 5-लेयर आर्किटेक्चर आरेख

```mermaid
flowchart TD
    subgraph L1["लेयर 1 — Client Surfaces (OIDC SSO: account.nasven.com)"]
        WEB["Prachetas Web + PWA (cowork)"]
        DESK["Prachetas Desktop (Tauri v2)"]
        MOB["Prachetas Mobile (Flutter)"]
        IDE["Prachetas Studio (VSCodium + Extension)"]
    end

    subgraph L2["लेयर 2 — Control Plane (nasven-system — Non-Executing, No Shell)"]
        API["core-api (Hono/Node + Approvals + Audit + /metrics)"]
        DB["Neon PostgreSQL (org_id Isolation)"]
        RELAY["Runner Relay (Outbound WSS + Short-Lived Token)"]
        API --- DB
        API --- RELAY
    end

    subgraph L3["लेयर 3 — Unified AI & MCP Gateway"]
        BIF["Bifrost Gateway (Go, Apache-2.0)"]
        P1["Google AI Studio (Gemini Free)"]
        P2["Groq (Free Tier)"]
        P3["OpenRouter (:free Models)"]
        P4["Kilo / Vertex / Sarvam / Vishtuti"]
        BIF --> P1
        BIF --> P2
        BIF --> P3
        BIF --> P4
    end

    subgraph L4["लेयर 4 — Protocol Bus (Zero Vendor Lock-in)"]
        ACP["ACP v1 (JSON-RPC) + MCP + SKILL.md"]
    end

    subgraph L5["लेयर 5 — Isolated Execution / Sandbox Plane"]
        RUN["Prachetas Local Runner (opencode acp)"]
        SBX["Future Scale: gVisor -> Firecracker (E2B OSS) / Coder"]
    end

    WEB --> API
    DESK --> API
    MOB --> API
    IDE --> API
    API --> BIF
    IDE --> ACP
    DESK --> RELAY
    RELAY --> RUN
    ACP --> RUN
    RUN --> BIF
    RUN -. "Stage 2-3" .-> SBX
```

---

## 5. रिपॉज़िटरी संरचना (Stage 1: एक ही `nasven-system` Monorepo + Isolated `prachetas/` फ़ोल्डर)

### Control Plane (मौजूदा `nasven-system` कोर)
* **कोई भारी बदलाव नहीं।** केवल:
  1. `Bifrost` गेटवे एकीकरण (प्रदाता बार-बार hardcode करने की जगह एक एंडपॉइंट)।
  2. चरण 3 में `core-api` में पतला **outbound WSS Runner Relay** (short-lived session token के साथ)।
  3. `langgraph_cowork/security.py` ज्यों का त्यों **fail-closed / non-executing** रहेगा।

### Isolated फ़ोल्डर: `nasven-system/prachetas/` *(One Auth व shared contracts के लिए; भविष्य में `git subtree split` से अलग repo संभव)*
* **मुख्य प्रोडक्शन सुरक्षा नियम:** `prachetas/` को मुख्य प्रोडक्शन Docker Compose (`api`, `heavy-worker`, `caddy`, `cloudflared`) में mount/execute नहीं किया जाएगा। `prachetas/**` के लिए अलग **path-filtered CI workflow** रहेगा ताकि मुख्य उत्पादों के PR धीमे न हों।
```text
prachetas/
├── LICENSE                          # अपना लाइसेंस + MIT/Apache-2.0 notices
├── NOTICE                           # OpenCode (MIT), Bifrost (Apache-2.0), VSCodium (MIT) क्रेडिट
├── infra/
│   └── bifrost/                     # Docker Compose + provider routing + virtual key templates
├── packages/
│   ├── protocol/                    # साझा ACP v1 + Runner WSS TypeScript types
│   ├── opencode-config/             # NASVEN managed config + @opencode/plugin (Rules/MCP/Providers)
│   └── runner/                      # हल्का Bridge: `opencode acp` + workspace jail + approval hook
├── apps/
│   ├── vscode-ext/                  # Prachetas Studio (VSCodium Extension — Rule 25 UI)
│   ├── desktop/                     # Prachetas Desktop (Tauri v2 wrapper + bundled runner)
│   └── mobile/                      # Prachetas Mobile (Flutter — Android Remote Control)
└── docs/
    ├── architecture.md
    ├── security-checklist.md
    └── provider-matrix.md
```

---

## 6. चरणबद्ध क्रियान्वयन रोडमैप (Phase 0 → Phase 4)

### Phase 0 — अनुबंध व कानूनी बुनियाद *(1–2 दिन)*
- [ ] `account.nasven.com` (OIDC), `Bifrost`, `ACP v1`, `MCP` व `SKILL.md` अनुबंध लॉक करें।
- [ ] IP India (`tmrsearch.ipindia.gov.in`), MCA, npm/GitHub व डोमेन पर `Prachetas` की आधिकारिक जाँच पूरी करें।
- [ ] `nasven-system/prachetas/` फ़ोल्डर में `LICENSE`, `NOTICE`, path-filtered CI और `Rule 20` के अनुरूप डिजिटल उत्पाद दस्तावेज़ीकरण जोड़ें।
- **Done कसौटी:** लिखित अनुबंध + साफ़ repo ढाँचा + नाम की आधिकारिक पुष्टि।

### Phase 1 — `Prachetas Core` (`Bifrost`) + `prachetas` CLI (`OpenCode`) *(सप्ताह 1)*
- [ ] `infra/bifrost/` में exact version/digest से पिन की हुई `Bifrost` इमेज चलाएँ।
- [ ] शुरुआत में **केवल 3 बिना-कार्ड फ्री API** जोड़ें:
  1. **Google AI Studio** (`Gemini Flash` / `Flash-Lite` / `Gemma 4`)
  2. **Groq** (`GPT-OSS 120B` / `Qwen`)
  3. **OpenRouter** (`:free` मॉडल — दैनिक 50 req/day सीमा)
- [ ] `Bifrost` में Virtual Keys, दैनिक बजट/रेट लिमिट और Auto-Failover सेट करें।
- [ ] `packages/opencode-config/` में OpenCode Managed Config (`nasven.com` से सर्व करने योग्य) बनाएँ, जो सीधे `Bifrost` से जुड़े।
- [ ] एक छोटा **`@opencode/plugin`** बनाएँ जो `NASVEN` नियम (`AGENTS.md` / `SKILL.md`) और `MCP` लोड करे।
- **Done कसौटी:** टर्मिनल में `prachetas` (`OpenCode` wrapper) सीधे `Bifrost` से चले; एक प्रदाता `429` दे तो अपने-आप दूसरे पर स्विच हो; और मास्टर API कुंजी कहीं भी लॉग/प्रॉम्प्ट में न जाए।

### Phase 2 — `runner` + `Prachetas Studio` (`VSCodium` Extension) *(सप्ताह 2–3)*
- [ ] `packages/runner/` बनाएँ:
  * `opencode acp` को child process के रूप में चलाए (`stdin`/`stdout` JSON-RPC ACP v1)।
  * सख्त workspace सीमा लागू करे (`.env*`, `secrets/`, SSH keys, और प्रोजेक्ट के बाहर के पथ ब्लॉक)।
  * `session/new`, `session/load`, `session/resume`, `session/fork`, `session/cancel` और permission requests को मानक इवेंट में बदले।
  * एक समय में नियंत्रित प्रक्रिया + timeout + clean cancel।
- [ ] `apps/vscode-ext/` में **`Prachetas Studio`** एक्सटेंशन (`VSCodium` / `Open VSX` संगत):
  * `Rule 25` के अनुरूप आपकी अपनी ब्रांडेड थीम व नाम।
  * साइडबार चैट + **Visual Diff Review** + **Approve / Reject** बटन।
  * **Providers & Extensions पैनल** (नए OpenAI-compatible प्रदाता, `Bifrost` virtual key और MCP जोड़ने हेतु)।
  * `account.nasven.com` से OIDC लॉगिन।
- **Done कसौटी:** `VSCodium` में `Prachetas Studio` खुले, OIDC लॉगिन हो, `opencode acp` से मल्टी-फ़ाइल कोड एडिट करे, Diff दिखाए, और किसी भी संवेदनशील कमांड से पहले अनुमति माँगे।

### Phase 3 — `Prachetas` Desktop (`Tauri v2`) + `Cowork` जुड़ाव *(सप्ताह 4–5)*
- [ ] `nasven-system` के `cowork` को `Bifrost` से जोड़ें (प्रदाताओं को बार-बार hardcode करने की जगह एक गेटवे)।
- [ ] `core-api` में सुरक्षित **outbound WSS Runner Relay** जोड़ें (short-lived scoped token, `org_id` isolation, `cowork-approvals` इंटीग्रेशन)।
- [ ] `apps/desktop/` में **`Tauri v2`** ऐप बनाएँ जो `cowork` वेब UI + लोकल `runner` को साथ रखे (~100–250 MB RAM, इलेक्ट्रॉन नहीं)।
- **Done कसौटी:** **Normal Chat / Agent Manager (`Prachetas`)** और **IDE (`Prachetas Studio`)** दोनों एक ही खाते, नियमों और अप्रूवल सिस्टम से जुड़कर समानांतर काम करें।

### Phase 4 — `Prachetas Mobile` (`Flutter`) + Cloud Scale *(बाद में)*
- [ ] `apps/mobile/` (**`Flutter`**, Android पहले): केवल **Remote Control** (चैट, लाइव स्ट्रीम, `Approve/Reject`, पुश नोटिफिकेशन — भारी कोडिंग डेस्कटॉप/सर्वर पर)।
- [ ] स्केलिंग आने पर Stage 2 (**Docker + `gVisor`** पूल) और Stage 3 (**`E2B` OSS / `Firecracker` microVMs** + **`Coder`** CDE + `Neon` `RANGE` partitioning per `Rule 10`)।

---

## 7. स्केलिंग मैट्रिक्स (Stage 1 → Stage 3)

| चरण | यूज़र पैमाना | सक्रिय इन्फ्रास्ट्रक्चर | मुख्य नियंत्रण |
|---|---|---|---|
| **Stage 1 (अभी)** | **1 – 20** | `Bifrost` (1 कंटेनर) + `cowork` + Local `opencode acp` Runner + `Prachetas Studio` Ext | Virtual keys, फ्री टियर फ़ेलओवर, लोकल अनुमति |
| **Stage 2 (Growth)** | **20 – 500** | वही + `Tauri v2` Desktop + `Flutter` Mobile + **Docker + `gVisor`** Worker पूल | प्रति-`org_id` बजट कैप, ऑडिट लॉग, रेट लिमिट |
| **Stage 3 (Enterprise)** | **500 – 10,000+** | `Bifrost` क्लस्टर + **`E2B` OSS (`Firecracker`)** microVMs + **`Coder`** CDE + BYOC | हार्डवेयर आइसोलेशन, `RANGE` partitioning, SLA व टेलीमेट्री |

---

## 8. 7 अनिवार्य सुरक्षा एवं अनुपालन नियम

1. **Zero-Trust Scoped Keys:** एजेंट प्रॉम्प्ट या सैंडबॉक्स में कभी भी मास्टर API key या OAuth token न जाए — केवल `Bifrost` की सीमित **Virtual Key**।
2. **Third-Party ToS अनुपालन:** `Antigravity` के OAuth टोकन को कभी किसी प्रॉक्सी/सर्वर में न निकालें। लोकल उपयोग में केवल unmodified `agy acp` / `agy -p` ही आधिकारिक रूप से अनुमत हैं; सर्वर साइड के लिए सीधी Gemini API / Vertex AI कुंजी रखें।
3. **Human-in-the-Loop Gate:** फ़ाइल डिलीट, `git push`, प्रोडक्शन बदलाव, या डिप्लॉय से पहले **`cowork-approvals`** अनुमोदन अनिवार्य।
4. **DNS-Pinned Egress / SSRF Guard:** सभी बाहरी गेटवे, MCP व कस्टम URL कॉल्स पर केवल HTTPS, DNS pinning और निजी/लूपबैक IP ब्लॉक (जैसे `#837`, `#843`, `#844` में लागू है)।
5. **Supply-Chain Hardening:** सभी Docker इमेज व पैकेज **exact version / digest** से पिन करें, CI में `SBOM` व vulnerability स्कैन चलाएँ, बिना समीक्षा के ऑटो-अपडेट बंद रखें।
6. **Observability & Audit:** हर कॉल पर `X-Request-Id`, `org_id`, मॉडल, टोकन खर्च, अवधि और टूल अनुमोदन लॉग (`Prometheus /metrics` + `Rule 15`)।
7. **ओपन-सोर्स क्रेडिट व `Rule 20`:** हर वितरण में `OpenCode (MIT)`, `Bifrost (Apache-2.0)`, `VSCodium (MIT)` की मूल नोटिस फ़ाइल रखें; Microsoft के VS Code ट्रेडमार्क/लोगो/Marketplace के बजाय `Open VSX` का उपयोग करें।

---

## 9. 2027 फ़ोकस और अनुशासन नियम (सबसे ज़रूरी)

आपकी `nasven-system` ऑडिट और 2027 के लक्ष्यों को ध्यान में रखते हुए:
1. **एक समय में एक चरण:** जब तक **Phase 1** पूरी तरह काम न करे, Phase 2–4 का कोड शुरू न करें।
2. **मुख्य राजस्व उत्पाद न रोकें:** `nasven-astrology`, `nasven-astrology-offline` और `SISFS / AWS Activate` की प्रगति के साथ **तय समय-सीमा (time-box)** में ही `nasven-prachetas` पर काम करें।
3. **फ्री API मर्यादा:** फ्री टियर केवल डेवलपमेंट, टेस्टिंग और व्यक्तिगत उपयोग के लिए हैं; संवेदनशील सीक्रेट्स/प्राइवेट कोड उन पर न भेजें जहाँ डेटा-प्रशिक्षण लागू हो।
4. **कोई नया VS Code Fork नहीं:** तब तक `Code - OSS` का पूरा fork न करें जब तक टीम, राजस्व/फंडिंग और 16–32 GB बिल्ड इन्फ्रास्ट्रक्चर उपलब्ध न हो।

---

## 10. वर्तमान स्थिति व अगला निर्णय

योजना (`PLANNED`) तैयार और दस्तावेज़ीकृत है। **Director निर्णय (2026-12-27):** अभी नया कोड या नया repo न बनाकर **पहले मौजूदा मुख्य उत्पादों पर ध्यान रहेगा**; जब `Prachetas` पर काम शुरू हो:
1. **`Phase 0`:** IP India / MCA / डोमेन रजिस्ट्रार की अंतिम जाँच पूरी करें और `nasven-system/prachetas/` की `LICENSE`/`NOTICE`/path-filtered CI संरचना बनाएँ।
2. **`Phase 1` (लोकल प्रोटोटाइप):** इसी `nasven-system/prachetas/` फ़ोल्डर में (प्रोडक्शन Compose को बिल्कुल बिना छुए) `infra/bifrost` + `packages/opencode-config` + छोटा `@opencode/plugin` तैयार करें। *(आगे वितरण बड़ा होने पर `git subtree split` से अलग repo निकाला जा सकता है।)*

# NASVEN Cowork — अलग VPS deployment guide

## वास्तुकला (architecture) — core-api ही एकमात्र द्वार है

```
Browser ──HTTPS──► core-api (VPS-A, api.nasven.com)
                     │  /api/v1/cowork/*  (JWT auth, usage tracking)
                     │  COWORK_LANGGRAPH_URL + x-cowork-secret
                     ▼  (private network only)
                   LangGraph सेवा (VPS-B, यह folder) — कभी public नहीं
                     │
                     └──► Gemini API (google-genai)
```

- Browser/उपयोगकर्ता **कभी सीधे LangGraph API को call नहीं करते** — सारी
  chat, streaming, schedules और skills core-api के ज़रिए जाती हैं।
- LangGraph सेवा अपने आप में users नहीं रखती; पहचान और डेटा (agents,
  skills, schedules, knowledge, conversations, usage-events) core-api के
  PostgreSQL (migrations 0089–0093) में हैं।
- यह सेवा अलग VPS पर इसलिए है ताकि AI runs का CPU/RAM बोझ मुख्य
  core-api होस्ट से अलग रहे और दोनों स्वतंत्र रूप से scale/restart हों।

## आकार (sizing)

- न्यूनतम: 2 vCPU / 4 GB RAM (langgraph dev server + DeepAgents सामान्य
  वार्ता के लिए पर्याप्त)
- अनुशंसित: 4 GB RAM से ऊपर, ताकि skill_agent के लंबे runs पर दबाव न आए
- डिस्क: 10 GB (image ~1 GB + `.langgraph_api` volume + logs)
- `COWORK_SKILL_EXECUTE` production में **बंद** रहता है, इसलिए इस होस्ट पर
  Node की ज़रूरत नहीं (scripts पढ़ी जाती हैं, चलाई नहीं जातीं)

## पहली बार स्थापित करना (VPS-B पर)

```bash
git clone <repo> nasven-system && cd nasven-system/backend/services/heavy-worker/langgraph_cowork
cp .env.example .env   # COWORK_LANGGRAPH_SECRET मज़बूत अदृश्यमान मान से भरें (+ GOOGLE_API_KEY/MODEL)
docker compose up -d --build
curl -s http://127.0.0.1:2024/ok
```

`.env` में होना चाहिए: `GOOGLE_API_KEY`, `GOOGLE_MODEL` (जैसे
`gemini-3.5-flash-lite`), `COWORK_LANGGRAPH_SECRET` (लंबा random मान),
`LANGSMITH_TRACING=false`। `COWORK_SKILL_EXECUTE` खाली छोड़ें — production
में यह flag **अनदेखा** रहता है (shell बंद ही रहता है)।

compose में `COWORK_LANGGRAPH_ENV=production` पहले से है — secret न हो तो
सेवा **शुरू ही नहीं होती** (`COWORK_SECURITY_FATAL`, fail-closed), चुपचाप
open नहीं होती। marker की गलत spelling (`prod`, `live`) भी production मानी
जाती है — केवल `dev/development/local/test` ही dev हैं। local `langgraph
dev` के लिए `.env` में `COWORK_LANGGRAPH_ENV=development` रखें।

```bash
python test_security.py   # fail-closed matrix (auth/exec/deny patterns)
```

## GitHub Actions से deployment (आधिकारिक तरीका)

सब कुछ GitHub Actions से होता है — नियम **Rule 24**
(`rules/24-github-actions-secrets-mandatory.md`): हर secret का एकमात्र
स्रोत GitHub Repository Secrets हैं। Oracle VPS के नाम pattern से हैं —
`ORACLE_HOST` (public IP), `ORACLE_USERNAME`, `ORACLE_SSH_KEY` — और साथ
में `GOOGLE_API_KEY` + `COWORK_LANGGRAPH_SECRET`। ये पाँचों Required हैं;
workflow "Secrets Audit — Rule 24" इनकी मौजूदगी जाँचता है।

- **Actions → Deploy Cowork LangGraph — Oracle VPS → Run workflow**:
  यह workflow Oracle पर repo pull करता है, `langgraph_cowork/.env`
  GitHub secrets से लिखता है, `docker-compose.oracle.yml` override के
  साथ service चालू करके `/ok` health जाँचता है, फिर AWS core-api VPS
  (VPS-A) की `.env` में `COWORK_LANGGRAPH_URL=http://<ORACLE_HOST>:2024`
  और वही secret लिखकर api container को recreate करता है — और AWS से
  Oracle तक पहुँच भी वहीं साबित करता है।
- Oracle पर Docker न हो तो workflow पहली बार में official installer से
  उसे लगा भी देता है।
- local/manual तरीका (ऊपर वाला `docker compose up`) केवल आपात स्थिति
  के लिए है — `.env` के मान हमेशा GitHub secrets से ही लें।

## नेटवर्क / firewall

- Port 2024 को **कभी public interface पर बेधड़क न खोलें**:
  - core-api उसी VPS पर हो तो compose का loopback bind (`127.0.0.1:2024`) ही रहने दें।
  - core-api दूसरे VPS पर हो तो: दोनों hosts को provider private network /
    WireGuard / Tailscale से जोड़ें, और firewall में 2024 केवल core-api के
    private IP से allow करें (`ufw allow from <core-api-private-ip> to any port 2024`).
  - core-api **AWS** पर और यह सेवा **Oracle** पर हो (cross-cloud, private
    network उपलब्ध नहीं) तो: `docker-compose.oracle.yml` override से
    `2024:2024` publish करें, और Oracle Security List + host ufw में 2024
    **केवल AWS VPS के public IP से** allow करें (`0.0.0.0/0` कभी नहीं)।
    `x-cowork-secret` auth हर request पर फिर भी ज़रूरी रहता है।
- core-api env: `COWORK_LANGGRAPH_URL=http://<private-ip>:2024` और वही
  `COWORK_LANGGRAPH_SECRET` जो यहाँ `.env` में है।

## सुरक्षा (hardening) — 2026 audit के बाद

- **auth fail-closed**: production में secret के बिना service boot ही नहीं
  होती; हर request पर `hmac.compare_digest` (byte-wise, timing-safe)।
  गैर-ASCII header 401 देता है, 500 नहीं।
- **exec interlock**: `COWORK_SKILL_EXECUTE=1` केवल non-production marker
  पर लागू होता है; production में flag होते हुए भी shell बंद।
- **read-only sandbox**: skill agent `FilesystemBackend` virtual_mode=True
  में चलता है; `.env*`, `.langgraph_api/**`, `auth.py`, `security.py`,
  Docker/compose files read-deny हैं — checkpoint में बैठे दूसरे users के
  prompts agent पढ़ नहीं सकता।
- **container**: non-root (uid 10001), `cap_drop: ALL`; deploy workflow
  मौजूदा `langgraph-data` volume का ownership बदलकर ही शुरू करता है।
- **port gate**: deploy workflow, GitHub runner (बाहरी IP) से 2024 खोलकर
  देखता है — खुला मिला तो deploy **fail** (Security List leak पकड़ता है)।
- **deps pinned**: `requirements.txt` exact versions (langgraph 1.3.3,
  langgraph-cli 0.5.1, deepagents 0.7.53, langchain-google-genai 4.6.0,
  google-genai 3.10.0) — upstream default बदलने से sandbox चुपचाप कमज़ोर
  नहीं होगा।
- **fail loud**: production में key invalid/quota खत्म हो तो demo जवाब नहीं
  — साफ़ error (demo reply केवल dev में); skill graph build fail हो तो
  production में startup fail, silent chat alias नहीं।

## core-api (VPS-A) की तरफ़

- Migrations 0089–0093 लगाएँ (0093 = usage events)।
- `/api/v1/cowork/status` पर `configured/reachable/secretConfigured` तीनों
  हरे होने चाहिए; विन्यास पेज पर भी यही दिखता है।
- सेवा ऊपर न हो तो chat साफ़ 503 देती है — core-api कभी crash नहीं करता।

## उपयोग ट्रैकिंग (usage tracking)

हर महत्वपूर्ण क्रिया `cowork_usage_events` में दर्ज होती है (संदेश,
stream, असफल रन, नियत चालन, connector घटनाएँ, token गिनती, latency)।
उपयोगकर्ता अपना सारांश `/api/v1/cowork/usage/me` और विन्यास पेज से देखता
है; मंच-व्यापी सारांश केवल OWNER/ADMIN के लिए
`/api/v1/cowork/usage/admin/overview` पर है।

## अपडेट / rollback

- अपडेट: `git pull` (इस folder) → `docker compose up -d --build` → healthcheck हरा देखिए।
- Rollback: पिछली image पर लौटें — `docker tag` से पिछला build रखें, या
  `git checkout <पिछला-commit> -- backend/services/heavy-worker/langgraph_cowork` करके rebuild करें।
  डेटा core-api में है, इसलिए rollback से वार्तालाप/डेटा सुरक्षित रहते हैं;
  केवल graph व्यवहार पिछला होगा।

## बैकअप

- `.env` का सुरक्षित बैकअप (secret + API key)।
- `langgraph-data` volume (`/app/.langgraph_api`) — dev server की checkpoint
  स्थिति; नियमित स्नैपशॉट लें। (Licensed `langgraph up` + Postgres पर जाने
  पर यह Postgres बैकअप में बदल जाएगा।)
- core-api का PostgreSQL बैकअप ही असली डेटा का बैकअप है।

## निगरानी

- Container healthcheck (`/ok`) + `docker compose ps` में healthy स्थिति।
- core-api logs में `cowork_usage_record_failed` / scheduler त्रुटियाँ देखिए।
- उपयोग वृद्धि admin overview से; अचानक टोकन-विस्फोट हो तो quota caps
  (प्रति-user सीमाएँ) पहले से लागू हैं।

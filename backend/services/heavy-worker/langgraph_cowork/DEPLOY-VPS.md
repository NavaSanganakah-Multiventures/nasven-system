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
`LANGSMITH_TRACING=false`। `COWORK_SKILL_EXECUTE` खाली छोड़ें।

compose में `COWORK_LANGGRAPH_ENV=production` पहले से है — secret न हो तो
`auth.py` fail-closed रहता है (401), सेवा चुपचाप open नहीं होती।

## नेटवर्क / firewall

- Port 2024 को **कभी public interface पर न खोलें**:
  - core-api उसी VPS पर हो तो compose का loopback bind (`127.0.0.1:2024`) ही रहने दें।
  - core-api दूसरे VPS पर हो तो: दोनों hosts को provider private network /
    WireGuard / Tailscale से जोड़ें, और firewall में 2024 केवल core-api के
    private IP से allow करें (`ufw allow from <core-api-private-ip> to any port 2024`).
- core-api env: `COWORK_LANGGRAPH_URL=http://<private-ip>:2024` और वही
  `COWORK_LANGGRAPH_SECRET` जो यहाँ `.env` में है।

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

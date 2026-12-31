# NASVEN Cowork — LangGraph service

Python graphs that core-api calls over HTTP (`COWORK_LANGGRAPH_URL`).
This service owns **no users and no database** — identity, agents, skills
registry, schedules, AI provider credentials and knowledge bases all live in
core-api (migrations 0089–0096). Checkpoints are the LangGraph dev/production
server's own.

## Graphs

| Graph | Kaam |
|---|---|
| `chat_agent` | Saamanya chat — configured AI provider per request, warna google-genai direct (image blocks sahit); bina key ke dev demo fallback |
| `skill_agent` | DeepAgents + `skills/` — `SKILL.md` frontmatter se discovery, kaam aane par poori skill padhna. Production me backend **read-only** hai (koi shell); `COWORK_SKILL_EXECUTE=1` sirf local trusted dev ke liye hai |
| `smoke_agent` | Checkpoint + approval interrupt ka saboot |

## AI providers (per request)

Users apni API keys Cowork settings me jodte hain. core-api unhe encrypted
(AES-256-GCM) rakhta hai aur har run par loopback headers se bhejta hai:

`x-cowork-ai-provider`, `x-cowork-ai-model`, `x-cowork-ai-key`,
`x-cowork-ai-project`, `x-cowork-ai-location`, `x-cowork-ai-region`

`auth.py` inhe verify ke baad transient `langgraph_auth_user` par rakhta hai
(langgraph_api ise checkpoint me persist nahi karta). `graph.py` ka
`DynamicProviderMiddleware` aur `_chat_reply` us user se per-run model banate
hain: Sarvam AI, Vertex AI, Oracle Cloud AI, Groq, OpenCode aur Gemini.
Provider configure na ho to env default (`GOOGLE_API_KEY` / `GOOGLE_MODEL`)
chalta hai; production me bina key ke run loudly fail hota hai. Raw keys
logs, checkpoint ya responses me kabhi nahi jaati.

## Skills folder

`skills/<skill-name>/SKILL.md` (YAML frontmatter `name:` + `description:`
zaroori hai) aur saath me `scripts/`, `references/` ja sakte hain.
Yeh folder system skills ke liye hai (abhi khali — `.gitkeep`).

UI se bani user skills core-api DB me registry hoti hain aur **core-api unhe usi user ke runs me inject karta hai**
(per-user isolation — shared folder sync jaan-bujh kar nahi hai, cross-tenant leak hota). Is folder ki files sirf
system skills hain.

## Chalao (local)

```powershell
# is folder me .env banao (.env.example dekho), phir:
pip install -r requirements.txt   # is folder ki apni deps (heavy-worker wali alag hai)
langgraph dev --port 2024
```

Health: `GET http://localhost:2024/ok`

## core-api side

core-api env me set karo:

```
COWORK_LANGGRAPH_URL=http://127.0.0.1:2024
```

Bina iske `/api/v1/cowork/status` par `configured:false` dikhega aur chat
endpoints saaf 503 error denge — UI tootegi nahi.

## Production checklist

1. `COWORK_LANGGRAPH_SECRET` dono taraf (core-api + yahan) ek sa — `auth.py`
   `x-cowork-secret` header verify karta hai; unset = dev-open, prod me zaroor set karein.
2. Ye seva public internet par kabhi expose na karein — loopback/private network
   hi kaafi hai (sirf core-api ko pahunchni chahiye).
3. `COWORK_SKILL_EXECUTE` prod me **unset** rakhein (read-only backend).
4. Migrations 0089–0096 deploy pipeline se lagayein; pehle core-api, phir ye seva.
5. Ye seva heavy-worker image me nahi hai (us image ki deps compat alag hai) —
   iske liye alag container/env banayein jahan `requirements.txt` (is folder wali) lage.

## PostgreSQL checkpoint rehearsal (CI only)

The Cowork graph checkpoint recovery workflow builds the existing runtime image
and checks that required modules load with production security gates. A separate
test image adds the pinned PostgreSQL checkpointer and uses disposable PostgreSQL
on an internal Docker network, with no published ports or external AI calls.

Three fresh containers use the actual smoke and chat graph builders: prepare a
Hindi lesson and pause for approval, resume and stream the approval plus the
next chat turn, then verify the saved state from a third process. The draft must
not run again after its committed checkpoint. The separate lesson pilot covers
conditional exports and duplicate delivery. This rehearsal does **not** enable
PostgreSQL in the production runtime or verify LangGraph HTTP wait/stream
compatibility, actual AI inference, multi-tenant authorization, Cloud Run or
Neon permissions. Those remain separate migration gates.

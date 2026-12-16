# NASVEN Cowork — LangGraph service

Python graphs that core-api calls over HTTP (`COWORK_LANGGRAPH_URL`).
This service owns **no users and no database** — identity, agents, skills
registry, schedules and knowledge bases all live in core-api (migration
0089). Checkpoints are the LangGraph dev/production server's own.

## Graphs

| Graph | Kaam |
|---|---|
| `chat_agent` | Saamanya chat — google-genai direct (image blocks sahit), bina key ke demo fallback |
| `skill_agent` | DeepAgents + `skills/` — `SKILL.md` frontmatter se discovery, kaam aane par poori skill padhna. Production me backend **read-only** hai (koi shell); `COWORK_SKILL_EXECUTE=1` sirf local trusted dev ke liye hai |
| `smoke_agent` | Checkpoint + approval interrupt ka saboot |

## Skills folder

`skills/<skill-name>/SKILL.md` (YAML frontmatter `name:` + `description:`
zaroori hai) aur saath me `scripts/`, `references/` ja sakte hain.
Abhi do built-in jyotish skills hain:
`samagra-jyotish-vishleshan-paddhati`, `jyotish-ganana-engine`.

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
4. Migrations 0089–0091 deploy pipeline se lagayein; pehle core-api, phir ye seva.
5. Ye seva heavy-worker image me nahi hai (us image ki deps compat alag hai) —
   iske liye alag container/env banayein jahan `requirements.txt` (is folder wali) lage.

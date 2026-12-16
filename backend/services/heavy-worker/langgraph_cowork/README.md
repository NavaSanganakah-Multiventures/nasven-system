# NASVEN Cowork — LangGraph service

Python graphs that core-api calls over HTTP (`COWORK_LANGGRAPH_URL`).
This service owns **no users and no database** — identity, agents, skills
registry, schedules and knowledge bases all live in core-api (migration
0089). Checkpoints are the LangGraph dev/production server's own.

## Graphs

| Graph | Kaam |
|---|---|
| `chat_agent` | Saamanya chat — google-genai direct (image blocks sahit), bina key ke demo fallback |
| `skill_agent` | DeepAgents + `skills/` — `SKILL.md` frontmatter se discovery, kaam aane par poori skill padhna, `scripts/*.mjs` execute tool se chalana |
| `smoke_agent` | Checkpoint + approval interrupt ka saboot |

## Skills folder

`skills/<skill-name>/SKILL.md` (YAML frontmatter `name:` + `description:`
zaroori hai) aur saath me `scripts/`, `references/` ja sakte hain.
Abhi do built-in jyotish skills hain:
`samagra-jyotish-vishleshan-paddhati`, `jyotish-ganana-engine`.

UI se bani user skills core-api DB me registry hoti hain; unhe is folder
me sync karna agla charan hai (abhi executing skills sirf yahan ki hain).

## Chalao (local)

```powershell
# is folder me .env banao (.env.example dekho), phir:
pip install -r ../requirements.txt   # langgraph/deepagents lines samet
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

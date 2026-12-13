# AI Providers — Cloud Today, Rented GPU Node Next

**Module:** `modules/ai` · **Endpoints:** `GET /api/v1/ai/config`, `GET /api/v1/ai/capabilities`
**Brand:** NASVEN · **Rules:** 08 §9/§10 (adapters, no auto-provisioning), 15 §1 (one stack)

---

## 1. What runs today

| Provider | Model | Where | Needs |
| :-- | :-- | :-- | :-- |
| Zoho Catalyst AI | `catalyst-zia-v2` | Zoho cloud | `CATALYST_PROJECT_ID`, `CATALYST_AI_TOKEN` |
| Google Gemini | `gemini-2.5-flash` | Google cloud | `GEMINI_API_KEY` |
| Cloudflare Workers AI | `@cf/openai/gpt-oss-120b` via Responses API (low reasoning; fallbacks: `llama-3.3-70b-instruct-fp8-fast`, `llama-3.1-8b-instruct-fast`); override via `CLOUDFLARE_AI_MODEL` | Cloudflare edge | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` |
| **Local (ours)** | `qwen2.5:7b-instruct` (configurable) | **Rented GPU node** | `LOCAL_AI_ENABLED`, `LOCAL_AI_BASE_URL` |
| Deterministic | — | In-process | nothing — always answers |

Chain: `cloudflare → gemini → local → catalyst → deterministic` (direct-first since
2026-12-13: Workers AI and Gemini are called over their plain REST APIs —
`api.cloudflare.com/.../ai/run/...` and `generativelanguage.googleapis.com/...` —
with no AI-gateway intermediary; Zoho Catalyst is a late fallback only). A provider
that is not configured (or not reachable) is **skipped**, so the chain degrades
instead of failing.

The AI Staff policy compiler is cheaper than this table suggests: it tries its own
deterministic parser first and only calls the orchestrator for sentences it cannot parse.

---

## 2. Why a second (rented) VPS

The main VPS is sized for the API, PostgreSQL, Caddy and the Python worker. Running an
LLM there would compete for the same RAM/CPU and put production at risk. So inference
lives on its own box:

```
   Main VPS (api.nasven.com)                 Rented GPU node (e.g. 10.100.0.5)
   ┌──────────────────────────┐   WireGuard  ┌──────────────────────────────┐
   │ core-api :3000           │◄───tunnel───►│ Ollama / vLLM :11434 / :8000 │
   │ heavy-worker :8000       │  (private)   │ 8B chat + embeddings + STT   │
   │ PostgreSQL :5432         │              │ no public ports, no SSH keys │
   └──────────────────────────┘              └──────────────────────────────┘
```

* **Private only.** The node binds to `127.0.0.1` + its WireGuard IP. No public port,
  no Caddy route, no internet-exposed model endpoint.
* **One-way dependency.** If the node dies, `local` becomes `UNAVAILABLE`, the chain
  falls back to cloud, and the product keeps working. It is never a hard dependency.
* **Data stays in India** if the node is rented in an Indian region — that is the whole
  sovereignty argument for paying for it.

### Sizing (small models, real numbers)

| Node | Runs comfortably | Rough rent |
| :-- | :-- | :-- |
| 1× 24 GB GPU (L4 / A5000 / 4090 class), 32 GB RAM, 4 vCPU | 7B–8B chat at Q4 (~5–6 GB), embeddings (~2 GB), Whisper small (~1 GB) | ₹18k–35k / month |
| 2× 24 GB (or 1× 48 GB) | 14B chat, bigger batches, voice pipeline in parallel | ₹40k–70k / month |
| 1× 16 GB | 3B–7B chat only, no voice | ₹12k–20k / month |

Start with the smallest node that can hold 8B + embeddings. Move up only when the
`nasven_llm_tokens_total` numbers say cloud spend has crossed the rent.

---

## 3. Provisioning is a human step (Rule 08 §10)

**The platform never installs anything.** No `apt`, no `ollama pull`, no container start,
no port opening from application code, CI/CD, or a cron. There is no such code path, and
`GET /api/v1/ai/capabilities` always reports `installable: false`.

A human prepares the node once:

```bash
# On the RENTED node (never on the main VPS)
curl -fsSL https://ollama.com/install.sh | sh          # or vLLM in a container
ollama pull qwen2.5:7b-instruct                        # chat
ollama pull bge-m3                                     # embeddings (later)
# bind to the private interface only
sudo systemctl edit ollama      # Environment="OLLAMA_HOST=10.100.0.5:11434"
sudo ufw allow from 10.100.0.1 to any port 11434 proto tcp
```

Then, on the main VPS `.env` (and only then):

```bash
LOCAL_AI_ENABLED=true
LOCAL_AI_BASE_URL=http://10.100.0.5:11434
LOCAL_AI_MODEL=qwen2.5:7b-instruct
LOCAL_AI_TIMEOUT_MS=20000
# optional, for vLLM: LOCAL_AI_TOKEN=<token>
```

Nothing else changes: `pm2 restart nasven-core-api` and `GET /api/v1/ai/capabilities`
flips `local` from `COMING_SOON` to `AVAILABLE`.

---

## 4. Capability states (what the dashboard shows)

| State | Meaning | What the UI should say |
| :-- | :-- | :-- |
| `AVAILABLE` | Configured and answering | Ready |
| `NOT_CONFIGURED` | Cloud key missing in `.env` | Add API key |
| `COMING_SOON` | Not provisioned yet (today's `local`) | **Coming soon** |
| `UNAVAILABLE` | Enabled but the node did not answer | Node offline — check the mesh |

`GET /api/v1/ai/capabilities` returns `{ provider, state, model, installable: false, note }`
per provider. The dashboard renders this verbatim — no fake "installing…" spinners.

---

## 5. Rolling it out

1. **Phase A (done):** adapter + capability report + `COMING_SOON`. Cloud chain unchanged,
   zero behaviour change on the VPS.
2. **Phase B:** rent the node, provision it by hand (Section 3), flip the env, verify with
   `/capabilities` and one `POST /api/v1/ai/generate` call.
3. **Phase C:** move `local` to the front of the chain for cheap task classes (planning,
   summaries, Hindi answers) via `PUT /api/v1/ai/config`
   (`{"priorityChain": ["local","gemini","cloudflare","catalyst","deterministic"]}`).
   Keep a cloud model for code generation and hard reasoning.
4. **Phase D:** add embeddings + Whisper on the same node, then the voice pipeline.

---

## 6. Verification

```bash
# Today (no node): local must be COMING_SOON, nothing installed
curl -s -H "Authorization: Bearer $TOKEN" http://127.0.0.1:3000/api/v1/ai/capabilities | jq

# After provisioning: local must be AVAILABLE and answer
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"prompt":"Do line me batao ki aaj ki attendance kitni hai","provider":"local"}' \
  http://127.0.0.1:3000/api/v1/ai/generate | jq '.data.provider'

npx tsx backend/tests/test-ai-providers.ts
```

## 7. Known gaps

* No token/cost meter yet (`ai_usage_meter` is planned) — until then, compare cloud spend
  with the rent manually before moving the chain.
* `local` is not yet used for embeddings (knowledge base, Phase 3 of AI Staff).
* No GPU fallback node: if the rented box is down, cloud takes over silently — acceptable,
  but the dashboard must show `UNAVAILABLE`, which it does.

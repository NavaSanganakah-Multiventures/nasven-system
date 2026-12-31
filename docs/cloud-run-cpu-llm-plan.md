# Plan: Hosting a 4B Open-Weights LLM on Google Cloud Run (CPU-Only)

**Status:** PROPOSED (Architecture & Deployment Plan — no runtime code changes in this PR)  
**Target Integration:** NASVEN Cowork (`local_ai` provider in `backend/services/heavy-worker/langgraph_cowork/graph.py`)  
**Policy Note:** Per `rules/05-deployment.md` and `infrastructure/DEPLOYMENT-PORTABILITY.md`, production Core API and frontends remain on the VPS Docker stack and Cloudflare Workers. This proposal requires explicit Director approval and a deployment policy change before rollout. It considers an isolated, standalone OpenAI-compatible inference service on Cloud Run consumed via `VISHTUTI_BASE_URL`.

---

## 1. Objective

Run a small (~3B–4B parameter, 4-bit quantized) open-weights model on **Google Cloud Run (CPU-only)** to handle normal chat and basic tool calling (`tools` / `tool_calls`) over an OpenAI-compatible `/v1/chat/completions` endpoint, keeping costs minimal using `min-instances=0` and Cloud Run's monthly free tier.

---

## 2. Target Architecture

```text
Cowork Core API (VPS)
  └─► LangGraph Cowork (Oracle VPS / Heavy Worker)
        └─► local_ai (ChatOpenAI via VISHTUTI_BASE_URL + VISHTUTI_TOKEN)
              └─► Cloud Run Service: nasven-llm-cpu (CPU-only, min-instances=0)
                    ├─ Auth check (Bearer token)
                    └─ llama.cpp server (llama-server --jinja)
                         └─ 4B Q4_K_M GGUF (e.g., Qwen3-4B / Qwen2.5-3B-Instruct)
```

### Why `llama.cpp` (`llama-server`) over `vishtuti/server.py`
- The existing `infrastructure/vishtuti/server.py` is designed for ~125M–131M plain-text completions (`max_length=768`, `max_tokens=128`) and does not support OpenAI `tools` / `tool_calls` schemas.
- `llama-server` (with `--jinja` chat template support) or `Ollama` natively exposes `/v1/chat/completions` with OpenAI-compatible tool calling and SSE streaming (`stream=true`).

---

## 3. Hardware Sizing & Model Selection (CPU-Only)

- **Model Size:** 3B–4B parameters in `Q4_K_M` GGUF format (~2.2–2.8 GB file size).
- **Recommended Cloud Run Container:**
  - **vCPU:** `8 vCPU` (or `4 vCPU` for slower, lower-burn testing)
  - **Memory:** `16 GiB RAM` (covers ~2.8 GB weights + KV cache for `4096`–`8192` context + OS overhead)
  - **Concurrency:** `1`–`2` per instance (prevents CPU thread contention during token generation)
  - **Timeout:** `300s` (default) or up to `600s` for long tool-calling turns
  - **Scaling:** `min-instances=0`, `max-instances=1` (cost cap)
- **Expected Performance:** ~8–15 tokens/sec on 8 vCPU (suitable for normal chat and single-step tool calls; multi-step agent loops will take 15–45 seconds per turn).
- **Cold Start Mitigation:** Bake the GGUF model file directly into the container image so Cloud Run does not download ~2.5 GB from Hugging Face on every cold start.

---

## 4. Free Tier & Billing Comparison (Instance-Based vs Request-Based)

Cloud Run offers higher raw monthly free-tier numbers for **Instance-Based** billing, but the billing window behaves differently:

| Metric | Instance-Based Billing | Request-Based Billing (Default) |
| :--- | :--- | :--- |
| **Free vCPU-seconds / month** | **240,000 vCPU-s** | **180,000 vCPU-s** |
| **Free Memory / month** | **450,000 GiB-s** | **360,000 GiB-s** |
| **Free Requests / month** | N/A (no per-request fee) | **2,000,000 requests** |
| **When billing ticks** | Entire container lifetime (including ~15 min idle before scale-to-zero) | Only during active request execution (+ startup/shutdown) |
| **CPU quota upper bound at `8 vCPU`** | ~8.33 hours/month of total container uptime | ~6.25 hours/month of pure active generation time |
| **CPU quota upper bound at `4 vCPU`** | ~16.67 hours/month of total container uptime | ~12.50 hours/month of pure active generation time |

> **Key Takeaway:**
> - Actual hours are capped by the smaller of CPU-seconds divided by vCPU and GiB-seconds divided by allocated GiB, divided by 3600. With 8 GiB and 4 vCPU the respective ceilings are 15.625 and 12.5 hours before shared usage or regional pricing adjustments.
> - **Instance-Based** gives a larger raw quota (240k vs 180k vCPU-s) and avoids CPU throttling between requests, which helps if the server runs background health/cache tasks. However, if chats are sporadic, idle time (~15 min per session before scale-to-zero) consumes the quota faster.
> - **Request-Based** also bills startup and shutdown alongside active requests, making the 180k vCPU-s last much longer for intermittent usage.
> - **Note:** Tier 1 regions (e.g., `us-central1`) match standard Always Free tier rates; India (`asia-south1`) is also Tier 1 for Cloud Run CPU/RAM, but verify regional free-tier eligibility in GCP Billing before deploying.

---

## 5. Planned Implementation Phases (Follow-Up PRs)

1. **Phase 1 — Inference Container (`infrastructure/cloud-run-llm/`):**
   - Add `Dockerfile` bundling `llama-server` + `Q4_K_M` GGUF model + lightweight Bearer token check (`VISHTUTI_TOKEN`).
   - Add `deploy.sh` / README with `gcloud run deploy` flags for both Instance-Based (`--no-cpu-throttling`) and Request-Based (`--cpu-throttling`) modes, `min-instances=0`, `max-instances=1`.
2. **Phase 2 — Cowork `local_ai` Config Update:**
   - Update `backend/services/heavy-worker/langgraph_cowork/graph.py` (`local_ai` block) so `max_tokens` (currently hardcoded to `128`) and `timeout` (currently `80`) can be configured via env (`VISHTUTI_MAX_TOKENS`, `VISHTUTI_TIMEOUT`) to support full chat replies and tool-call JSON payloads.
3. **Phase 3 — Verification:**
   - Probe `/v1/chat/completions` with `tools` payload via `cowork-ai-probe.ts`.
   - Verify end-to-end streaming chat and MCP tool execution in Cowork.

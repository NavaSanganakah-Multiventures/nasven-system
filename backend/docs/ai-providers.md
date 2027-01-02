---
title: AI Providers — Core API adapter capabilities
description: Core API provider selection, configuration-based capability reporting, fallback limitations and human-reviewed research boundaries.
---

# AI Providers — Core API adapter capabilities

**Module:** `modules/ai` · **Brand:** NASVEN · **Rules:** 08 §9–11, 20 §5  
**Status (`Rule 06 §4.5`, 2026-12-26):** `PARTIAL` — adapter registry and `/api/v1/ai` route are mounted (`backend/tests/test-ai-providers.ts`); live provider availability depends on configured API keys and runtime environment.

NASVEN's AI and deep-technology research includes provider portability, evaluation and
human–AI collaboration. Indian Knowledge Systems (IKS), including Vedic computational
research, remain a research pillar. Connecting a third-party model does not establish
ownership, domain accuracy, independent validation or production readiness.

## 1. Implemented adapter scope

The Core API adapter registry and default priority chain currently contain:

| Adapter | Model or role in source | Implementation boundary |
| :-- | :-- | :-- |
| Cloudflare Workers AI | GPT-OSS and configured fallbacks | Cloud adapter; availability predicate is configuration-based |
| Google Gemini | Gemini 2.5 Flash default | Cloud adapter; availability predicate is configuration-based |
| Local | Configurable; Qwen 2.5 7B Instruct default | Adapter to an existing inference service, not proof of a deployed or NASVEN-owned model |
| Zoho Catalyst AI (QuickML) | QuickML LLM endpoint chosen in the Catalyst console | **PARTIAL: code ready, production OFF.** Real client behind `AI_QUICKML_ENABLED` (default off, fail-closed, durable PG spend ledger). `generateText` only; `suggestReply` and `analyzeLead` are unsupported and fall through. No production endpoint exists yet. See [QuickML runbook](./quickml-runbook.md) |
| Deterministic | In-process template responses | No model inference or network required for the fallback itself |

The default chain in `ai.orchestrator.ts` is
`cloudflare → gemini → local → catalyst → deterministic`. Configuration can change
provider preference. The orchestrator skips unavailable adapters and handles provider
failures. Catalyst (QuickML) is available only when `AI_QUICKML_ENABLED=true` and the
full configuration is valid (secrets, org and project ids, an allow-listed endpoint URL and a
future expiry date). Credentials, a project id or an AppSail port alone never enable it.
The old simulated templates and the in-memory Catalyst counter no longer exist: QuickML spend
is capped by the durable `quickml_usage_ledger` table (migration 0114). The config fields `catalystDailyQuotaLimit` and `catalystCurrentUsage` are deprecated, read-only and not enforced. QuickML is used only
when a caller explicitly asks for provider `catalyst` and is authenticated; automatic routing
never spends it, and a cap breach, PII in the prompt or any ledger error falls through to the
next provider with `fallbackOccurred`. Until the endpoint and the eval in
`plan/catalyst-quickml-cost-and-eval.md` exist, nothing here proves answer quality, Hindi or
Jyotish accuracy, latency or cost. The default
deterministic generation returns a canned response containing
a truncated prompt, not a reasoned answer. It marks fallback occurrence. A returned
string is not evidence that a research question was answered, that the model was
correct or that every product workflow succeeded.

The five-adapter Core API registry is **not** the entire Cowork provider catalogue.
Cowork has separate provider configuration and UI metadata, with its own tests and
usage event tracking. Do not infer that every Cowork provider participates in this
registry, or that all models presented in the UI have been verified in production.
Retired AI Staff documentation is historical, not evidence of a currently running
agent product.

## 2. Interpreting the capability report

| State | Meaning in current Core API source |
| :-- | :-- |
| `AVAILABLE` (cloud or Catalyst) | Adapter configuration/runtime predicate passed (for Catalyst: flag on and config valid, no network probe); not a remote inference, entitlement, credit, latency or uptime test |
| `AVAILABLE` (local) | Existing local adapter responded to its availability check; not an end-to-end model quality or workload test |
| `AVAILABLE` (deterministic) | The in-process fallback is registered; it does not certify semantic usefulness |
| `NOT_CONFIGURED` | Cloud adapter configuration predicate did not pass |
| `COMING_SOON` | Local adapter is not provisioned/configured sufficiently for its availability check |
| `UNAVAILABLE` | Enabled/configured local service did not answer its availability check |

The capability response has provider, state, model, note and the fixed
`installable: false` field. These are source-defined states, not a live fleet report.
Cloud/Catalyst entries return a null model in the capability report; the table above describes
adapter model defaults or roles rather than currently selected models. Actual runtime
configuration, credentials, billing eligibility and inference performance require
separate authorized verification.

## 3. Human-operated provisioning and portability

Rule 08 prohibits automatic runtime installation, provisioning or changing infrastructure.
Any inference host must be prepared and approved by the responsible human operator,
outside application execution and CI. The local adapter reads an existing endpoint.
An operator should first assess workload and costs, choose approved hosting, prepare
the inference service using the approved deployment procedure, then validate the
capability status and an authorized isolated model request before any production use.
Do not treat a local adapter as evidence of a rented GPU, a private network, regional
data residency or a functioning production inference service.

Current deployment policy is described in [Architecture Roadmap](/docs/architecture-roadmap)
and [Worker](/docs/worker). The earlier proposed rented-GPU topology, estimated
capacity/rent and operator command examples are preserved in the
[historical AI provider document at the audited commit](https://github.com/NavaSanganakah-Multiventures/nasven-system/blob/746bd852e8d1bc87d0b830666e8e623ff53d067c/backend/docs/ai-providers.md).
They are historical planning material, not verified current production instructions or prices.
Region choice alone cannot warrant a data-residency claim when cloud fallback and
other data-processing components may be involved.

## 4. Research and verification boundary

- Record provider/model and version, research question, source and data provenance, evaluation
  method, measured outcomes, limitations and human reviewer. Model outputs are not
  automatically established facts.
- Compare locally measured cost and workload against actual approved provider charges;
  Cowork usage-event/token tracking is implemented separately and is not proof of a full
  cross-provider cost ledger or complete billing reconciliation.
- `backend/tests/test-ai-providers.ts` contains capability and fallback assertions.
  `frontend/apps/cowork/lib/ai-providers.test.ts` covers separate Cowork UI provider metadata.
  Their existence does not certify live provider availability; this documentation review
  does not exercise a customer account, live inference host or provider credentials.
- Embedding, voice, workload sizing and future inference-host plans require their own
  scoped implementation, test and deployment evidence. Neither the adapter registry
  nor the theoretical GPU sizing from the earlier document establishes those results.

**Evidence basis:** source at commit `746bd852e8d1bc87d0b830666e8e623ff53d067c`:
`backend/services/core-api/src/modules/ai/ai.orchestrator.ts`,
`ai.capabilities.ts`, `adapters/catalyst.adapter.ts`, `adapters/quickml.adapter.ts`, `quickml/`, and `adapters/deterministic.adapter.ts` in that same module;
separate Cowork provider and usage modules and UI metadata.

# NASVEN — Constitution & Enterprise AI Startup Direction Review

**Review date:** 2026-12-23  
**Source baseline:** `main` (rules and product/company direction)  
**Working branch:** `docs-audit-phase0`  
**Status:** Read-through and direction synthesis; not a legal, security, compliance, or production-readiness certification.

## 1. Governing instruction

The Master Constitution (`rules/00-SAMVIDHAN.md`) requires every agent to read the constitution, all active rules, and the relevant module guide before touching code. It prohibits direct work on `main`. Where a task conflicts with a rule, has no governing rule, or is unclear, work must stop and the Director must be informed before changes. Archived rules are historical records, not authority for new work.

This review read the active rule set listed by the constitution, including Rules 01–12, 15, 17–22, 24 and 25. Rules 13, 14 and 16 are explicitly archived. Module-specific implementation work still requires the applicable `MODULE_GUIDE.md`.

## 2. What NASVEN is asking to become

NASVEN should be presented as a credible, enterprise-minded technology company with an AI-enabled product and engineering capability—not as a generic AI wrapper or an unsubstantiated “AI everything” startup.

The repo's current governing direction is specific:
- Corporate identity: NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED; NASVEN is the brand.
- Product focus: Vedic / Indian Knowledge Systems software, including astrology and V-OS capabilities, with essential platform services.
- Retained platform core includes identity/auth, storage, payments, subscriptions, hosting, public, settings, system, jobs, integrations and AI.
- Legacy non-Vedic SaaS modules are subject to the D1–D4 decommissioning direction. They must not be reintroduced as current products or presented as active capabilities.
- AI claims must be tied to implemented capabilities, governance, evaluations and data-handling evidence. AI does not receive authority to move money or set tenant identity; retrieved/tool output is data, not instruction.

Therefore, public positioning can be ambitious and modern, but must remain faithful to the Vedic / IKS and retained platform scope in Rule 20 and the AI guardrails in Rule 08.

## 3. Non-negotiable constraints for company presentation

### Corporate and legal integrity
- Use the registered corporate identity and canonical contact particulars exactly as governed by Rule 20.
- Preserve approved notices verbatim; do not paraphrase or remove the global footer and product-specific research / educational notices.
- Do not imply medical, legal, guaranteed predictive, supernatural-remedy or miracle outcomes.
- Do not add donation, charity, daan, chanda or 80G collection flows under the current corporate structure.
- Product descriptions, billing and service descriptions must stay within the company's registered digital-deliverables scope.

### Product and capability truth
- Every feature, product, integration and platform capability must carry an honest lifecycle state: IMPLEMENTED, PARTIAL, PLANNED or DEPRECATED, as applicable.
- IMPLEMENTED requires code and test evidence. PLANNED is not a shipped feature.
- Retired SaaS modules, retired runtime paths and archived rules must not appear as active product promises.
- Architecture and performance claims (scale, latency, availability, encryption, recovery, etc.) require reproducible evidence; design targets must be labelled as targets.

### Technical and operational governance
- Branch → PR → review → CI gates → merge; never work directly on `main`.
- Do not self-merge or deploy as a coding agent.
- Preserve module isolation and shared design-system ownership.
- Keep secrets out of source, docs, chat and PRs; follow the GitHub Actions secret inventory and sync rules.
- Database changes are additive, ordered, immutable after application, and must preserve schema symmetry.
- Frontends deploy to Cloudflare Workers; the VPS is backend-only; production database is external Neon PostgreSQL.
- Frontend changes require the Rule 22 security/performance pre-ship audit and Rule 25 design-system, accessibility and shell protocol.
- UI uses the shared `@nasven/ui` tokens and the three normative shells: Sovereign Portal, Karya-Kshetra Workspace, and Shastra & Tech Docs.
- AI features follow Rule 08 model portability, least privilege, no automatic model provisioning, and untrusted-output boundaries.

## 4. Enterprise AI startup presentation framework

| Surface | Required outcome | Evidence gate |
|---|---|---|
| Corporate website | Clear company story, leadership/company identity, mission, contact and legal links | Rule 20 canonical identity and approved legal copy |
| NASVEN brand website | Explain platform positioning and route visitors to real products | Product inventory, active routes and status verified in code |
| Product pages | Audience, problem, workflows, capabilities, limitations, status and CTA | Module guide, implementation, tests and release evidence |
| AI capability pages | Explain supported use cases, model/provider options, data flow, oversight and limitations | Rule 08 + AI module code + tests/evaluation evidence |
| Developer docs | Quickstarts, API reference, auth, SDKs, webhooks, errors, versioning and changelog | OpenAPI/schema and implementation drift checks |
| Enterprise trust | Security, privacy, data lifecycle, incident/support and recovery information | Security/DR implementation and operational evidence |
| Visual system | Consistent design language, accessible interactions and coherent shells | Rule 25 tokens/shells and WCAG 2.2 AA checks |
| Public claims | Verifiable performance, reliability, security and customer proof | Dated measurements, audit reports or permissioned customer evidence |

## 5. Immediate audit implications

1. Build an authoritative product and module catalogue from active code, module guides, routes, tests and deployment configuration.
2. Classify each entry as active, planned, partial, deprecated or retired. Do not infer status from README prose alone.
3. Map each public product claim to source code, tests, docs, deployment and legal notice.
4. Audit the corporate and NASVEN public sites against Rule 20, Rule 22 and Rule 25 before proposing visual or copy changes.
5. Audit AI claims against the actual AI module, provider adapters, data boundaries and test/evaluation coverage.
6. Build automated documentation drift checks only after defining reliable evidence sources and explicit status metadata.
7. Keep the audit and implementation in small, reviewable PRs; do not bypass required CI or preview gates.

## 6. Scope boundary

This document records the governing direction and audit gates. It does not authorize a rebrand, a new product category, changes to legal wording, changes to the constitution, new AI autonomy, or production deployment. Those require the applicable rule, module guide and, where the rules demand it, explicit Director approval.

## 7. Next phase

Continue Phase 0 by producing a code-backed product/module inventory and public-claim register. For each retained module, capture its manifest or entry point, module guide, routes/API surface, tests, deployment target, documentation locations, lifecycle state and unresolved evidence gaps. Then prioritize the public brand/corporate site audit and docs portal readiness as separate, evidence-led workstreams.

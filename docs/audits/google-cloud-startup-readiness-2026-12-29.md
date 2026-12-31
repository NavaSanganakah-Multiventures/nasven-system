# NASVEN — Google Cloud startup readiness and cost-control evidence

**Date:** 29 December 2026. **Base:** main `03582cccee5e06bec75d9e72e7ce18d032fd1684`.
**Scope:** NASVEN System only. **Status: PLANNED** application preparation, **PARTIAL** product readiness. This is a dated internal design/evidence register, not a submitted application, offer, eligibility decision, financial forecast, security certification or production availability claim.

Baseline and scope build on the [master readiness plan](nasven-master-plan-startup-readiness.md), [web evidence inventory](phase-0-web-app-evidence.md), [website plan](../../plan/website-startup-readiness-plan.md) and [Rules 08/20](../../rules/08-ai-governance.md). Do not replace their historical baselines or reopen retired modules. No account information, billing IDs, tokens, customer data, private records, production calls or paid resources were used in this audit.

## 1. Program fit: verify before applying

Official [benefits](https://cloud.google.com/startup/benefits) and [FAQ](https://cloud.google.com/startup/faq) checked on the above date; terms may change. Google decides acceptance and award.

| Gate | Current evidence and decision |
|---|---|
| Start tier | Technology startup with working MVP, business model, product roadmap, intent to seek venture funding soon, age under 24 months, no prior Google Cloud credits beyond trial. Up to USD 2,000 for one year, conditional. |
| Scale / Scale AI | Verified qualifying venture financing and stage/age/previous-credit conditions; Scale AI can reach USD 350,000 across two years with year-two partial coverage. No qualifying investment evidence reviewed here. Government recognition or grants alone are not VC funding. |
| Legal identity | Company name and technology direction are in the repository. Director must verify current incorporation/recognition and applicant ownership privately. Do not infer eligibility from OPC status, DPIIT or technical competence. |
| Prior credit eligibility | UNKNOWN. Finance/Director must classify explicit prior credits (including promotions, not just trials), billing ownership, available balance and expiry from corporate records before selecting a tier. No public account identifiers or balances in Git. |
| Website and applicant | Verify that the real corporate/product site is reachable, describes founder/team and actual product, and has genuine original evidence; no placeholders or mass-generated claims. Corporate-domain email and ownership of the intended billing account must correspond to the applicant. |
| Business and funding | Collect genuine customer problem interviews/pilots, revenue/retention if available, pricing hypothesis, roadmap, and actual fundraising intention. Do not invent investment, usage, revenue, proprietary foundation models or benchmarks. |
| Eligible spend | Conditional first-party Google consumption-billed services only, subject to award/SKU terms. Third-party marketplace/Model Garden models, prepaid/subscription services and non-Google hosting not covered by these program credits. Workspace/other products have separate offers/requirements. No sharing, resale or artificial credit use. |

Director decides whether a genuine Start-tier application is appropriate after the unresolved checks. Do not claim Scale eligibility or alter funding strategy just to satisfy an application. No account sign-in, signup, application submission or credit activation is part of this plan.

## 2. Engineering evidence already available

- The repository declares primary Node/TypeScript Hono Core API + Python heavy worker on VPS/Docker, Neon PostgreSQL, and Cloudflare Worker frontends. This remains the [approved topology](../../rules/00-SAMVIDHAN.md); GCP integration must preserve portable adapters, not migrate the system just to consume credits.
- Current checkout contains **12 manifest-backed web apps and 12 app-root module guides**. [Cowork guide](../../frontend/apps/cowork/MODULE_GUIDE.md) and [AI provider contract](../../backend/docs/ai-providers.md) describe code scope, not comprehensive end-to-end verification.
- GitHub exact-base push results (observed 29 Dec):

| Run | Result and limitation |
|---|---|
| [Quality gate 52483671512](https://github.com/NavaSanganakah-Multiventures/nasven-system/actions/runs/52483671512) | Success: API integration/regression, Cowork build/lint/typecheck, corporate site and Docs builds, database symmetry and modularity jobs. |
| [Secret scan 52483671520](https://github.com/NavaSanganakah-Multiventures/nasven-system/actions/runs/52483671520), [52490738382](https://github.com/NavaSanganakah-Multiventures/nasven-system/actions/runs/52490738382) | Success, not proof that every credential or deployment is secure. |
| [Frontend deploy 52483671485](https://github.com/NavaSanganakah-Multiventures/nasven-system/actions/runs/52483671485) | Success for selected **admin Worker only**; not a fresh Cowork/browser or all-app deployment check. |
| [VPS 52483671541](https://github.com/NavaSanganakah-Multiventures/nasven-system/actions/runs/52483671541) | API pre-deployment gate and deploy job succeeded, not a live customer workflow or rollback drill. |

### MVP evidence matrix (not acceptance claims)

| Product workflow | Status now | Needed before a production-ready pilot claim |
|---|---|---|
| Account / auth / Admin | IMPLEMENTED code, builds; #905–907 merged OAuth client management, PKCE registration and UI changes. | Isolated two-user/login/expiry/logout/least-privilege/OAuth consent, one-time secret handling; verify data isolation and non-secret audit. No real secret in evidence. |
| Cowork conversation + provider choice | PARTIAL: #893 stream completion and #897 durable Zoho grant merged; models, history, usage and agent screens present. | Green reviewed #902/#904; synthetic no-provider/no-quota/stale-history/duplicate/recovery cases first, then Director-approved bounded demo with own test account and selected eligible model, record exact version and actual behavior. |
| Private knowledge / connectors / approvals | PARTIAL: source routes and owner-scoped context, write approval and secure transport guards. | Dummy docs, citation/answer checks, unauthorized data isolation, denied tool/write, intentional reconnect/disconnect; mock connector first. Whitelist no external writes in pilot. |
| Scheduled work + cost | PARTIAL: atomic minute claim, per-user limit, usage ledger. Ledger is best-effort, not accounting; two confirmed defects below. | Attempt cap, accurate reported vs unknown token tracking, explicit cost/concurrency limits and reconciliation before opening paid self-service access. |
| Astrology, retained IKS and public/Docs sites | IMPLEMENTED code/guide presence; #886 and #894 merged. | Verify representative calculations/routes from approved sources, limitations, genuine product demonstration; separate Vedic/IKS research from unsupported scientific or medical claims. Do not conflate legacy SaaS with current products. |

Proposed flagship demo: account → Cowork → private synthetic knowledge document → ask two grounded questions → provider unavailable display and safe recovery → reopen history → approved read-only workflow. Start offline/mocked and label it; only describe as live inference after authorized real execution. Keep a dated commit, test cases/outputs, sanitised screenshots, actual error rates/latency/usage and human reviewer; no user private inputs in public Git.

## 3. Cost and reliability — concrete findings, next scoped PRs

| Priority / observation | Evidence from source or offline fixture | Planned next action / acceptance |
|---|---|---|
| P0 scheduler bound | [cowork-scheduler.ts](../../backend/services/core-api/src/modules/cowork/cowork-scheduler.ts) lines 29, 69, 84–97: limit 10 uses successful `ran`; synthetic 12 due distinct users with failed model operations produced 12 claimed/attempted, 0 successes (exact scheduler function with isolated mocked IO). Real charges not tested. | Count claims that consume the execution budget, retain successful count semantics and atomic minute claim, no replay. Test all failures, mix success/failure, unclaimed rows and per-user limits without provider calls. |
| P0 actual usage metadata | [graph.py](../../backend/services/heavy-worker/langgraph_cowork/graph.py) lines 544–559: configured chat wraps provider response as new text-only AIMessage. Exact AST fixture with nonzero model usage 41 input/17 output returned only content. [stream](../../backend/services/core-api/src/modules/cowork/cowork-stream.ts) 118–131 and [usage](../../backend/services/core-api/src/modules/cowork/cowork-usage.service.ts) 79–97 rely on usage metadata; last-per-field counters are not full call attribution and empty usage frames are skipped. | Independently validate actual SDK/provider message conventions; preserve safe token fields and distinguish no usage reported vs zero. Attribute each model call to current run and avoid double counting cumulative frames/prior history/multiple calls. No cost claim from raw counters alone. |
| P0 cost gate design | [API limiter](../../backend/services/core-api/src/middlewares/api-rate-limit.middleware.ts) is process-local per-IP throttling (240/min), not durable per-user paid allowance. Cowork route/usage sources show best-effort after-run usage, not a pre-run spend reservation. | Separate design/approval: atomic shared reservation, finite per-run/context/output/model-call/concurrency limits, no provider auto-substitution, bounded retry only with proof not started, fail closed for platform-paid run when budget unavailable. Synthetic boundary/concurrency/reconciliation tests. |
| P1 operational resilience | #899 rollback image proposal and #900/#901 Node22 preparations open; #903 shutdown status fix open; #898 dependency/runtime compatibility hold. | Separate reviewed release/restore drill. Respect order and Director approvals; do not treat proposed runtime migration/rollback as deployed. |
| P1 secrets and access | #908 proposes centralized secrets/WIF; existing GitHub source of truth and rules unchanged until separate approval. | Reconcile least privilege, no duplicate long-lived keys, secret scans and safe rotation/rollback. Do not expose client secret in public code, browser or Git. |

Open PRs #902, #904, #903, #899–901, #898 and #908 at audit time: ownership stays with current reviewers. They are not merged evidence. Do not duplicate changes. Confirm current head, current review and rules before every merge; no blanket approval.

## 4. Proposed GCP pilot and FinOps guardrails (PLANNED, no provision)

- Keep existing VPS/Neon/Cloudflare topology. If an eligible corporate credit award and approved pilot exist, test one supported first-party Gemini model via the existing provider abstraction; verify model ID, region, terms and actual SKU on the [pricing catalog](https://cloud.google.com/model-garden/pricing) at execution. No vendor migration, GPU, persistent VM, commercial subscription, prepaid commitment, third-party model or capacity purchase merely to use credits.
- No inference or spend today. Director approves gross monthly/run/day cap, allowed provider/model/project, expiry, eligible credit spend, concurrency and exception handling **before** live test. Separate user-owned BYOK from company-funded budget/credentials; never silently route user failure to another paid key.
- Estimate with verified model-specific input/output/cache/media rates and maximum tokens plus bounded tool/model calls; keep estimate vs provider reported usage vs actual billing distinct. Proposed monthly gross forecast = fixed unavoidable costs + reserved max costs for planned calls + safety margin; use real baseline, not a guessed INR/USD figure.
- [Alerts-only budgets](https://docs.cloud.google.com/billing/docs/how-to/budgets) notify but do not cap. [Spend-cap budgets](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps) apply only to eligible services, delayed enforcement permits overage and in-flight/persistent charges; verify actual applicability privately. Use provider quotas, project-level isolation and app enforcement as complementary controls, monitor gross cost before credits, reconcile invoices. No assumption of zero charges.
- Proposed reservation policy: reserve upper cost/usage atomically before a platform-paid call, reject over-limit with a clear stable status; reconcile actual usage if available. Unknown/ambiguous run outcome keeps conservative reservation until reconciled, not zero or an automatic retry. Report estimates separately from observed totals. Test concurrent consumers, ledger failure, rate/quota exhaustion, cancellation after dispatch and failed calls; do not claim a strict dollar guarantee.
- Monitor credit expiry and credit balance, approved budget threshold, provider error rate, per-run actual/estimated/unknown usage and sustained operational baseline. Shut off new paid calls through pre-approved app policy rather than delete resources; never change billing/account settings from this PR.
- Use [Rule 20](../../rules/20-corporate-compliance-and-vedic-iks.md) and [Rule 08](../../rules/08-ai-governance.md) for provenance, user consent, limited data, human verification and truthful public descriptions. No self-merge or deployment.

## 5. Staged acceptance and private evidence pack

1. **Now (offline):** reconcile active PRs; fix scheduler attempts and token telemetry in separate small PRs; design paid allowance and tests; keep current test routes and no-resend protections. CI/AI review and explicit Director-approved exact PR merges. Owner: engineering + Director.
2. **Pilot gate:** produce a reproducible synthetic MVP demo, security/tenant/approvals/backup-restore and cost-control evidence. Test user isolation and failure cases including provider 429, invalid grant, duplicate run, reconnect, timeout, and recovery. Establish baseline latency/error/usage metrics before choosing measurable targets. Owner: engineering + reviewer.
3. **Bounded real pilot (authorization separate):** approve a fixed low budget and one eligible workload, measure model usage and reconcile actual billing, verify customer workflow with dummy data, collect actual human feedback with permission. Abort additional paid dispatch when limits hit; no fake traction, no production claims beyond measured scope.
4. **Application evidence gate:** founder verifies company status, business website/email/account, exact credit history, genuine fundraising/business and current criteria; evidence packet includes product demo and limitations, roadmap, real traction if any, budget/credit purpose and ownership. If uncertain or ineligible, continue bootstrap and ask Google program support via approved channels; don't manufacture eligibility. Director decides whether/when to submit.

No application or external communications, production data changes, cloud provisioning, financial commitment, runtime changes, rules amendments or merge are authorized by this document.

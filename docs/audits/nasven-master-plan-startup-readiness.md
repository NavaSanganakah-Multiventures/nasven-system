# NASVEN Master Plan — Repository, Documentation & Startup Readiness

**Prepared:** 2026-12-25  
**Repository:** `NavaSanganakah-Multiventures/nasven-system`  
**Audited base:** `main` at `13d1a54d3024a5be4301d5d12f35b6c5b7205ba2`  
**Status:** Planning and evidence register; not an implementation authorization, legal opinion, security certification, or funding-eligibility determination.

## 1. Purpose and operating boundary

This document consolidates the repository's current evidence, open-PR coordination, documentation work, and company/startup-readiness gaps into one execution plan.

**Ownership boundary agreed with Dot**
- **ChatGPT:** read-only repository audit, documentation strategy, startup-readiness gap register, and this plan-only PR.
- **Dot:** implementation, CI execution/fixes, and code review.
- This PR changes no application code, runtime configuration, workflow, database, production environment, or existing PR branch. It does not merge any PR or authorize deployment.
- Do not duplicate a task already owned by Dot. Reconcile new findings with Dot before assigning implementation.

## 2. Current repository snapshot

### 2.1 Verified facts at the audited base

- Default branch is `main`; repository is public.
- The recursive Git tree was not truncated. The repository contains substantial backend, frontend, Flutter, infrastructure, documentation, plan, and governance material.
- The latest audited `main` commit was `13d1a54d3024a5be4301d5d12f35b6c5b7205ba2`.
- GitHub reported **32 open pull requests** at the time of this audit.
- The latest check-run collection for that exact `main` commit contained **16 check-runs**: 14 completed successfully and two dependency-update review jobs were skipped. The Docs Portal build, API regression suite, frontend build/typecheck/lint, Cowork quality job, database schema check, code-quality guard, secret scan, VPS deployment workflow, and frontend Docs Worker deployment workflow reported success.
- These are GitHub workflow results for the named commit, not a live service-health test, independent security audit, or proof that every open PR is mergeable.

### 2.2 Architecture and product direction recorded by the repository

The constitution and README describe a single sovereign monorepo with:
- Node.js/TypeScript/Hono Core API and a Python/FastAPI heavy worker.
- Neon PostgreSQL as the production database.
- Backend runtime on the Linux VPS using Docker Compose.
- Frontend applications deployed to Cloudflare Workers; Cloudflare Pages is not the approved frontend path.
- Retained Vedic/IKS products and essential platform services, with legacy non-Vedic SaaS modules remaining retired.
- AI and Deep Technology Research & Innovation as the primary company direction, with Vedic and Indian Knowledge Systems as a continuing research pillar.

These are repository-governed architecture and direction statements. Individual production capabilities still need implementation, test, deployment, and operational evidence before they can be presented as delivered.

## 3. Open pull-request coordination

The open-PR search returned 32 items. The following grouping is for planning only; it is not a review, approval, or merge recommendation.

### 3.1 Documentation and governance proposals already in flight

| PR | Topic | Coordination note |
|---|---|---|
| #785 | Corporate website runtime and public interaction docs | Treat as current runtime-contract documentation work. |
| #794 | AI provider capability and research-evidence docs | Keep capability statements evidence-bound; do not duplicate. |
| #793 | Historical Phase 1 archive and Docs lifecycle | Coordinate with #792; keep historical content distinct. |
| #792 | Retired Phase D3/D4 Docs metadata | Coordinate with #793 and existing Docs navigation work. |
| #791 | Current architecture roadmap evidence | Use as the architecture source-of-truth alignment stream. |
| #790 | Vedic OS source evidence and research boundaries | Preserve the IKS pillar and explicitly state research limitations. |
| #789 | Acharypdt, Consult and VartaLekh guides | Module-guide coverage stream. |
| #788 | Account, Client Portal and Cowork guides | Module-guide coverage stream; confirm active versus legacy product naming. |
| #786 | Web-app documentation and CI evidence map | Use as the app inventory/evidence stream. |
| #784 | Research heritage and collaboration copy | Coordinate public positioning and avoid unsupported claims. |
| #783 | About, AI methodology and research vision | Coordinate company identity and public research claims. |
| #779 | Documentation link audit fixes | Treat as link-integrity work, not semantic validation. |
| #753 | Operating-rule clarification | Director-review proposal; do not treat as approved policy until reviewed. |

### 3.2 Other open implementation, quality, and maintenance proposals

- Product/feature work: #802, #801, #799, #798, #797, #796, #795, #778, #777.
- Quality, dependency and workflow work: #800, #781, #780, #768, #749, #748, #747.
- Backend, database and release work: #766, #756, #755.

Dot owns implementation, CI and code review. This plan does not ask ChatGPT to change, rebase, approve, or merge any of these PRs.

### 3.3 Required PR control before merge

For every open PR, its owner/reviewer should verify against the **current** base and exact current head:
1. Whether the branch is behind `main`, conflicts, or overlaps another open PR.
2. Whether required CI checks completed successfully for that exact head.
3. Whether automated and human reviews are complete and findings resolved or explicitly justified.
4. Whether the diff still matches the PR description and changes only its declared scope.
5. Whether documentation claims match current source and tests.

Several documentation PR descriptions cite older audit baselines, including `746bd852`. Since the audited `main` is now `13d1a54d`, those PRs must be checked for freshness before merge. The check-run results on `main` do not establish the status of PR heads.

## 4. Existing planning and audit material — reuse, do not duplicate

The repository already contains:
- `docs/audits/phase-0-repository-inventory.md`
- `docs/audits/phase-0-module-documentation-mapping.md`
- `docs/audits/phase-0-constitution-and-ai-startup-direction.md`
- `plan/website-startup-readiness-plan.md`
- `plan/security-audit-2026-12-13.md` and other focused plans.

The Phase 0 audits are useful starting points, but their recorded baseline is `8154a595`, not the current audited `main`. Their counts and observations must be refreshed before being treated as current.

The website startup-readiness plan is dated 2026-12-13. It contains useful site-specific findings and owner decisions, but its live-site observations, route/form status, AWS Activate assumptions, and proposed fixes must be rechecked. It is not a current all-company readiness verdict.

A notable historical gap in the Phase 0 inventory said the Docs Portal had no dedicated CI job. The current audited `main` check-runs include a successful **Docs Portal Build, Typecheck & Lint** job. Update the inventory through its own reviewable documentation change; do not preserve a superseded observation as current fact.

## 5. Startup-readiness gap register

The status below is a **work plan**, not a declaration that the gap is proven in every case. Each item needs an owner and dated evidence before it can be marked closed.

| Workstream | Evidence needed | Current planning status | Priority |
|---|---|---|---|
| Company identity and legal consistency | MCA/corporate records and approved legal copy cross-checked against both public sites, app footers, policies and payment descriptions | Rule 20 defines the boundaries; the older site plan records issues and owner decisions that need fresh verification | P0 |
| Product and capability catalogue | Active product list from manifests, routes, module guides, tests, deployments and lifecycle states | Phase 0 mapping exists but is based on an older commit; open docs PRs are addressing parts of the catalogue | P0 |
| AI and research credibility | Research questions, provenance/permissions, method, model/provider/version, evaluation design/results, limitations and accountable reviewer | AI/deep-tech direction is approved; do not imply in-house model ownership, scientific validation, benchmarks or production capability without evidence | P0 |
| Public website trust | Working legal routes, canonical identity/contact, disclaimers, accessible forms, privacy/cookie disclosures and truthful product CTAs | 2026-12-13 website plan contains specific findings; all live observations require revalidation | P0 |
| Security and privacy evidence | Threat model, access-control tests, secret scan, dependency posture, data lifecycle, incident process and dated review | Rules and CI controls exist; a passing CI run is not an independent security certification | P1 |
| Reliability and disaster recovery | Backup schedule, restore drill, RPO/RTO evidence, monitoring/alert ownership, incident runbook and recovery test | Architecture/rules describe intended controls; operational proof must be collected | P1 |
| Engineering quality and release governance | Current PR checks, review records, migration discipline, release notes, deployment evidence and rollback procedure | Main check-run snapshot is positive; all open PR heads still need separate verification | P1 |
| Documentation system | Canonical source map, module ownership, lifecycle metadata, link integrity, docs build and code-to-doc evidence | Multiple documentation PRs are active; semantic accuracy remains a human evidence task | P1 |
| Customer and market validation | Named target segment, problem interviews, usage/retention evidence, pricing rationale, support process and permissioned references | Not established by the repository snapshot; collect real evidence rather than invent traction | P1 |
| Finance and funding readiness | Current financial model, runway assumptions, budget, cap table/ownership records as applicable, grant/credit requirements and application evidence | Not audited in this repository pass; founder/finance review required | P1 |
| People, IP and research governance | Contributor/IP assignments, third-party licence inventory, data rights, research review and publication approvals | Not established by CI; requires appropriate owner and professional review | P2 |

### Claims discipline

Use lifecycle labels consistently:
- **IMPLEMENTED:** code exists and relevant tests/evidence support the exact claim.
- **PARTIAL:** some components exist; state what is missing.
- **PLANNED:** approved direction or design only; not shipped.
- **DEPRECATED / RETIRED:** not an active product promise.

Traditional sources, interpretations, model output, and research hypotheses are not automatically empirical proof. Funding/credit eligibility must be checked against current official criteria and the company's actual records; no award or acceptance should be promised.

## 6. Proposed execution sequence

### Phase 0 — Coordinate and freeze scope
- Confirm this ownership split with Dot.
- Keep the present PR documentation-only.
- Maintain one shared list of active PR owners, overlap, dependencies and current-head verification state.

**Exit:** no duplicate implementation and every open PR has an identified owner/reviewer.

### Phase 1 — Refresh the evidence baseline
- Refresh repository inventory and module/documentation mapping from the current `main`.
- Reconcile app/service lifecycle states with Rule 20 and actual manifests/routes.
- Refresh the public product/capability list and link each claim to source, tests and deployment evidence.
- Reconcile the old website plan against current files and live checks; record unresolved Director decisions separately.

**Exit:** dated source-backed inventory, with unknowns explicitly marked.

### Phase 2 — Complete documentation alignment
- Let the existing documentation PRs proceed through their own review and CI.
- Resolve overlap between #792/#793, #783/#784, #786/#789/#788, and the architecture/AI evidence proposals.
- Add only missing documentation after checking the current source and avoiding duplication.
- Refresh the Docs lifecycle and CI evidence record.

**Exit:** one canonical, internally consistent documentation map; no unsupported capability claims.

### Phase 3 — Verify product, AI and enterprise trust
- For each retained product, verify user problem, target user, workflow, capability state, limitations, tests, deployment and support route.
- For AI/research, record provenance, permissions, reproducibility, evaluation, human oversight and limitations.
- Verify legal/privacy/security/reliability statements with the relevant owner and operational evidence.

**Exit:** a reviewable evidence pack for product and enterprise claims.

### Phase 4 — Validate market and business readiness
- Conduct and record customer/problem interviews and pilot feedback.
- Validate pricing, delivery, support and unit-economics assumptions.
- Prepare a current financial/funding evidence pack.
- Check each grant, accelerator or cloud-credit program against its official current eligibility requirements.

**Exit:** factual business case and application materials; no invented traction or eligibility claims.

### Phase 5 — Director go/no-go
- Review the gap register, unresolved legal/business decisions, evidence pack and risk owners.
- Approve only the next small, bounded workstream.
- Keep implementation, CI, reviews and releases under Dot/maintainer ownership and repository rules.

**Exit:** written decision on priorities and authorized owners.

## 7. Working rules and reporting format

For each future work item, report:
- **Finding:** what was observed.
- **Evidence:** exact file/path, PR, check-run, test, or official source and its date.
- **Status:** verified, partial, planned, blocked, or unknown.
- **Owner:** Dot, documentation owner, Director, or another named maintainer.
- **Dependency / overlap:** related PRs or decisions.
- **Next action:** one bounded action, with no implied approval.
- **Acceptance evidence:** what must be true to close the item.

Do not mark a task complete because a PR exists, a workflow is green on a different commit, or a document describes a desired state.

## 8. Explicit exclusions

This plan does not:
- implement features or fix bugs;
- change CI, infrastructure, secrets, schemas, production data or deployment;
- review/approve/merge existing PRs on Dot's behalf;
- certify legal compliance, security, scientific validity, startup eligibility or investment readiness;
- reactivate retired SaaS modules or change the approved AI/IKS company direction.

**Next owner action:** Dot continues implementation, CI and code review. The Director reviews this master plan and selects the next readiness priority after the evidence baseline and active PR overlap are reconciled.

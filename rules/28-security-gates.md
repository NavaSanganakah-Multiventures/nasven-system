# Rule 28 — Security gates

Sections A and B below. Section A is the original automated workflow gate. Section B (2027-01-02) adds mandatory per-PR security gates.

## A. Automated workflow gates

**PARTIAL** — repository checks are implemented. Enforcement requires GitHub
administrator activation. Rule 01 review, timing and merge requirements apply.

1. Every main PR runs Actionlint and offline Zizmor on the workflow files.
   Fail on lint errors, tool errors or additional high findings versus the
   target commit. Compare per path, rule, feature and occurrence count. Review
   existing findings in the job summary. Existing findings are debt, not approval.
2. Resolve failures on the current head. Never paste secrets into logs. Keep
   workflow permissions read-only and pin new third-party actions by commit.
3. **Optional future enforcement.** The current rollout reports failed checks without a merge lock. Only after separate authorization, in Settings → Rules → Rulesets import .github/rulesets/main-ci.json after
   verifying all named checks run on main PRs. Review and activate the rule
   targeting main. Keep other protections in force. Confirm an intentionally
   failing test PR is blocked. Require the API contract check once #920 lands.
   The file alone does not apply settings. The preset requires PRs and eight
   checks. Review timing and approval remain manual under Rule 01.
4. Developers can subscribe to GitHub Actions failure notifications. No outside
   notification service or AI provider is required.

5. After bootstrap the comparison runs the target version of the policy script.
   Review changes to the workflow itself and CODEOWNERS manually. A PR workflow
   cannot enforce its own integrity without external repository controls.

## B. Mandatory security gates on every PR (added 2027-01-02)

**Status: PROPOSED until merge.** Effective for new PRs from the merge of the PR
that adds this section. The Director's instruction ("security first, always,
including a security audit, and on GitHub Actions too") applies in the meantime.
Rules 02, 24 and section A stay in force; this section adds to them and repeats
none of them. Where a rule already covers a point, the gate only points to it.

Each gate is recorded in the PR description as one line: who reviewed, what
was checked, result. A gate that does not apply is marked "N/A" with a reason;
a gate is never deleted from the description. **No scan exemption and no approval
bypass:** no `.gitleaksignore` or allowlist entry, no `continue-on-error`, no
skipped or "pre-existing" waiver, and no admin merge stands in for a gate. A
false positive is fixed at its cause (the value, the scan scope or the tool), and
any narrow exception needs reviewed evidence and the Director's written decision
quoted in the PR.

| # | Gate | Check | Already covered by | New in this section |
|---|---|---|---|---|
| 1 | Security-focused review | authn/authz on every new or changed route; tenant isolation (`org_id`); SSRF (any outbound URL or host taken from input); secrets or PII in logs, responses, prompts and errors; idempotency and replay (webhooks, retries, queued tasks); least privilege of every identity touched | Rule 02 (secrets, least privilege, network, auth); Rule 08 | The per-PR checklist and the PR-description line |
| 2 | Workflow security | Listed in B.1 below | Section A items 1 and 2 (lint, zizmor, read-only permissions, pin new actions) | Items (c) to (h) and pinning of every action a PR touches |
| 3 | Secret scan | `secret-scan.yml` (gitleaks) green; any new `secrets.*` name registered first in Rule 24; no secret value in PR, docs or logs | Rule 19, Rule 24 | Listed here so it is part of the PR checklist; no new mechanism |
| 4 | Dependency review | New or changed dependency, base image, Catalyst CLI/SDK or action: source, pinned version, lockfile. Dependabot PRs pass the same gate | `.github/dependabot.yml` (npm and github-actions ecosystems) | Mandatory review. Python (`requirements.txt`) and Docker (`Dockerfile`) are **not** in `dependabot.yml`; adding them is a separate Director decision |
| 5 | Cloud change diff and approval | Any change touching IAM roles, service accounts, WIF provider or condition, Secret Manager access, ingress or public invoker: show the diff first (what changes, who gets which access), then Director approval, then apply. Identity rules are in B.4 | Rule 24 (secret store); Rule 05 §2.2 (no implied approvals) | The diff-then-approve order as a PR gate |
| 6 | Exact-head CI evidence | Every required check is green **on the current head SHA**, and a PR comment names that SHA and the run ids. A new push voids the evidence | Rule 01 (review), Rule 14 §9.2 | Evidence tied to the head SHA |
| 7 | Migration history | When SQL or migrations change, `migration-history.yml` (`check-migration-history.mjs`) and clean-install and upgrade evidence pass; otherwise "N/A" with the reason | Rule 04 | Listed with the other gates |
| 8 | AI reviews | Every AI review comment is fixed or answered with evidence; unresolved count is zero at merge | Rule 08 | Listed with the other gates |
| 9 | Negative tests | Every new or changed authentication, authorization, tenant, payment, webhook, callback, scheduler, quota or signing control has a test that **fails when the control is removed** (wrong or missing credential, other tenant, replayed request, over quota) | Rule 02 | The regression-test requirement |

Gate 3 covers the full-history scan. Gate 4 includes the dependency and security
scan (`npm audit --audit-level=high` in CI, Dependabot alerts). Gate 2 includes
zizmor and actionlint.

### B.1 Workflow security checklist (gate 2)

A PR that adds or changes a workflow must show all of these. Items marked
(auto) may also be caught by zizmor or actionlint; which zizmor findings reach
the `--min-severity high` threshold used by `workflow_policy.py` is **not
verified here**. zizmor fails only on **new** high findings compared with the
target commit, **while any actionlint error fails the check outright**. Treat
every item as a reviewer check unless a CI failure proves otherwise.

- (a) Actions pinned to a full commit SHA (with the version in a comment) for
  every `uses:` the PR adds or edits. Existing unpinned lines are debt (B.3).
- (b) Minimal `permissions`: top-level `contents: read`, widened only per job.
- (c) `id-token: write` only on the job that deploys or authenticates to a
  cloud, never top-level and never on a job that runs untrusted input.
- (d) No secret and no OIDC token on `pull_request` (fork or same-repo). Jobs that
  need them run from `main`, `workflow_dispatch` or a protected environment.
- (e) No expression injection: `${{ inputs.* }}`, `github.event.*`, branch and
  PR titles are passed through `env:` and quoted, never interpolated into `run:`.
  (auto, partly)
- (f) `actions/checkout` sets `persist-credentials: false` unless the job must
  push, and then the reason is in a comment. (auto, partly)
- (g) The WIF attribute condition is no wider than B.4 allows. Any widening is a
  gate 5 change.
- (h) `zizmor` and `actionlint` (`workflow-policy.yml`) green, with no new high
  finding.

### B.4 Cloud identity rules (WIF and IAM; gate 5)

Target rules. The live state differs (see "Known gaps" below); closing a gap is
its own diff and approval, not implied by this text.

1. **One identity per workflow and environment.** Each deploy workflow has its own
   service account. The binding requires the immutable repository and owner IDs,
   the exact `workflow_ref`, the ref, the event and a protected environment.
2. **A subject must not impersonate more than one service account.** One GitHub
   environment subject (for example `secrets-admin`) must not be able to become
   several accounts; split the subject or the environment.
3. **No broad roles for deploy identities:** no project-wide `run.admin`, Owner,
   Editor or Token Creator. Grant the narrowest role on the named resource.
   `iam.serviceAccountTokenCreator` and `serviceAccountUser` only on the one account
   and only where the flow needs them.
4. **No service-account keys** (Rule 24). Keyless WIF only.
5. **Initial bootstrap and daily deploy are separate identities.** The one-time
   admin bootstrap (IAM, APIs, pool) runs by hand under approval with a printed
   diff; the daily deploy identity cannot change IAM.
6. **Diff before apply** (gate 5): `before`, `after` and who is affected, in the
   PR, read-only inspection first.

Known gaps (general statement from the 2027-01-02 read-only audit, not re-verified by this PR; details live in the audit, not in public docs):
a repository-wide WIF principal binding exists; `main` has no branch protection
or ruleset applied (the preset `.github/rulesets/main-ci.json` is a file only,
section A item 3); some deploy identities hold project-wide roles. These are
recorded as targets to close, each by a gate 5 change, and are **not** claimed
fixed by this rule.

### B.2 Rule record (Rule lifecycle, 8 points)

1. **Reason and evidence:** Director instruction of 2027-01-02. Observation at
   `main` @ `184abce0`: `workflow_policy.py` fails only on new high zizmor
   findings, so items (a) and (c) to (g) are not fully automatic; existing debt is
   listed in B.3.
2. **Director approval:** instruction given; formal approval of the rule is
   recorded by the Director's merge of this section.
3. **Scope:** every PR in this repository (code, docs, infra, workflows), every
   platform (Cloud Run, AppSail, Cloudflare, VPS) and every human or agent.
4. **Exceptions:** docs-only PRs use gate 1 for secrets/PII only (auth and SSRF
   questions do not apply); gate 2 has no exception. Any other exception is
   written by the Director and quoted in the PR.
5. **Effective:** new PRs from merge. Open PRs (including #976, #977, #978) may
   be reviewed against this list; making it mandatory for them is the Director's
   choice. Transition for existing debt: no date is set here; the Director decides.
6. **Related:** Rule 02, Rule 24, section A, `.github/pull_request_template.md`
   (security line), `infrastructure/SERVICE-MAP.md`, `backend/scripts/ci/workflow_policy.py`
   and its test (items that can be automated later).
7. **Relation to older rules:** supplements. No rule is superseded. Section A
   keeps its wording; the former single list is now "A". Gates 6 to 9 and B.4
   were added on 2027-01-02 after independent review of this PR.
8. **Review:** after the first three PRs under this section, and when the #976
   and #977 security reviews finish. Remove any gate that CI enforces alone.

### B.3 Existing debt (recorded, not fixed here)

Existing findings are debt, not approval (section A item 1). Measured on `main`
@ `184abce0` with a text search of `.github/workflows` (approximate; re-measure
before acting):

- `secret-scan.yml` uses `actions/checkout@v4` (a tag), while `workflow-policy.yml`
  pins checkout to a commit SHA.
- 63 `uses:` references across `.github/workflows` are not pinned to a 40-character
  SHA (for example `actions/checkout`, `actions/setup-node`,
  `actions/upload-artifact`, `actions/cache`, `subosito/flutter-action`).
- 17 of the 31 workflow files that use `actions/checkout` do not set
  `persist-credentials: false`.
- `dependabot.yml` has no Python or Docker ecosystem.

Fixing any of these changes workflows, so it is outside the docs-only PR that
records them. Whether and when to fix them is the Director's decision.

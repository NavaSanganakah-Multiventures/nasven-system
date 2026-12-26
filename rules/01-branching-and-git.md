# Rule 01 — Branching & Git (सबसे कड़ा नियम)

> **नियम #1: `main` branch पर कभी भी सीधे काम नहीं होगा।**
> न commit, न push, न edit, न script — कुछ भी नहीं। बिना branch के कुछ नहीं।

## 1. Branch Workflow (काम करने का एकमात्र तरीका)

1. Every task starts by creating a NEW branch from `main`:
   ```bash
   git fetch origin main
   git checkout -b <type>/<short-name> origin/main
   ```
2. Branch naming (conventional):
   | Prefix | Use |
   | ------ | --- |
   | `feat/` | नई सुविधा (new feature) |
   | `fix/` | गड़बड़ी सुधार (bug fix) |
   | `refactor/` | कोड पुनर्गठन (no behaviour change) |
   | `chore/` | रखरखाव (scripts, deps, config) |
   | `docs/` | दस्तावेज़ |
3. Commit messages follow `type(scope): summary` — e.g.
   `fix(vps): ...`, `feat(hosting): ...`.

## 2. Merging to main (सिर्फ़ PR से)

1. Push the branch, open a **Pull Request** on GitHub.
2. CI gates must pass (see `06-code-quality.md`).
3. Merge into `main` only after review — **never** work on `main` directly,
   **never** `git push --force` to `main`.
4. Delete the merged branch afterwards.
5. An unread or red CI is not a green CI. If the gate result cannot be seen by
   the person merging, the PR does not merge. Historical deferrals in §2.1 cannot authorize a new merge.

### 2.1 Historical deferred-gate exception (retired)

The following criteria and register document past decisions only. Every new merge requires passing checks on the current head.

Sometimes a gate cannot be run by the person who must merge: the sandbox is too
small, the CI provider's permission is missing, the machine is not available.
That is a reason to defer a gate, never a reason to pretend it passed. A
deferral is valid only when all six hold:

1. The deferred gate is **named** (e.g. `build:worker` dry run,
   `scripts/frontend/verify-domain.sh`) and the reason it could not be run is
   written in the PR.
2. The PR carries **PARTIAL** status (Rule 06 §4.5) and the exact command that
   will prove the gate afterwards.
3. The Director's written instruction **names that PR number**. A standing,
   blanket or "do whatever is needed" approval covers no PR at all.
4. The row below is filled in the same PR, before the merge.
5. Rollback is one `git revert`, plus a redeploy of the previous Worker version
   where a Worker is involved. No migration and no data change ride along.
6. The proof is run within **7 days** and its result is appended to the PR. If
   it fails, the merge is reverted through a `fix/` PR — never patched on `main`.

A gate that can be run is never deferred. "The PR is urgent" is not a deferral
reason; only "the gate is not runnable by the merging party" is.

**Register (अब तक की छूट — हर पंक्ति एक PR):**

| Date | PR | Deferred gate | Why it could not run | Proof owed | Closed |
| ---- | -- | ------------- | -------------------- | ---------- | ------ |
| 2026-11-25 | #51 `docs/rules-deferred-gate-exception` | CI check-run status (unreadable) | The agent's GitHub App returns `HTTP 403` on `commits/{sha}/check-runs` and `/status`, so the result cannot be read by the merging party; `mergeable_state` was `unstable` | Read the run in the Actions tab and append the result | **granted 2026-11-25** — Director instruction: "sabhi PR merge kar do". Proof due by 2026-12-02 |
| 2026-11-25 | #47 `fix/astrology-api-origin-and-json-guard` | `build:worker` / OpenNext build | Sandbox dies with OOM at 1.5 GB virtual memory; the workflow cannot be triggered by the agent (`HTTP 403` on Actions) | `Deploy Frontends to Cloudflare` dry run for `astrology`, then `scripts/frontend/verify-domain.sh astrology.nasven.com` | **granted 2026-11-25** — same instruction. Proof due by 2026-12-02 |
| 2026-11-25 | #52 `fix/admin-portal-api-origin` | `build:worker` / OpenNext build | Same sandbox and permission limits as #47 | Same dry run for `admin` and `portal`, then `verify-domain.sh` on both hosts | **granted 2026-11-25** — same instruction. Proof due by 2026-12-02 |

A blanket instruction covers no PR (§2.1 point 3). The instruction behind these three
rows was given in answer to a question that listed exactly these PR numbers, so it
names them. It does **not** extend to any other open PR, and no other row exists.

### 2.2 Mandatory review window (Director direction, 2026-12-23)

1. **No PR may merge within 15 minutes of opening.** A new substantive commit restarts the 15-minute minimum review window. The elapsed time alone never authorizes a merge.
2. Every required CI gate must be observed passing for the exact current PR head. Pending, failed, skipped required checks or unreadable results are not green. For future PRs, §2.1 is retained as historical evidence only; no new deferred-gate merge under this direction.
3. Check all configured AI and human review results. Trigger manual AI review where supported if automatic review does not run. Wait for in-progress reviews; resolve valid findings and document any justified dismissal for human review. Never treat silence as approval or blindly apply bot suggestions.
4. The existing Director approval requirement (Rule 08 §2, item 3) and review-before-merge requirement (Rule 01 §2, item 3) remain binding. Do not self-merge, deploy, or bypass branch workflow.

### 2.3 Proposed temporary optional AI-review scheduling trial

**Status:** PROPOSED, not authorized by this text alone. Requires the Director's written approval naming this amendment PR, the existing §2.2 checks and review, and merge by an authorized maintainer. Only after all three occur may the trial begin, at that merge timestamp (UTC). It ends at **2026-12-28T12:00:00+05:30** (06:30 UTC), or earlier if the Director ends it. If approval or merge occurs at or after expiry, the trial never starts.

- Eligibility: every changed path must be a Markdown file under `docs/audits/` or an existing app-local `README.md` or `MODULE_GUIDE.md` under `frontend/apps/`; an independent reviewer must verify the entire diff is ordinary descriptive documentation. Exclude policy/governance, security/privacy, legal claims, release/deployment, access, credentials, database, code samples that change operational procedures, and any mixed code, config, workflow, test, dependency or lockfile change. When uncertain, use §2.2.
- Only an optional AI review that is not a required CI, branch protection or approval check may remain pending. All required checks on the exact head, human review, explicit approvals and the 15-minute window remain mandatory. Bots remain enabled; never dismiss, suppress, disable or bypass required results.
- Before merge, the accountable maintainer records eligibility, complete diff review, exact head/check results, Director approval, pending optional review and rollback in the PR body or an identified PR comment. Known actionable findings block merge until resolved or justified and accepted. Verify main CI and ordinary deployment after each merge.
- The same maintainer must track the outstanding review, triage its findings promptly, and record the outcome in the same PR before expiry. If still incomplete at expiry, explicitly record the pending follow-up and do not use the exception further; any later actionable defect requires a reviewed correction. An unfinished review is never approval.
- At expiry, §2.2 applies in full without any edit. Record trial closure and unresolved follow-ups in the amendment PR. No extension without a separately reviewed amendment.

## 3. VPS & main

1. The VPS deploys **only** from `main` (`git pull --ff-only origin main`).
2. Never pull a feature branch onto production; never commit on the VPS.
3. VPS-side changes (hotfixes) must come back into the repo via a proper branch.

## 4. GitHub Branch Protection (ताला)

**PARTIAL** until an administrator verifies the effective rules on GitHub.
Require a pull request, an independent approval, resolution of review threads
and passing checks on the current revision. Block force pushes and branch
deletion. Apply the same review process to dependency updates.

Before enforcement, verify that a second eligible reviewer can approve the
Director's own PRs. A PR author cannot provide their own approval. Validate
CODEOWNERS through GitHub and test review routing on a draft PR. Assign a
write-enabled team with coverage for sensitive paths when needed.

Record the verification date and commit in the change PR. Check all three
read-only endpoints after any repository visibility or plan change.

```bash
gh api 'repos/{owner}/{repo}/branches/main' --jq .protected
gh api 'repos/{owner}/{repo}/rules/branches/main' --jq '.[].type'
gh api 'repos/{owner}/{repo}/codeowners/errors' --jq '.errors'
```

When a check runs only for selected paths, require an aggregate result that
also accounts for unaffected paths. Keep the manual review obligation in
effect while configuration is pending.

## 5. What happens if the rule breaks

1. The change is reverted (via the proper branch flow).
2. The reason is documented in a `fix/` PR.
3. Repeat offences escalate to the Director.

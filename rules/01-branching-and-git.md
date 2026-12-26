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
2. The PR carries **PARTIAL** status (Rule 14 §11) and the exact command that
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

### 2.3 Proposed temporary AI-review scheduling exception (Director-approved window)

For a temporary trial ending **2026-12-28 at 12:00 IST**, an optional AI review that has not yet started or completed need not delay an otherwise eligible, low-risk documentation-only PR. This exception applies only after this rule amendment has itself passed the existing review and CI process and has been merged by the authorized maintainer.

- All required CI checks must pass on the exact current head; no required review, branch protection, explicit approval, human review, or the 15-minute minimum window may be bypassed.
- AI review remains enabled. Review existing findings before merge; any known actionable finding blocks merge until resolved or justified and accepted. If later review reveals a genuine defect, log and correct it through a reviewed PR.
- Exclude runtime changes, dependencies, workflows, release/deployment, database, authentication/authorization, credentials, privacy/security, and governance/rules changes from this exception. The existing review process remains mandatory for them.
- Document the PR-specific decision, reviewer, checks, outstanding optional review, and rollback before merging. Continue to verify main CI and standard deployment after each merge.
- This exception expires automatically at the stated time; §2.2 then applies in full. No extension without a separately reviewed amendment. The Director may end the trial earlier.


## 3. VPS & main

1. The VPS deploys **only** from `main` (`git pull --ff-only origin main`).
2. Never pull a feature branch onto production; never commit on the VPS.
3. VPS-side changes (hotfixes) must come back into the repo via a proper branch.

## 4. GitHub Branch Protection (ताला)

The technical lock on `main` (GitHub branch protection / rulesets) requires a
paid plan for private repositories. Current status: **Free plan — the lock is
our rule itself.** Until a Pro/Team plan is active:

1. The rule in this file IS the binding lock — no direct work on `main`, ever.
2. Every AI agent and developer follows branch → PR → merge, strictly.
3. A direct push to `main` (if it happens) is treated as a rule violation:
   the change is reverted through the proper branch flow.

When the plan allows (Pro/Team), enable: Require pull request before merging,
required approvals = 1, block force pushes. Never remove it once enabled.

## 5. What happens if the rule breaks

1. The change is reverted (via the proper branch flow).
2. The reason is documented in a `fix/` PR.
3. Repeat offences escalate to the Director.

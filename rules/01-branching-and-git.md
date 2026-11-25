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
   the person merging, the PR does not merge — unless §2.1 applies.

### 2.1 Deferred-gate exception (एक PR, एक बार, लिखित)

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
| 2026-11-25 | #47 `fix/astrology-api-origin-and-json-guard` | `build:worker` / OpenNext build | Sandbox hits OOM at 1.5 GB virtual memory; the agent's GitHub App has no Actions permission, so the workflow could not be triggered | `Deploy Frontends to Cloudflare` dry run for `astrology`, then `scripts/frontend/verify-domain.sh astrology.nasven.com` | **not granted** — no written instruction yet |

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
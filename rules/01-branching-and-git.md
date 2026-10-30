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

## 3. VPS & main

1. The VPS deploys **only** from `main` (`git pull --ff-only origin main`).
2. Never pull a feature branch onto production; never commit on the VPS.
3. VPS-side changes (hotfixes) must come back into the repo via a proper branch.

## 4. GitHub Branch Protection (ताला)

Repository settings → Branches → Add rule → `main`:
- ✅ Require a pull request before merging
- ✅ Require status checks to pass (CI)
- ✅ Block force pushes

This is the technical lock so that no one — not even automation — can push to
`main` directly. It must be enabled on GitHub and never removed.

## 5. What happens if the rule breaks

1. The change is reverted (via the proper branch flow).
2. The reason is documented in a `fix/` PR.
3. Repeat offences escalate to the Director.
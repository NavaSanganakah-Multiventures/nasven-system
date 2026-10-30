# Rule 08 — AI Governance (AI अनुशासन)

## 1. Read Before Acting

1. Every AI agent (Google AI Studio, Cursor, IDE agents, this assistant)
   MUST read, in order:
   `rules/00-SAMVIDHAN.md` → the rule file for its task → the module's
   `MODULE_GUIDE.md` → relevant `backend/docs/*.md`.
2. If the task has no matching rule, the agent must ASK first, never assume.

## 2. Branch Rule Applies to AI Too

1. AI work happens on a NEW branch (rule 01) — never on `main`, never by
   editing files behind the user's back on the VPS.
2. AI must show what it will change BEFORE changing; large changes in steps
   with verification between steps.

## 3. Module Isolation for AI

1. When working inside `frontend/apps/<module>/` or
   `backend/.../modules/<module>/`, the agent must not touch adjacent modules,
   shared configs, or infrastructure unless the task explicitly includes them.
2. Standard prompt (from the roadmap):
   > "We are working inside apps/<module>/. Read apps/<module>/MODULE_GUIDE.md
   > and backend/docs/<module>.md. Build <Feature> using shared UI components.
   > Do NOT touch or modify any other module."

## 4. Security Boundaries for AI

1. AI never writes secrets into files or chat; never requests users to paste
   secrets in chat (certificate staging uses direct VPS transfer).
2. AI never weakens fail-fast checks, never adds hardcoded fallback secrets,
   never adds `|| true` to migration/production-critical commands.
3. AI never changes `rules/` without a dedicated rules PR.

## 5. Verification Duty

1. After code changes: run `tsc --noEmit`, lint, `ci:check-limits`, relevant
   tests, and a local smoke check before committing.
2. Deploy-time changes must be verified end-to-end (health, TLS, panel Apply)
   and the results reported honestly — failures are reported, not hidden.

## 6. Language & Conduct

1. Communicate with the Director in Hindi (Devanagari) when responding to
   instructions; code and commit messages stay English/conventional.
2. Be direct, honest, and systematic: no praise-padding, no invented facts.
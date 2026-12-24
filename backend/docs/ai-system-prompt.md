---
title: AI contributor guidance
description: Where coding agents find the current NASVEN repository rules and evidence.
---

# AI contributor guidance

**Status: IMPLEMENTED.** This page replaces the retired `nasven-backend` prompt that previously appeared here. That prompt described a backend-only repository, Catalyst AppSail as the current runtime, and the VPS as a future phase. Those statements do not describe the current `nasven-system` monorepo. The older text remains available in Git history for audit, but must not be copied into new agent sessions.

## Start with the repository rules

The authoritative instructions are in the repository, not in a copied chat prompt:

1. Read root `AGENTS.md` and `rules/00-SAMVIDHAN.md`.
2. Read the rule files for the task and the target module's `MODULE_GUIDE.md` where one exists. For UI changes, follow `DESIGN_ARCHITECTURE.md`, `frontend/DESIGN.md`, Rule 25, and the frontend UI skill.
3. Inspect the relevant implementation, tests, open PRs, and recent CI before changing a claim or capability status.
4. Work on a branch and open a focused PR. Follow Rule 01 for the current-head CI, review, and merge requirements.
5. Keep `IMPLEMENTED`, `PARTIAL`, `PLANNED`, and `DEPRECATED` labels tied to evidence. Never imply that a proposed capability is already shipped.

## Current system boundaries

- This is one monorepo with a core API, a Python heavy worker, Cloudflare Worker frontends, two Flutter astrology apps, and Vishtuti AI work. Consult each module's own guide and current code for its actual state.
- The production API runs in Docker Compose on the Linux VPS with external Neon PostgreSQL; frontends deploy as Cloudflare Workers. Rule 05 and the deployment workflows own the exact process.
- NASVEN's stated direction includes AI and deep technology research and product development alongside Vedic and Indian Knowledge Systems research. Rule 20 owns corporate claims and compliance; its §5 records that research direction. The direction alone does not prove that every proposed product is implemented.
- Coding agents must keep secrets out of code and chat, preserve module boundaries, and report test and deployment results accurately.

For a new coding session, provide the repository path, task goal, affected module, and acceptance criteria, then point the agent to these files. Do not use a fixed prompt as a substitute for reading the current repository state.

---
title: "Archived: Legacy Client Portal Verification (2026-11-17)"
description: "Historical Phase D3/D4 record. The legacy module was retired; this is not a current product or API contract."
---

> **STATUS: DEPRECATED / REMOVED IN PHASE D3** — Legacy Client Portal (`modules/portal/*` and `frontend/apps/portal`) has been decommissioned under Constitutional Rule 20. Retained as historical note after Phase D4 table retirement.
> **Phase D4:** all non-Vedic tables referenced here were dropped by migration `0060_retire_non_vedic_tables.sql`; this document is historical reference only.

# Client Portal — Verification Note (P0)

**Date:** 17 November 2026
**Module:** `backend/services/core-api/src/modules/portal/` · `frontend/apps/portal/`
**Rules applied:** Rule 00 §2.1, Rule 16, Rule 14 §11 (status labels)
**Branch:** `chore/portal-status-verification`
**Scope of this PR:** verification only — **no behaviour change, no schema change, no new route.**

> Purpose: before we build intake forms (P1), requests and quotes (P2), the client activity
> feed (P3) and payments (P4), we must know what the portal actually enforces today and what
> it only claims. Everything below was read from the code, not from memory.

---

## 1. What is enforced (verified in code)

| # | Claim | Evidence | Verdict |
|---|-------|----------|---------|
| V1 | A client can never read another organization's data | `portal.auth.ts:22-37` — non-superadmin is *mathematically* bound to `user.orgId`; the `?orgId=` query, `x-organization-id` header and body `orgId` are ignored for non-superadmins | IMPLEMENTED |
| V2 | Every controller resolves the org through one helper | `resolvePortalOrgId` is used in all 8 controllers (connections, github, integrations, milestones, projects, pm.extras, runs, tasks) | IMPLEMENTED |
| V3 | Only OWNER / ADMIN roles enter the portal | `portal.auth.ts:44-62` (`portalRbacMiddleware`) | IMPLEMENTED |
| V4 | Offboarding is human-only | `portal.routes.ts:84` — `superAdminOnlyMiddleware()` on `POST /clients/:id/offboard` | IMPLEMENTED |
| V5 | Credentials are encrypted, not stored in clear | `portal.crypto.service.ts` AES-256-GCM, per-row IV, `key_version` rotation | IMPLEMENTED |
| V6 | Deploy / migrate / backup actually run | Backend docs state every trigger is `SIMULATED`; no execution plane is wired | SIMULATED — **not** IMPLEMENTED |

---

## 2. Gaps found (each is a named input to a later phase)

**G1 — Client write permissions are wider than "see my progress" (risk: HIGH, fixes in P3).**
The router has 40 routes; 24 are non-GET and only one of them is Superadmin-gated (offboard).
Because `portalRbacMiddleware` admits any client OWNER/ADMIN, a client can today create, move and
**delete** tasks, milestones, issues and timelogs, and can connect or revoke vault credentials.
The Director's requirement is that the client *sees* progress and *requests* changes — not that he
edits or deletes our project records. P3 must introduce a read-only client surface plus the
request flow, instead of relaxing nothing and leaving this open.

**G2 — Audit coverage is thin, so an activity feed would be almost empty (risk: MEDIUM, fixes in P3).**
`portal_audit_log` is written only by the project lifecycle
(`portal.projects.service.ts:152,171`). Milestone, task, issue, timelog and connection mutations
write no audit row. If we shipped the activity feed today it would show projects only, and the
client would still phone us to ask what happened this week.

**G3 — The client module guide claims capabilities that do not exist (risk: HIGH for trust, fixed in this PR).**
`frontend/apps/portal/MODULE_GUIDE.md` listed "1-Click Live CI/CD Triggers — direct 1-click
deployment to Cloudflare Pages edge / VPS and automated encrypted database backups" as a core
capability. Per backend docs every DEPLOY / MIGRATE / BACKUP trigger is `SIMULATED`: the button
records the request and nothing executes. This PR corrects the guide to say so.

**G4 — No intake, request, quote or payment surface exists at all (risk: — , that is P1, P2, P4).**
No route, table or screen for: client onboarding form, change/implementation request, quote,
payment order, webhook or receipt. Confirmed by route listing and by migrations 0042–0046.

**G5 — The client frontend is a single page (risk: MEDIUM, fixes across P1–P4).**
`frontend/apps/portal/app/` contains one `page.tsx`; the views are components (connections, GitHub,
projects, runs history, PM). There is no activity timeline, no form surface and no billing surface.

---

## 3. What this PR changes

1. Adds this verification note (new file).
2. Corrects `frontend/apps/portal/MODULE_GUIDE.md` so the CI/CD and backup buttons are described as
   `SIMULATED`, and the write routes are described as pending the P3 read-only split.
3. Adds a pointer line in `backend/docs/portal.md` to this note, so the status block and the
   verification cannot drift apart.

Nothing else. No code path changes, therefore no gate can regress.

---

## 4. Gates

- `backend/scripts/ci/` verifiers (modularity, line-limit, schema symmetry)
- `pnpm build` and `pnpm typecheck` in `frontend/`
- No migration in this PR, so no schema symmetry change

## 5. Rollback

Revert this PR. It is documentation only; no data, no schema, no runtime.

---

## 6. Status after this PR (Rule 14 §11)

**PARTIAL — honest by construction.** Portal auth, scoping, vault and project management are
IMPLEMENTED and verified above (V1–V5). Execution triggers remain SIMULATED (V6). Intake forms,
requests, quotes and payments remain PLANNED (G4). Client-facing read-only surface and audit
coverage are the next two pieces (P3, G1–G2).

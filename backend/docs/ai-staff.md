---
title: "Archived: AI Staff — Phase 0 Foundation"
description: "Historical Phase D3/D4 record. The legacy module was retired; this is not a current product or API contract."
---

> **STATUS: DEPRECATED / REMOVED IN PHASE D3** — The `/api/v1/ai-staff` proactive agent, copilot chat, approval inbox, and outbound dispatch module (`modules/ai-staff/*`) was decommissioned under Constitutional Rule 20 (`Vedic / IKS + Core Platform` focus). Core AI capabilities continue under `/api/v1/ai/*` (`backend/docs/ai-providers.md`). Retained strictly as historical API/schema reference after Phase D4 table retirement.
> **Phase D4:** all non-Vedic tables referenced here were dropped by migration `0060_retire_non_vedic_tables.sql`; this document is historical reference only.

# AI Staff — Phase 0 Foundation Specification

**Module:** `/api/v1/ai-staff`
**Brand:** NASVEN
**Parent Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
**RBAC:** `OWNER`, `ADMIN` (org-scoped; org comes from the verified JWT, never a header)
**Tables:** `org_ai_settings`, `agent_policies`, `policy_versions`, `policy_runs`, `agent_actions`, `action_outcomes`, `event_outbox` (migration `0036_ai_staff_foundation.sql`)

---

## 1. What Phase 0 delivers

AI Staff is the layer where the platform works on its own: an organization writes its rule in plain Hindi/English, NASVEN AI compiles it into a machine-readable policy, shows exactly what it would do today, and then keeps doing it — within the autonomy the organization allowed.

Phase 0 builds the foundation only:

| Capability | Status in Phase 0 |
| :-- | :-- |
| Autonomy ceiling + quiet hours + caps per org | ✅ Done |
| Kill switch (pause every policy at once) | ✅ Done |
| Natural-language policy compiler (deterministic + AI fallback) | ✅ Done |
| Policy validation against a fixed tool/event catalogue | ✅ Done |
| Dry-run preview (how many, how much, which names) | ✅ Done (fees, absence, call) |
| Policy lifecycle (DRAFT → ACTIVE → PAUSED) + immutable versions | ✅ Done |
| Internal event bus (outbox) + dispatcher matching policies | ✅ Done |
| Action ledger + outcome table | ✅ Done (write paths; sending is Phase 1) |
| **Actually sending WhatsApp / calls** | ⛔ Phase 1 (absence pack) / Phase 2 (fees ladder) — SMS is out of scope |
| Dashboard UI | ⛔ Phase 1 (API is ready for it) |

**Important:** the dispatcher records what it *would* do (`agent_actions.status = PENDING_APPROVAL`, `payload.phase = 0`). No message leaves the platform in Phase 0 — this is deliberate, so the loop can be observed safely before it is allowed to speak to parents.

---

## 2. Autonomy model

Autonomy is a **ceiling**, not a global switch. The org sets a ceiling; every policy picks a level inside it. Two hard caps sit above both:

1. **Tool ceiling** — some tools can never exceed a level (parent calls = `APPROVE`, refunds/plan changes do not exist as tools at all).
2. **Org ceiling** — set by the OWNER via `PUT /settings`.

| Level | Behaviour |
| :-- | :-- |
| `SUGGEST` | Proposals only; a human does everything |
| `APPROVE` | Fully prepared, one click to execute (default) |
| `AUTO` | Runs inside limits, daily digest to the owner |
| `FULL` | Runs autonomously, only exceptions raise alerts |

Defaults are conservative on purpose: ceiling `APPROVE`, quiet hours `21:00–09:00`, 200 actions/day, 20 calls/day, ₹1,000 monthly AI cost cap.

---

## 3. Policy compiler

Two paths, in this order:

1. **Deterministic parser** (`policy.parser.ts`) — regex + vocabulary for the phrasings owners actually type. Free, instant, predictable. Understands Hinglish and Devanagari:
   * `har Somwar subah 9 baje bakaya fees ka reminder bhejo` → `lms.send_fee_reminder`, cron `0 09 * * 1`
   * `jo bachche lagatar teen din nahi aaye unke ghar call karo` → `lms.propose_parent_call`, `APPROVE`
   * `har Ravivar shaam 6 baje report bhejo` → `lms.send_weekly_digest`, cron `0 18 * * 0`
2. **AI fallback** — the existing `AiOrchestrator` (Gemini / Cloudflare / Catalyst / deterministic adapters) with a strict JSON instruction listing the allowed tools and triggers. If the model replies `{"unsupported": true}` the API returns a clear "samajh nahi paya" with an example instead of guessing.

**Neither path is trusted.** Every result goes through `validatePolicy`, which enforces:

* `PolicySchema` (zod) — shape, cron present for `schedule`, event/field present for the other trigger types
* tool exists in `policy.catalog.ts`
* event name exists in the event catalogue; threshold field is supported
* autonomy ≤ tool ceiling **and** ≤ org ceiling

Failures raise `PolicyValidationError` → HTTP 400 with a `details[]` array explaining exactly which rule failed.

---

## 4. Dry-run preview

`POST /policies/preview` and `POST /policies/:id/dry-run` return:

```json
{
  "supported": true,
  "tool": "lms.send_fee_reminder",
  "affected": 18,
  "totalAmountPaise": 46200000,
  "samples": [{ "label": "Aarav Sharma", "detail": "INV-2026-0114 · ₹12,500" }],
  "note": null
}
```

Queries are org-scoped from the caller's context (never from the policy body), capped at 200 rows, and return only 5 samples. Supported today: fee reminder, invoice reminder, absence alert, absentees list, parent-call proposal. Other tools return `supported: false` rather than a misleading zero.

---

## 5. API

| Endpoint | Method | Purpose |
| :-- | :-- | :-- |
| `/api/v1/ai-staff/settings` | GET | Read ceiling, quiet hours, caps, kill switch |
| `/api/v1/ai-staff/settings` | PUT | Update settings (validated + clamped) |
| `/api/v1/ai-staff/kill-switch` | POST | `{ "on": true }` pauses every policy |
| `/api/v1/ai-staff/catalog` | GET | Tools, events, threshold fields (for the dashboard) |
| `/api/v1/ai-staff/policies/preview` | POST | `{ "text": "..." }` → understood policy + dry run |
| `/api/v1/ai-staff/policies` | POST | `{ "text": "...", "activate": false }` → save (DRAFT) |
| `/api/v1/ai-staff/policies` | GET | List policies of the org |
| `/api/v1/ai-staff/policies/:id` | GET | One policy |
| `/api/v1/ai-staff/policies/:id/status` | POST | `{ "status": "ACTIVE" \| "PAUSED" \| "DRAFT" }` |
| `/api/v1/ai-staff/policies/:id/dry-run` | POST | Re-run the preview for a saved policy |
| `/api/v1/ai-staff/actions` | GET | Action ledger (what the AI proposed/did) |
| `/api/v1/ai-staff/approvals` | GET | Approval inbox (`?status=PENDING`) |
| `/api/v1/ai-staff/approvals/:id/decide` | POST | `{ "decision": "APPROVE" \| "REJECT", "note"?: string }` |
| `/api/v1/ai-staff/approvals/expire` | POST | Sweep stale pending approvals to `EXPIRED` |
| `/api/v1/ai-staff/policies/:id/run` | POST | Manual execution of one policy (dashboard "run now") |

Error codes: `POLICY_INVALID` (400), `POLICY_NOT_FOUND` (404), `POLICY_NOT_ACTIVE` (409),
`AI_KILL_SWITCH_ON` (409), `OWNER_ONLY` (403 — only the OWNER may change `autonomyCeiling`),
`ORG_REQUIRED` (403 — no tenant in context).

**Decision safety:** the approve/reject write is an atomic claim (`UPDATE … WHERE status = 'PENDING'`
+ `RETURNING`), so two concurrent decisions cannot both win; if the linked action update fails the
decision is reverted. `POST /policies/:id/run` refuses anything that is not `ACTIVE`.

---

## 5b. Approval inbox (Phase 1, slice 1)

Because the default ceiling is `APPROVE`, every write action must wait for a human. `approval_requests` (migration `0037`) is that waiting room.

| Rule | Behaviour |
| :-- | :-- |
| When a request is created | `resolveExecution` says a human is needed: `APPROVE` autonomy, a tool pinned to `APPROVE` (parent calls), or an amount above the tool threshold (₹25,000) |
| Deadline | 48 hours from creation (`expires_at`) |
| Decision | `APPROVE` → linked action becomes `READY` (slice 2 sends it) · `REJECT` → action becomes `SKIPPED` |
| Double decide | Refused — `assertDecidable` rejects anything not `PENDING` or already expired |
| Expiry | `POST /approvals/expire` (or a cron) sweeps stale rows to `EXPIRED` and skips their actions |
| Audit | `decided_by`, `decided_at`, `decision_note` are stored on the row |

**Executor order** (`policy.executor.ts`) — the same for manual, scheduled and event-triggered runs:

1. **event idempotency** → a retried outbox event returns `DUPLICATE`, never a second action
2. kill switch → run `BLOCKED`, nothing else
3. dry-run → `affected` and `totalAmountPaise`
4. `affected === 0` → run `DONE`, clean no-op
5. quiet hours (outreach tools only) → run `BLOCKED` — evaluated on the **organization's clock** (`org_ai_settings.timezone`, default `Asia/Kolkata`), never the server's UTC
6. daily action cap → run `BLOCKED`, owner must notice (counts only `READY`/`SENT` actions since local midnight)
7. autonomy mapping → `SUGGESTED` / `PENDING_APPROVAL` / `READY`
8. ledger row + approval row (when needed)

Slice 1 stops at `READY` on purpose: no message leaves the platform until the sender in slice 2 exists.

---

## 5c. Model-driven tool planning (Copilot v2)

The regex intents are the fast path: free, instant and predictable. Anything they cannot
classify now goes to a **planner** instead of straight to a chat answer.

1. `ai-copilot.tool-registry.ts` is the single list of tools the copilot may run. Every
   entry is a **read** — `books.list_overdue_invoices`, `lms.list_absentees`,
   `desk.list_tickets`, `crm.pipeline_summary`. Writes (policy draft, approvals) stay on
   the deterministic path, so a model can never trigger one by itself (Rule 14 §5).
2. `ai-copilot.planner.ts` asks the model for exactly one JSON object:
   `{"tool": "<name>" | null, "args": {}, "reason": "..."}` at `temperature: 0`.
3. `parsePlan()` is strict: fenced JSON is accepted, prose is not, an unregistered tool is
   refused, and non-object `args` are sanitised to `{}`. Anything doubtful becomes `null`.
4. `null` means "no tool" and the normal chat reply runs — the copilot never guesses.

So `"pending dues batao"` or `"kal kaun nahi aaya"` still reach the right tool even though
the regex did not know those phrasings, while a destructive request
(`"drop the crm_contacts table"`) can never map to anything: it is not in the catalogue.

## 5d. Outbound packs (Phase 1, slice 2)

The first real send path. `POST /api/v1/ai-staff/actions/:id/dispatch` takes a `READY` action
and runs one pack through `messaging/messaging.dispatch.ts`. Two packs exist:
`lms.send_absence_alert` (today's absentees) and `books.send_invoice_reminder` (overdue invoices,
guardian phone from the linked CRM contact). The dispatcher is pack-agnostic — the tool name
picks the recipients and the template from `messaging.packs.ts`.

**Order of checks (Rule 14 §6 blast radius)** — nothing is sent if any step refuses:

1. the action exists **inside this org**, its tool is allow-listed (`lms.send_absence_alert`)
   and its status is `READY` (a `PENDING_APPROVAL` action answers `APPROVAL_REQUIRED`);
2. the org's kill switch is off;
3. the org's own clock is outside quiet hours (`isQuietNow`, `Asia/Kolkata` by default);
4. per recipient: a phone exists, the parent has not opted out, and no message for this
   action + recipient + template was already sent today (unique index
   `uq_message_dispatch_once_per_day` — the real dedupe);
5. the template renders with every required variable (a missing name throws rather than
   sending a broken sentence).

**Transport.** `messaging.transport.ts` has exactly one implementation, `LogTransport`: it
records `SIMULATED` and never touches the network, so a dev or CI run cannot message a real
parent. The channel is **WhatsApp**.

SMS is deliberately **not** part of this pipeline — no Plivo SMS wiring, no SMS fallback, no
provider flag. When the WhatsApp provider (marketplace) and its template approval exist, a
WhatsApp transport implements the same interface and nothing else changes.

**New tables (migration 0040).** `messaging_opt_outs`, `messaging_consents` (DPDP proof per
purpose) and `message_dispatch_log` (one row per attempt, plus the per-day dedupe index).

**Endpoints.** `POST /actions/:id/dispatch`, `GET|POST /opt-outs`, `GET /dispatch-log` —
all `OWNER`/`ADMIN`, all org-scoped from the JWT.

## 6. Internal event bus

Producers write to `event_outbox`; `EventDispatcher` (in-process loop, started from `server.ts`, stopped on SIGTERM) claims a batch with `FOR UPDATE SKIP LOCKED`, matches the org's `ACTIVE` event-triggered policies, writes a `policy_runs` row and records the action.

* Retries: squared backoff, `max_attempts` (5) then `DEAD`.
* Kill switch on: runs are recorded as `BLOCKED` and nothing else happens.
* First producer shipped: `attendance.marked` from `lms.school.controller.ts` (`markAttendance`). It is fire-and-forget, so the request never waits.

Event catalogue lives in `policy.catalog.ts` (`EVENT_CATALOG`). Adding an event means adding it there **and** in the producer — a policy naming an unlisted event is rejected at compile time.

---

## 7. Verification

```bash
npx tsx backend/tests/test-ai-staff-foundation.ts   # no database needed (mock store)
npm run ci:check-limits
npx tsc --noEmit && npm run lint
```

The suite asserts the safety properties, not just the happy path: default ceiling, clamping, rejection of unknown tools/events/levels, tool-ceiling vs org-ceiling precedence, kill-switch blocking, and that the dispatcher tolerates an empty or unreadable outbox.

---

## 8. Next (Phase 1 / Phase 2)

1. Absence pack (slice 2): a sender that consumes `READY` actions — WhatsApp via the marketplace `IMessagingProvider`, per-parent dedupe, opt-out register, `max_per_day` enforcement. No SMS channel.
2. Fees ladder: 5 stages, `stop_when: payment.received`, partial-payment handling.
3. Dashboard: "aaj AI ne kya kiya / aapke faisle ka intezaar / kya kaam aaya" using `/actions`, `/policies` and `/settings`.
4. Outcome attribution: `action_outcomes` written from `payment.received` and next-day attendance.

---

## 9. Conversational AI Staff Copilot & Universal Mesh (Migration 0039)

Phase 1 introduces the Conversational Copilot: an interactive, conversational chat interface in Admin Console where institution heads talk in natural Hindi/English. The copilot directly reads across Books, LMS, CRM, and Desk, presents structured rich cards, and compiles automated background policies with a single instruction.

### Tables
* `ai_chat_conversations`: `(id, org_id, user_id, title, created_at, updated_at)`
* `ai_chat_messages`: `(id, conversation_id, org_id, role, content, tool_calls, tool_results, created_at)`

### Endpoints
* **`POST /api/v1/ai-staff/chat`**
  * Headers: `Authorization: Bearer <jwt>`, `Content-Type: application/json`
  * Body: `{"message": "string", "conversationId"?: "uuid"}`
  * Returns: `{ success: true, data: { conversationId, reply, toolsCalled, uiCardType, uiData } }`
  * UI Card Types: `'invoices'` | `'absentees'` | `'tickets'` | `'deals'` | `'policy'`
* **`GET /api/v1/ai-staff/conversations`**
  * Returns list of user's active conversations sorted by `updated_at DESC`.
  * Every conversation is scoped to one `(org_id, user_id)` pair: another user's `conversationId` is never reused, read or written, even inside the same organisation.
* **`GET /api/v1/ai-staff/conversations/:id`**
  * Returns full chronological message history for the conversation.
* **`DELETE /api/v1/ai-staff/conversations/:id`**
  * Deletes conversation and cascades messages.

### Built-in Copilot Direct Execution Tools
1. `books.list_overdue_invoices`: Live query of pending/overdue invoices with total outstanding amount.
2. `lms.list_absentees`: Live query of daily attendance records for `status = 'ABSENT'` joined with scholar register and guardian contacts.
3. `desk.list_tickets`: Live query of open support tickets prioritized by SLA urgency.
4. `crm.pipeline_summary`: Aggregated deal pipeline volume grouped by stages.
5. `policy.create_draft`: natural-language compilation into a **DRAFT** `agent_policies` row plus a dry-run preview (affected records, amount, warnings). Nothing goes live from chat: activation is a separate explicit call (`POST /api/v1/ai-staff/policies/:id/status`), per Rule 14 §4.2.


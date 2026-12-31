---
title: NASVEN Cowork — संवाद और इतिहास
description: Cowork conversation API, durable thread identity and recovery behavior.
---

# Cowork conversation API

**Status (`Rule 06 §4.5`):** `IMPLEMENTED` — conversation routes and
saved-thread recovery contract. Production Cloud Run migration is not implied.

The central NASVEN authentication and authorization boundary remains in Core
API. All conversation lookups and writes are scoped to the authenticated
user. LangGraph thread identifiers are internal conversation state, not
client-controlled routing or disposable cache entries.

| Method and route | Contract |
| --- | --- |
| `POST /api/v1/cowork/conversations` | Create a separate conversation |
| `GET /api/v1/cowork/conversations` | List caller's conversations |
| `GET /api/v1/cowork/conversations/:id` | Load conversation and visible history |
| `POST /api/v1/cowork/conversations/:id/messages` | Send and return a complete reply |
| `POST /api/v1/cowork/conversations/:id/messages/stream` | Stream delta/done/error JSON events |
| `DELETE /api/v1/cowork/conversations/:id` | Delete conversation; upstream deletion is best effort |

### Saved-thread recovery

History requests indicate `messagesStale` and `messagesStaleReason` (missing
thread `gone` or transient `unavailable`), distinct from an empty history.
A client should retain already displayed history for the same conversation
while retrying a failed history load.

Both send paths preserve the assigned thread when a run returns HTTP 404.
They retry once only if the same thread state is readable and the assistant
identifier changes after a fresh lookup. Same-thread deduplication and the
selected provider are retained. A missing or unreadable thread returns
`AGENT_THREAD_UNAVAILABLE` in the existing error envelope. The internal
`CoworkError` has status 502; `cowork-http.ts` maps it to HTTP 503 for
non-streaming responses. For the streaming route, the controller's
`createCoworkSseBody` catches the generator error and enqueues a JSON SSE
`type: error` event, even if no delta was emitted. A second failure
does not create a replacement. A successful new reply alone is not evidence
that the historical messages have recovered. Reload the history after the
service recovers, or explicitly create a separate new conversation.

Routes, authentication, request fields and JSON/SSE envelopes remain compatible.
The change does not implement checkpoint import, multi-instance routing,
cross-provider migration or automated restoration. Never route production
threads to a new backend until durable recovery and affinity are verified.

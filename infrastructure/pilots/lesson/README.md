# Cowork lesson recovery rehearsal

Run `npm ci --legacy-peer-deps` then `bash infrastructure/pilots/lesson/test.sh` at the repository root with Docker available. This creates a loopback-only disposable PostgreSQL 17 container, runs synthetic Hindi data through two independent pools and removes the container. No production schema, route, secret or provider call is involved.

The trusted caller supplies tenant and teacher UUIDs from the authenticated context. The request UUID is stable across retries. A duplicate with different notes fails. A reviewer must approve the exact persisted draft before an export can claim a lease. The driver returns the saved stage on duplicate delivery. A production scheduler would need to revisit expired exports and pending reconciliation.

| Provider contract | Production prerequisite |
| --- | --- |
| quickML(notes, key) | Confirm regional endpoint, model, authorization, budget and data retention. Bound latency below the two-minute lease. |
| lookupDraft(key) | Only accept an existing result for the same operation. If lookup is unsupported, hold for manual reconciliation. Never blindly repeat inference after timeout. |
| appSail(draft) | Require a deterministic plain text transformation without external writes. |
| putIfAbsent(key, report) | Require a private conditional object write and verify the existing digest on conflict. |

QuickML and object storage are in-memory test doubles. The real plain-text formatter runs over loopback HTTP. Its proposed AppSail startup command is `node formatter.mjs` with the platform port `X_ZOHO_CATALYST_LISTEN_PORT`. For future staging only, register `LESSON_FORMATTER_TOKEN` under Rule 24 before binding a dedicated 32-byte lowercase hex secret to the formatter and its caller. The test generates a disposable token. Do not reuse Zoho OAuth, inference or production keys.

The internal `POST /v1/lesson` accepts a JSON object with only a nonempty draft string (maximum 16,000 UTF-16 units, 64 KiB request). Require bearer auth over TLS outside loopback. Return UTF-8 plain text, 401 for bad credentials, 415 for unsupported media type, 413 for oversize payloads and 400 for malformed drafts. Limit access at the gateway before any live deployment. No Core endpoint changes.

The test replaces database clients and simulates lost responses. Restarting the provider, real LangGraph checkpoints, Cloud Tasks retries and cloud permissions require staging evidence before rollout. The schema is scoped to a random test namespace. No production migration is included.

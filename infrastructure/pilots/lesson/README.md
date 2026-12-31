# Cowork lesson recovery rehearsal

Run `npm ci --legacy-peer-deps` then `bash infrastructure/pilots/lesson/test.sh` at the repository root with Docker available. This creates a loopback-only disposable PostgreSQL 17 container, runs synthetic Hindi data through two independent pools and removes the container. No production schema, route, secret or provider call is involved.

The trusted caller supplies tenant and teacher UUIDs from the authenticated context. The request UUID is stable across retries. A duplicate with different notes fails. A reviewer must approve the exact persisted draft before an export can claim a lease. The driver returns the saved stage on duplicate delivery. A production scheduler would need to revisit expired exports and pending reconciliation.

| Provider contract | Production prerequisite |
| --- | --- |
| quickML(notes, key) | Confirm regional endpoint, model, authorization, budget and data retention. Bound latency below the two-minute lease. |
| lookupDraft(key) | Only accept an existing result for the same operation. If lookup is unsupported, hold for manual reconciliation. Never blindly repeat inference after timeout. |
| appSail(draft) | Require a deterministic plain text transformation without external writes. |
| putIfAbsent(key, report) | Require a private conditional object write and verify the existing digest on conflict. |

The providers are in-memory test doubles. The test replaces database clients and simulates lost responses. Restarting the provider, real LangGraph checkpoints, Cloud Tasks retries and cloud permissions require staging evidence before rollout. The schema is scoped to a random test namespace. No production migration is included.

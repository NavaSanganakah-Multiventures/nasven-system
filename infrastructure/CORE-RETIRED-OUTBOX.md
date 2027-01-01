# Core retired outbox drain — #953 / #946

**PARTIAL (implementation candidate; PostgreSQL CI and review required).** The legacy event-triggered AI Staff policy engine was retired (migration 0060 retains event_outbox). The current dispatcher claims PENDING rows as RUNNING, then separately marks them DONE without policy work. A replica dying in between strands the rows in RUNNING. It also writes each row twice.

The candidate uses one parameterized, bounded UPDATE with FOR UPDATE SKIP LOCKED to finish due PENDING rows, increment attempts once, clear old error and set processed_at. Concurrent ticks skip locked rows; an aborted statement leaves PENDING and a committed statement cannot process the same DONE row again. The existing tick result shape, timer/cron adapters and Cowork scheduling call remain unchanged. A database failure rejects the tick, rather than claiming completion. Historical RUNNING, DEAD, future-due and DONE rows are untouched. No production schema or new service is required.

Only applicable to the retired **side-effect-free** drain. Do not mark payment, email, AI, external tool or heavy-worker jobs DONE this way; those require separately designed durable execution leases and idempotency. Historical RUNNING recovery requires explicit review of row history; this PR does not modify existing records or imply complete job recovery.

Tests: synthetic query bounds/error contract; existing disposable real PostgreSQL Recovery + Step-Up CI runs a separate two-connection isolated schema fixture with an uncommitted drain, concurrent skip-locked drain, rollback, retry, exactly one attempt and unaffected historical/future rows. Local synthetic only until CI proves the SQL. No live traffic, secrets or schema change.

Rollback: revert the code PR to the previous dispatcher implementation. The table shape and already-completed rows remain compatible; no migration downgrade. No cloud activation or VPS cutover implied.

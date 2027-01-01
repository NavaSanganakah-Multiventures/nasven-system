# Cowork Zoho refresh coordination

PARTIAL. Apply additive migration 0112 before deploying Core. The internal
lease table stores a connector UUID, a random owner UUID and a database
deadline. It contains no tokens. The global connector ID is the lock key.
Normal connection reads still enforce the user and provider.

Replicas claim a 45-second lease with a short PostgreSQL upsert. Contenders
wait outside the pool for up to 18 seconds plus query latency. The winning
replica rechecks the generation and reuses another replica's valid token
when possible. Zoho's 15-second call runs outside the database transaction.
Each protected query locks the live lease row and checks ownership in the
same transaction. The final update also compares both encrypted tokens and
connection status. A stale owner cannot write or delete another owner's lease.

Cleanup is best effort. After a crash the next request can reclaim an expired
row. An interrupted rotation can still require reconnecting the account.
A paused process can outlive its lease. Exactly-once external execution is
not guaranteed. Monitor connector errors and pool occupancy before scaling.

Run backend/tests/test-zoho-refresh-lock.ts with tsx against disposable CI
PostgreSQL and run the Cowork smoke suite. The test holds a synthetic provider
call open while a single-connection pool serves another query. It also checks
takeover, stale writes, timeouts and cleanup without any real provider tokens.

Drain refresh traffic during version changes. For rollback, return to a single
replica of the previous application version and retain the additive table.
Production rollout requires separate approval.

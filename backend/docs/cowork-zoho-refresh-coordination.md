# Cowork Zoho refresh coordination (stateless migration foundation)

The Zoho Books access-token refresh code previously coalesced only within
one process. PostgreSQL CAS prevented a stale response from overwriting a
new grant, but two replicas could still send the same refresh grant to
Zoho at once. The new per-grant advisory transaction lock serializes refresh
attempts across healthy connections to the same PostgreSQL primary. A
contender returns its connection after each unsuccessful try and waits
outside the pool. The wait budget is checked again after lock acquisition;
late acquisitions fail before provider work. Database connection/query latency
and cleanup are separate from the lock wait budget. The existing connector-upstream
error status reports contention. An explicit zero wait makes one nonblocking
lock attempt.

After acquisition, re-read the encrypted grant on the same transaction
connection. If another replica committed a still-valid generation,
reuse it. Otherwise refresh the persisted grant and perform the existing
generation-bound CAS on that connection. A concurrently disconnected or
replaced grant still cannot be overwritten. No token is part of the lock
key; no new secret or schema change. The existing local coalescing remains
an optimization. Failure to obtain the database transaction fails closed.

Capacity and rollout constraint: one successful refresh holds a pooled DB
connection and an open transaction across the provider HTTP deadline (15s)
and the CAS. This is intentional: unlocking before the outbound refresh
allows concurrent replicas to send duplicate refreshes. Do not move the
provider call outside the lock without a durable claim/reconciliation protocol.
A per-process admission guard now limits outstanding refresh operations (including
lock attempts and waiting) to floor(DB_POOL_MAX / 2). The existing same-generation
promise can still be shared. Saturated distinct refreshes fail with retryable
503 before starting a transaction. The slot is released on success or failure.
The pool configuration must be a safe integer of at least 2; otherwise fresh
access tokens still work, but refresh fails closed because no headroom can be
reserved. This guard bounds connection usage from this path, not from other
database workloads. Before any multi-instance rollout, measure actual pool
headroom including health/auth and ensure the sum of replica pool maxima fits
the Neon connection budget. Load-test distinct-grant saturation, acquisition
timeout, lock latency, normal request latency and connection return; keep rollout
blocked if regular requests starve. This is not a production capacity proof.

CI: separate mock tests for busy/rollback behavior and a disposable real
PostgreSQL test with two independent pools. Existing Cowork regressions
exercise refresh rotation, late rejection, re-consent and disconnect.
This change does not prove exactly-once remote refresh if a DB transaction
or process is lost after the provider has accepted a request. A durable
ambiguous-result record/reconciliation policy, actual Neon pooling and
timeout/load tests remain required before multi-instance Cowork rollout.
Do not claim VPS retirement or perform a live OAuth call from the tests.

[PostgreSQL transaction advisory locks](https://www.postgresql.org/docs/15/functions-admin.html).

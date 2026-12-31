# Cowork Zoho refresh coordination (stateless migration foundation)

The Zoho Books access-token refresh code previously coalesced only within
one process. PostgreSQL CAS prevented a stale response from overwriting a
new grant, but two replicas could still send the same refresh grant to
Zoho at once. The new per-grant advisory transaction lock serializes refresh
attempts across healthy connections to the same PostgreSQL primary. A
contender returns its connection after each unsuccessful try and waits
outside the pool. A bounded wait reports the existing connector-upstream
error status instead of continuing indefinitely.

After acquisition, re-read the encrypted grant on the same transaction
connection. If another replica committed a still-valid generation,
reuse it. Otherwise refresh the persisted grant and perform the existing
generation-bound CAS on that connection. A concurrently disconnected or
replaced grant still cannot be overwritten. No token is part of the lock
key; no new secret or schema change. The existing local coalescing remains
an optimization. Failure to obtain the database transaction fails closed.

CI: separate mock tests for busy/rollback behavior and a disposable real
PostgreSQL test with two independent pools. Existing Cowork regressions
exercise refresh rotation, late rejection, re-consent and disconnect.
This change does not prove exactly-once remote refresh if a DB transaction
or process is lost after the provider has accepted a request. A durable
ambiguous-result record/reconciliation policy, actual Neon pooling and
timeout/load tests remain required before multi-instance Cowork rollout.
Do not claim VPS retirement or perform a live OAuth call from the tests.

[PostgreSQL transaction advisory locks](https://www.postgresql.org/docs/15/functions-admin.html).

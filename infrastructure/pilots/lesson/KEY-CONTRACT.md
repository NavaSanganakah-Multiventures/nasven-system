# Durable lesson operation key contract

This is an isolated pilot, not a production migration. The trusted caller
provides tenant UUID, teacher UUID and a stable request UUID. Each must use
standard hyphenated UUID spelling; upper/lower case variants are accepted
and normalized to lowercase before SQL queries, provider lookups or storage
keys. Other PostgreSQL-specific spellings are rejected at the adapter
boundary, before a job can claim a lease.

PostgreSQL's UUID primary key already treats case variants as equivalent,
but string keys in object storage and provider reconciliation are case
sensitive. Without canonicalization, a response lost after generating a
draft or uploading a report could cause a later retry of the same database
row to look up a different draft or create a second object.

The canonical operation key is the normalized tenant, teacher and request
UUIDs joined by slashes. The export object suffix is `/lesson.txt`.
Never send the key to a model or log it publicly. The conditional storage
write, digest comparison and authorization are still live-provider gates.

The isolated PostgreSQL regression submits using uppercase UUIDs and
reconciles using lowercase after a lost inference reply and export
acknowledgement. It checks exactly one inference and one object. The
offline parameter test checks canonicalization and rejects invalid inputs.
No production database, schema migration, provider or cloud access is used.

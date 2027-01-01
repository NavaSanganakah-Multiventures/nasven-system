# Local backup host guard (#953 / #946)

**PARTIAL**: The legacy snapshot API uses local files, a detached child process,
and a process-local flag. It is not a durable backup service for request-based
Cloud Run. The existing authenticated v1 routes and controller failure envelopes
remain unchanged. The adapter rejects local status/list/trigger operations on
Cloud Run (including the platform-provided service marker) and Workers before
reading or writing the local vault or launching subprocesses. On the VPS a
missing/unsupported real engine rejects the trigger unless explicitly in a
development-like environment; a missing engine must never report a fake encrypted
archive as a successful production backup.

The staging readiness gate remains blocked until the managed backup mechanism,
retention, encryption, actual restore and API compatibility are verified. No
database, credentials, real backup, network, cloud deployment or VPS changes
are involved in this PR. Existing working VPS backup script execution is unchanged.
The synthetic test uses a disposable filesystem fixture with no backup script.
The security hardening CI suite invokes it before completion. Revert this PR
without changing database or storage to roll back code; do not use the legacy
local engine from Cloud Run even after a rollback.

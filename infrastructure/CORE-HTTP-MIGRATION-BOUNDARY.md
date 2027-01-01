# Core HTTP migration boundary (#953)

**PARTIAL**: private request-based Cloud Run runtime must not need database DDL
permissions. The existing V1 system migration controller used the full migrator
even for a status GET: it attempted CREATE TABLE IF NOT EXISTS and mapped DB
errors into an apparently successful list of pending migrations. It also offered
schema execution through a request replica after authentication.

The HTTP adapter selects strict read-only status on PLATFORM=cloud-run or the
Cloud Run service marker. It reads the bundled migration manifest and the
existing ledger with SELECT only, and reports the existing status failure
envelope on unavailable manifest or ledger. The POST retains its original
authorization and error envelope, but does not invoke the schema engine on
managed request compute. VPS behavior and migration CLI are unchanged. This
does not add, alter or execute any migration SQL.

Before staging, a separately gated migration job must install/verify the schema
and ledger using a separate migration identity; the request runtime must not
own objects or have CREATE/ALTER/DROP capabilities. Test real grants, snapshot/
restore, exact image/manifest and the runtime read-only status on isolated stage
resources; no production deployment is authorized. Revert the code changes for
rollback only on the existing VPS; do not enable DDL through managed HTTP on
rollback.

The lifecycle CI suite invokes an isolated controller/migrator fixture with no
real DB queries or schema apply. It tests SELECT-only status, error handling,
unavailable manifest, authorization, managed write rejection, and VPS behavior.

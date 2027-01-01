# Cloud Run port and durable HTTP checkpoint rehearsal

**CI-only, not a Cloud Run deployment or production Agent Server.** The
existing Cowork graph has separately been tested over the development
Agent Server API and against PostgreSQL checkpoints in separate processes.
This test joins a small part of those concerns: the actual deterministic
smoke graph runs behind HTTP, accepts the injected `PORT`, and can stop
while awaiting approval. No model, tool, user data, cloud API, DNS or
production credential is involved.

The test image inherits the existing dependency pins and container user.
The CI network is internal, has no published ports, and uses an isolated
PostgreSQL schema prepared by the existing recovery test. The service
accepts only the fixed fictional topic and fixed synthetic thread. It
requires a disposable random header secret for all graph operations and
blocks bodies and unknown routes. The unauthenticated health endpoint
only proves process liveness, not database readiness. The service refuses
non-test mode. It is not multi-tenant and uses a single-request HTTP server
only for the rehearsal, not a production-grade web server.

CI starts three independent containers at different injected ports:
start and repeat an approval-waiting checkpoint, remove the first
container, resume and repeat the approval on a second, remove it, read the
completed checkpoint on a third. The actual smoke graph uses synchronous
checkpoint durability; the resume stream must never contain a replayed
draft node. The offline boundary test checks auth and sanitized errors.

**Next gates:** production Cloud Run requires an approved choice between
licensed Agent Server (separate PostgreSQL and Redis, pricing and
deployment contract to verify) and a maintained custom HTTP runtime using
the OSS graph library. The latter must independently establish Core
API compatibility (assistant/thread/wait/SSE/delete/cancel), tenant and
thread authorization, IAM invoker and audience verification, database
writer fencing, bounded concurrency and request cancellation, secret
handling, monitoring, load/cost and rollback. Do not substitute the
rehearsal server for either option. Do not route any real conversation
or release any VPS based on this test.

References: [Cloud Run container contract](https://docs.cloud.google.com/run/docs/container-contract),
[LangGraph persistence](https://docs.langchain.com/oss/python/langgraph/persistence),
[LangSmith deployment options](https://docs.langchain.com/langsmith/deploy-overview).

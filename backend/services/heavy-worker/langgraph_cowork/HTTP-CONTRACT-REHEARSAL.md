# Cowork HTTP migration baseline

The legacy manual probe previously connected to a live VPS with a deployment
credential and accepted shell-interpolated inputs. This workflow is replaced by
a local, synthetic HTTP contract rehearsal on every relevant PR or manual run.
It builds the existing runtime and starts one disposable container without
network access or published ports. The test uses a generated fixture secret and
no external AI provider, host, or cloud credential.

The contract exercises the endpoints currently called by Core: assistant
search, thread creation, wait, SSE message streaming, thread state and deletion.
It verifies missing/incorrect shared-secret rejection and approval resume on
the existing smoke graph. This is a baseline for the future private Cloud Run
runtime, not a replacement production serving implementation or proof that
the production graph is stateless. The separate PostgreSQL graph recovery test
proves process restart with the graph library; this baseline verifies HTTP
wire behavior on the current server and synthetic data only.

Cancellation/disconnect, production-grade HTTP serving with durable persistence,
tenant binding, provider usage/authentication and staging network permissions
remain separate migration gates. A live diagnostic must be separately approved
and use reviewed identity and host/service authentication, bounded provider
inputs, and private output. Do not use the retired SSH probe.

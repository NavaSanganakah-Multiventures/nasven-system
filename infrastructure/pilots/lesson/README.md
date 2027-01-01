# Cowork lesson recovery rehearsal

Run `npm ci --legacy-peer-deps` then `bash infrastructure/pilots/lesson/test.sh` at the repository root with Docker available. This creates a loopback-only disposable PostgreSQL 17 container, runs synthetic Hindi data through two independent pools and removes the container. No production schema, route, secret or provider call is involved.

The trusted caller supplies tenant and teacher UUIDs from the authenticated context. The request UUID is stable across retries. A duplicate with different notes fails. A reviewer must approve the exact persisted draft before an export can claim a lease. The driver returns the saved stage on duplicate delivery. A production scheduler would need to revisit expired exports and pending reconciliation.

| Provider contract | Production prerequisite |
| --- | --- |
| quickML(notes, key) | Confirm regional endpoint, model, authorization, budget and data retention. Bound latency below the two-minute lease. |
| lookupDraft(key) | Only accept an existing result for the same operation. If lookup is unsupported, hold for manual reconciliation. Never blindly repeat inference after timeout. |
| appSail(draft) | Require a deterministic plain text transformation without external writes. |
| putIfAbsent(key, report) | Require a private conditional object write and verify the existing digest on conflict. |

QuickML and object storage are in-memory test doubles. The real plain-text formatter runs over loopback HTTP. Its proposed AppSail startup command is `node formatter.mjs` with the platform port `X_ZOHO_CATALYST_LISTEN_PORT`. For future staging only, register `LESSON_FORMATTER_TOKEN` under Rule 24 before binding a dedicated 32-byte lowercase hex secret to the formatter and its caller. The test generates a disposable token. Do not reuse Zoho OAuth, inference or production keys.

The internal `POST /v1/lesson` accepts a JSON object with only a nonempty draft string (maximum 16,000 UTF-16 units, 64 KiB request). Require bearer auth over TLS outside loopback. Return UTF-8 plain text, 401 for bad credentials, 415 for unsupported media type, 413 for oversize payloads and 400 for malformed drafts. Limit access at the gateway before any live deployment. No Core endpoint changes.

The test replaces database clients and simulates lost responses. Restarting the provider, real LangGraph checkpoints, Cloud Tasks retries and cloud permissions require staging evidence before rollout. The schema is scoped to a random test namespace. No production migration is included.

## India QuickML adapter (offline only)

`quickml-india.mjs` prepares a dedicated single-shot GLM-4.7-Flash inference
request using the India API origin. It is not wired into any deployed
service or the default lesson rehearsal. Run `node --test
infrastructure/pilots/lesson/quickml-india.test.mjs` for mocked transport tests.
No endpoint, credential, real request or charge is created by this code or CI.

For an approved future pilot, use the account's India console to create a
separate LLM configuration with conversation mode and tools disabled,
limited generation tokens and a fixed lesson instruction. Copy the actual
endpoint URL and header requirements from its API Details. The adapter accepts
only HTTPS on `api.catalyst.zoho.in` with the documented inference path shape,
without query parameters, fragments or embedded credentials;
the account-specific URL structure and returned JSON still need verification.
The account OAuth issuer is `https://accounts.zoho.in`. Use the dedicated
inference scope `QuickML.deployment.READ`; supply a short-lived OAuth access
token through an injected, authorized token provider. No shared Zoho Books,
Mail or production credentials, permanent tokens, or new secret bindings
are included. Register any required names through Rule 24 before wiring.

The request uses the documented single-shot prompt only, without tenant,
teacher or operation IDs. Endpoint configuration fixes model settings; confirm
actual GLM model identity, no configured tools, output quality, usage,
privacy/retention and credit-independent cost before live use. The response
parser intentionally accepts only the documented GLM REST text shape, not
the distinct SDK envelope. The adapter allows the documented model and single
text item plus optional usage with nonnegative integer token counts and null
prompt-token details, rejecting extra fields (including unexpected usage metadata).
If the actual account response differs, review the contract before enabling
it; this deliberately fails closed and does not establish billing accuracy.
It bounds response bytes and execution time;
never retries, follows redirects or surfaces upstream error bodies. If a
request fails, the workflow retains its inference state, keyed durably by
its tenant/teacher/request UUIDs in PostgreSQL. The workflow joins these
three UUIDs with `/` for its operation key. Both adapter methods accept it
as a bounded opaque handle, not a provider identifier, without sending it
to QuickML or caching it locally. Token acquisition failure, pre-dispatch
acquisition timeout, token validation and specific HTTP rejections have sanitized
configuration diagnostics; other post-dispatch outcomes are unconfirmed.
None implies zero billing or authorizes an automatic replay. No documented
operation-key result lookup is established; `lookupDraft` fails closed for
manual reconciliation, never duplicates inference. A live pilot requires
separately approved credentials, spend cap, durable reconciliation design
and account-side access tests.

Official documentation: [India data center](https://docs.catalyst.zoho.com/en/faq/general/data-center-and-residency/),
[LLM endpoint details](https://docs.catalyst.zoho.com/en/quickml/help/endpoints/llm-serving-endpoint/),
[GLM response format](https://docs.catalyst.zoho.com/en/quickml/help/available-models/glm-4.7-flash/).

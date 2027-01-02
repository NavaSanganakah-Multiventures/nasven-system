# QuickML (Zoho Catalyst LLM endpoint) runbook

**Status: PARTIAL. Code is ready and merged-ready; production is OFF.** No Catalyst project
resource, Self Client, LLM configuration or endpoint has been created by this change.
Nothing here is evidence of answer quality, cost or latency. Those need the eval in
`plan/catalyst-quickml-cost-and-eval.md` and the founder's written approval (section 4 of that plan).

## 1. How it behaves

- Provider name `catalyst`, implemented in `modules/ai/adapters/quickml.adapter.ts` with helpers in `modules/ai/quickml/`.
- **Off unless `AI_QUICKML_ENABLED=true`.** Even then it is unavailable unless all of these are valid:
  the three secrets, `QUICKML_ORG_ID`, `QUICKML_PROJECT_ID`, `QUICKML_ENDPOINT_URL`, a future `QUICKML_EXPIRES_AT`
  and `QUICKML_SYSTEM_PROMPT_SHA256` equal to the hash of the prompt in the code (see below).
  Anything missing means `NOT_CONFIGURED` and zero network calls.
- Only `generateText` is supported. It is used only when the caller is authenticated and explicitly asks
  for provider `catalyst` (header `X-AI-Provider` or body `provider`). Automatic routing never spends it.
- Hosts: only `api.catalyst.zoho.in` (predict) and `accounts.zoho.in` (token). HTTPS only, no redirects,
  no userinfo, port or query in the endpoint URL, and the project id in the URL must equal `QUICKML_PROJECT_ID`.
- Predict request: `POST <endpoint>` with headers `Authorization: Zoho-oauthtoken <token>` and `CATALYST-ORG: <org id>`,
  body **only** `{"prompt": "..."}` (the documented shape). Timeout 20 s, no retry, one request at a time.
- The access token (1 hour) is cached for 55 minutes with a single in-flight refresh.
- Every answer ends with the Rule 20 disclaimer: the code appends `QUICKML_DISCLAIMER` when the model did not end with it.
- The response body is read with a hard limit (256 KB); larger, unreadable or malformed answers count as spent at the reserved cost.
- Logs never contain prompts, responses, tokens or secrets.

### System prompt lives in the endpoint

The predict API has no system-prompt field. The instructions are part of the LLM configuration saved when
the endpoint is created, and they cannot be edited later (a change needs a new endpoint; the limit is 10 per project).
The canonical text is `QUICKML_JYOTISH_SYSTEM_PROMPT` in
`modules/ai/prompts/quickml-jyotish-system.ts`. Each request adds a fixed guard preamble and puts the user text
between `<<<USER_QUESTION_BEGIN>>>` and `<<<USER_QUESTION_END>>>` after stripping any `<<<` or `>>>` from it.

Print the exact text to paste and its hash:

```
npx tsx -e "import('./backend/services/core-api/src/modules/ai/prompts/quickml-jyotish-system').then(m=>{console.log(m.QUICKML_JYOTISH_SYSTEM_PROMPT);console.error(m.QUICKML_SYSTEM_PROMPT_SHA256)})"
```

Current SHA-256 (UTF-8): `ea32ee7ff72d4ec6a3dbefcfa04bebd17f078489ddae248b005fb711dda4e9e7`. Set `QUICKML_SYSTEM_PROMPT_SHA256` to this value once the endpoint is built from that exact text.
The client refuses to load (`NOT_CONFIGURED`) when the variable is missing or differs from the hash in the code, so a
prompt edit in code disables QuickML until a new endpoint is built and the variable is updated. The variable records an
operator's claim. The code cannot read the endpoint's Instructions, so a wrong paste under the right hash is an accepted
risk; the preamble and the appended disclaimer are the remaining protection.

### Personal data

Prompts containing an email, phone number, date, clock time, or birth or name phrases are refused before any call
(the orchestrator then falls through to the next provider). Real customer or birth data must not be sent until the
Zoho DPA and retention terms are recorded and the founder approves in writing.

## 2. Spend controls (durable ledger, migration 0114)

Every call reserves its worst case before the request and is settled with the reported `usage` afterwards.
A timeout, transport failure, 5xx or malformed answer keeps the reservation as spent. The ledger is PostgreSQL table
`quickml_usage_ledger` (no prompt or response text). Any ledger read or write error refuses the call.

| Limit | Default | Hard ceiling | Variable |
| :-- | --: | --: | :-- |
| Monthly spend (INR) | 2,500 | 12,500 | `QUICKML_MONTHLY_CAP_INR` |
| Tokens per day | 1,000,000 | 2,000,000 | `QUICKML_DAILY_TOKENS` |
| Calls per day | 500 | 1,000 | `QUICKML_DAILY_CALLS` |
| Calls per user per day | 20 | 50 | `QUICKML_USER_DAILY_CALLS` |
| Calls per org per day | 100 | 200 | `QUICKML_ORG_DAILY_CALLS` |

Values above a ceiling are clamped; invalid values fall back to the default. Days and months are UTC.
A cap breach never calls QuickML; the user gets the next provider's answer with `fallbackOccurred` and no cap details.
Rates used: Rs 17 per million input tokens, Rs 34 per million output tokens (plan section 5; 85 INR/USD is an assumption).
The reservation counts 3 tokens per character (`QUICKML_TOKENS_PER_CHAR`) for the prompt and the configured
instructions, plus 1024 output tokens; that is about 30,000 tokens (about Rs 0.5) per call at the 8,000 character prompt limit.
Settled calls use the real `usage`; only unknown outcomes stay at the reserved estimate. The true Devanagari ratio is
unmeasured: measure it in the staging eval and adjust the constant before any production enable.
The maximum output is not sent per request; it is bounded by max tokens 1024 in the endpoint configuration (step 3 in section 4).

**Single slot.** One unsettled reservation younger than 45 s refuses every other QuickML request across all instances
(durable concurrency 1). A STAFF user can hold it for up to about 30 s per call, within their daily call cap. Other users then
get the next provider's answer. Accepted for the pilot.

**Retention.** `quickml_usage_ledger` keeps `user_id` and `org_id` with no prompt or response text and has no purge job.
Decide retention when the Zoho DPA is recorded; until then rows stay. A purge is a plain `DELETE` by `usage_day`.

**Config API.** `catalystDailyQuotaLimit` and `catalystCurrentUsage` in the AI gateway config are deprecated, read-only and
not enforced; `PUT /config` ignores them. Spend caps are the variables above.

Monthly spend since the start of the month:

```sql
SELECT count(*), sum(cost_micro_inr) / 1e6 AS inr, sum(total_tokens) AS tokens
FROM quickml_usage_ledger
WHERE usage_day >= date_trunc('month', (now() AT TIME ZONE 'UTC')::date)::date;
```

## 3. Kill switch

Any one of these stops all QuickML calls on the next request:

1. Set `AI_QUICKML_ENABLED` to `false` (or remove it) in the `core-api-vars` secret and redeploy.
2. Disable the secret version of any of `QUICKML_CLIENT_ID`, `QUICKML_CLIENT_SECRET`, `QUICKML_REFRESH_TOKEN`, then redeploy.
3. Let `QUICKML_EXPIRES_AT` pass. Plan limit: a pilot window of at most 14 days.
4. Revoke the refresh token in the Zoho API console (stops token refresh; a cached token lives up to 55 minutes).

## 4. Founder steps (console only; nothing below has been done)

1. **Approvals first:** eval pass marks, spend cap, Self Client creation, endpoint creation, and the flag (plan sections 4 and 5).
2. **Self Client.** Zoho API Console (India, `api-console.zoho.in`) > Self Client. Scope: `QuickML.deployment.READ`
   only (enough for inference; do not add `QuickML.fullaccess.*`). Generate a code, exchange it at
   `https://accounts.zoho.in/oauth/v2/token` for a refresh token. Keep the client id, client secret and refresh token out of chat,
   issues, screenshots and GitHub.
3. **LLM configuration and endpoint.** Catalyst console (India DC) > project > QuickML > Generative AI > LLM Serving.
   Create the configuration with: model chosen after the eval, **max tokens 1024**, the canonical prompt text from section 1
   pasted into **Instructions**. Create the endpoint and copy its predict URL from the endpoint details.
   It must look like `https://api.catalyst.zoho.in/quickml/v1/project/<project id>/.../endpoints/predict`. Record the hash from section 1.
4. **Catalyst ids.** Project id (numeric) and org id (numeric, the `CATALYST-ORG` value) from the console.
5. **Secret Manager** (project `nasven`; never GitHub, Rule 24 and `github: null` in the registry). Per environment
   `<env>` = `staging` or `production`, create these secrets and add one enabled version each:
   - `nasven-system-<env>-quickml-client-id` (runtime name `QUICKML_CLIENT_ID`)
   - `nasven-system-<env>-quickml-client-secret` (`QUICKML_CLIENT_SECRET`)
   - `nasven-system-<env>-quickml-refresh-token` (`QUICKML_REFRESH_TOKEN`)
6. **Variables.** Add to the JSON secret `nasven-system-<env>-core-api-vars` (names are registered as optional):
   `QUICKML_ORG_ID`, `QUICKML_PROJECT_ID`, `QUICKML_ENDPOINT_URL`, `QUICKML_SYSTEM_PROMPT_SHA256`, `QUICKML_EXPIRES_AT` (for example `2027-02-15`, at most 14 days out),
   optionally `QUICKML_API_DOMAIN` (only `api.catalyst.zoho.in` is accepted) and the cap variables in section 2.
   Leave `AI_QUICKML_ENABLED` unset or `false` until step 8.
7. **Deploy staging** and confirm the capability report still shows `catalyst` as `NOT_CONFIGURED` while the flag is off.
8. **Enable on staging only** after written approval: `AI_QUICKML_ENABLED=true`, redeploy, make a few synthetic calls
   with `X-AI-Provider: catalyst`, check the ledger query in section 2, then run the 100-item synthetic eval.
9. **Production** needs its own written approval. Re-check the kill switch before enabling.

## 5. Not done and not claimed

- No endpoint, Self Client, secret version or variable exists in any cloud account.
- No real QuickML request has been made by this code. The response shape follows the public docs and the repo's
  `infrastructure/pilots/lesson/quickml-india.mjs`; the first staging call is the first real check.
- The SQL store (`quickml.ledger.pg.ts`) is exercised only by `backend/tests/test-quickml-ledger-pg.ts` in CI (PostgreSQL 17 container).
- Generic `/api/v1/ai/generate` prompts sent with `provider=catalyst` would reach a Jyotish-configured endpoint. Use a
  separate endpoint if non-Jyotish traffic is ever wanted.

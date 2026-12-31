# Module Guide: NASVEN Account (`account`)

**Scope:** Central account user interface; existing account and identity services are owned by the platform core. **IMPLEMENTED (source contract):** account pages and local build wiring exist. **PARTIAL:** this guide is not a security certification or proof that every identity flow, session or production deployment works.

## Web application boundary

- [Account home](app/page.tsx) presents account and connected portal views; separate [login](app/login/page.tsx), [registration](app/register/page.tsx), [forgot-password](app/forgot-password/page.tsx), [reset-password](app/reset-password/page.tsx) and [devices](app/devices/page.tsx) pages are present.
- [API client](lib/api.ts) is the web integration boundary. The Core API owns identity lifecycle and session authorization; a frontend page or status message is not proof of backend authorization. The backend contracts are documented in [Authentication](../../../backend/docs/auth.md) and [OAuth](../../../backend/docs/oauth.md).
- Keep identity UI and shared [Rule 25](../../../rules/25-ui-design-system.md) components consistent. Do not move platform identity logic into unrelated products or treat UI checks as authority.

## Local verification

From the app directory, using Node 22 for CI parity:

```bash
npm ci --legacy-peer-deps
npx tsc --noEmit
npm run build
npm run dev
```

[package.json](package.json) defines development on local port 3108; `npm start` is a local build smoke test. Use disposable synthetic users in an isolated test environment for identity flow verification. Do not test against live user records or collect credentials in source/documentation.

**Known verification blocker (audited main):** the manifest declares `npm run lint`, but the app-local ESLint dependencies/configuration are absent. Affected frontend CI run 51642152107 reproduced “eslint: not found”; typecheck succeeded and the subsequent build step was skipped. Lint remains a required check, not an optional or passing result. Resolve the separate toolchain/lint work and rerun affected CI before release; do not bypass the failed check.

## Runtime and release

[Hostname mapping](../../../scripts/frontend/hostname-for.sh) configures `account.nasven.com`. [Next configuration](next.config.ts) and [OpenNext deployment workflow](../../../.github/workflows/deploy-frontend.yml) provide the Cloudflare Worker packaging; frontend remains separate from the backend VPS. [Affected frontend checks](../../../.github/workflows/frontend-checks.yml) provide type/lint/build evidence for selected changes. Review required CI and Director-authorized PR merge separately before release; no live or security verification is implied by these code references.

Remaining evidence: route-level UI behavior, supported account lifecycle contracts, isolated regression tests and independently verified release state.

## Registration protection (PARTIAL until live staging verification)

Deploy the Core API v2 registration routes and configure the Managed Turnstile
widget before releasing this client. Register the Account hostname. Verify the
configuration endpoint and a real signup on staging. No secret belongs in the
frontend. The form intentionally fails closed without a challenge token. This
does not disable v1 for older clients. Login is unchanged on the server.

Login and signup request manual entry except for passwords. Browser autofill
signals and replacement events are best-effort UX checks. They may include
autocorrect and cannot prove a human typed the input. Keep password managers
enabled. Test with keyboard, assistive input, retry and expired challenges.

### Production release
Keep the repository variable `ACCOUNT_TURNSTILE_RELEASE` unset until Core v2 is live
and a real challenge succeeds once and fails on replay on an authorized hostname.
Then set it to `verified` and dispatch Deploy Frontends to Cloudflare for `account`
on main. The workflow also checks the production site key. Clearing the variable
holds future Account releases only. It does not roll back an existing deployment.

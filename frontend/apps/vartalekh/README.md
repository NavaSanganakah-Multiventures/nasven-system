# @nasven/vartalekh

VartaLekh (`vartalekh.in`) — आधुनिक प्रकाशन मंच का Next.js frontend.
Monorepo में यह app `frontend/apps/vartalekh/` पर है; यह Cloudflare Workers
(OpenNext) पर deploy होता है, deploy workflow इसकी `wrangler.jsonc`
generate करता है (committed wrangler config नहीं है).

## Dev

```bash
npm install --legacy-peer-deps
npm run dev   # http://localhost:3112
```

## Auth (central OIDC)

- Login/register/password-recovery इस app में नहीं हैं — सब कुछ
  `account.nasven.com` पर होता है। Sign-in Authorization Code + PKCE से
  `/api/v1/oauth/authorize` → `/auth/callback` → `/api/v1/oauth/token`
  चलता है (client_id: `nasven_vartalekh_web`, env
  `NEXT_PUBLIC_OIDC_CLIENT_ID` से override होगा)।
- Access token memory में रहता है (persist नहीं होता); refresh HttpOnly
  cookie से होता है; refresh और session-expired handling `lib/api-client.ts`
  में है।
- Roles: Admin = central `isSuperAdmin`; Artist = vartalekh profile
  (`/api/v1/vartalekh/profile`); बाकी logged-in user = author।

## API

सभी data calls central core-api पर जाती हैं:
`https://api.nasven.com/api/v1/vartalekh/...` (browser में same-origin
`/api/v1/...` rewrite, `NASVEN_API_ORIGIN` env से)। Images central
storage (`POST /api/v1/storage/upload`) से आती हैं। Canonical article URL:
`/@{author_handle}/{category_slug}/{slug}`।

Note: integrations publish endpoint backend में है
(`POST /api/v1/vartalekh/integrations/publish`, header
`x-integration-key`) — frontend में इसका कोई UI नहीं है, यह केवल
server-to-server publish के लिए है।

## Build

```bash
npm run build    # next build (NASVEN_API_ORIGIN build-time पर चाहिए)
npm run lint
npm run typecheck
```

# OAuth 2.0 Authorization Code

**Base URL:** `https://api.nasven.com/api/v1/oauth`  
**Client registry (superadmin):** `https://api.nasven.com/api/v1/admin/auth/oauth/clients`  
**Login console used for the round-trip:** `https://account.nasven.com/login`

NASVEN is its own identity provider. A client application never sees a password and never talks to the login screen directly: the browser logs in once on `account.nasven.com` (which sets the `.nasven.com` SSO cookie), and the client receives a short-lived authorization code that it exchanges server-side for a NASVEN access token.

This is OAuth 2.0, not full OIDC: there is no `id_token`, discovery document or `userinfo` endpoint yet. The issued access token is the same session-backed JWT every NASVEN API already accepts.

---

## 1. Register a client (superadmin only)

Only a superadmin can create a client. The secret is shown **once**; only its SHA-256 digest is stored.

```http
POST /api/v1/admin/auth/oauth/clients
Authorization: Bearer <superadmin access token>
Content-Type: application/json

{
  "name": "Astrology Web",
  "redirectUris": ["https://astrology.nasven.com/auth/callback"],
  "isPublic": false
}
```

`isPublic: true` creates a browser/mobile client with no secret. Public clients **must** send PKCE.

```json
{
  "success": true,
  "data": {
    "clientId": "nvs_9f1c…",
    "clientSecret": "nvs_sk_…",
    "name": "Astrology Web",
    "redirectUris": ["https://astrology.nasven.com/auth/callback"],
    "isPublic": false
  }
}
```

Rules:

- Redirect URIs are matched **exactly**, never by prefix. `https://astrology.nasven.com/auth/callback` cannot be widened to another host, and fragments are rejected.
- `https` is required. Plain `http` is accepted only for `localhost` / `127.0.0.1` / `::1` during development.
- Up to 10 redirect URIs per client. A client may be deactivated with `DELETE /api/v1/admin/auth/oauth/clients/:clientId`; deactivation is immediate for both authorize and token.
- `GET /api/v1/admin/auth/oauth/clients` lists clients without secrets.

---

## 2. Authorization request

Send the browser to:

```http
GET /api/v1/oauth/authorize?response_type=code
    &client_id=nvs_…
    &redirect_uri=https%3A%2F%2Fastrology.nasven.com%2Fauth%2Fcallback
    &state=<opaque anti-CSRF value>
    &scope=profile%20email
```

Optional PKCE (required for public clients):

```http
    &code_challenge=<BASE64URL(SHA256(verifier))>
    &code_challenge_method=S256
```

Behaviour:

1. `client_id` and `redirect_uri` are checked **before** anything else. An unknown/inactive client or an unregistered redirect URI is answered with JSON `400`; it never redirects, so this endpoint cannot be used as an open redirect.
2. `response_type` must be `code`. Supported scopes are `profile` and `email` (default `profile email`).
3. With no valid session, the browser is redirected to:
   `https://account.nasven.com/login?client_id=…&redirect_uri=…&return_to=<the full authorize URL>`
   After login (including 2FA) the console returns to that exact URL, so `state`, `scope` and PKCE survive the round-trip.
4. With a valid session the code is created and the browser is sent to `<redirect_uri>?code=…&state=…`.

A code is:

- random (32 CSPRNG bytes), stored only as a SHA-256 digest,
- bound to one `client_id`, one exact `redirect_uri`, one user and one scope,
- valid for **5 minutes**,
- single-use, claimed atomically (`consumed_at`).

Errors that occur after the client and redirect URI are trusted (for example `invalid_scope` or `unsupported_response_type`) are returned to the redirect URI as `?error=…&error_description=…&state=…`.

---

## 3. Token exchange

```http
POST /api/v1/oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code
&code=<code from the redirect>
&client_id=nvs_…
&redirect_uri=https%3A%2F%2Fastrology.nasven.com%2Fauth%2Fcallback
&client_secret=<confidential clients>
&code_verifier=<public clients / PKCE>
```

JSON with the same fields (camelCase or snake_case) is also accepted.

```json
{
  "access_token": "eyJhbGciOi…",
  "token_type": "Bearer",
  "expires_in": 7200,
  "refresh_token": "…",
  "scope": "profile email"
}
```

The access token is a normal NASVEN JWT with `userId`, `orgId`, `role`, `permissions` and a `sessionId`, so it can be used against every existing API. The session also makes the token revocable through `/api/v1/auth/sessions`.

Token checks, in order:

1. `grant_type=authorization_code`;
2. client exists and is active;
3. confidential client: `client_secret` hash matches (timing-safe); public client: no secret allowed;
4. code exists, belongs to this client, has this exact `redirect_uri`, is unused and unexpired;
5. PKCE verifier matches the stored S256 challenge when one was requested;
6. code is consumed atomically, so two concurrent exchanges cannot both succeed;
7. the user still exists and is email-verified.

Every error uses the OAuth shape:

```json
{ "error": "invalid_grant", "error_description": "The authorization code has already been used." }
```

| Error | Meaning |
|---|---|
| `invalid_request` | Missing/invalid parameter shape |
| `invalid_client` | Unknown/inactive client, bad secret, or secret sent by a public client (HTTP 401) |
| `invalid_grant` | Code unknown, expired, reused, bound to another client/redirect, or bad PKCE |
| `unsupported_grant_type` | Not `authorization_code` |
| `invalid_scope` | Scope outside `profile email` |
| `unsupported_response_type` | Not `code` |
| `invalid_redirect_uri` | Missing or not registered for the client |
| `pkce_required` | Public client did not send `code_challenge` |
| `access_denied` | The authorising account failed verification |
| `server_error` | Unexpected failure (HTTP 500) |

The token response carries `Cache-Control: no-store` and `Pragma: no-cache`.

---

## 4. Example: public client with PKCE

```js
const verifier = crypto.randomBytes(32).toString('base64url');
const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');

// 1. Browser
location.href =
  'https://api.nasven.com/api/v1/oauth/authorize' +
  '?response_type=code' +
  `&client_id=${clientId}` +
  `&redirect_uri=${encodeURIComponent(redirectUri)}` +
  `&code_challenge=${challenge}&code_challenge_method=S256` +
  `&state=${state}`;

// 2. Callback: exchange the code (keep the verifier in sessionStorage)
const res = await fetch('https://api.nasven.com/api/v1/oauth/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    client_id: clientId,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  }),
});

// 3. Use the token
await fetch('https://api.nasven.com/api/v1/auth/me', {
  headers: { Authorization: `Bearer ${(await res.json()).access_token}` },
});
```

---

## 5. Storage & schema

| Table | Purpose |
|---|---|
| `oauth_clients` | `client_id`, SHA-256 secret digest, name, exact `redirect_uris`, `is_public`, `is_active` |
| `oauth_authorization_codes` | SHA-256 code digest, client/user, redirect URI, scope, PKCE challenge, 5-minute expiry, `consumed_at` |

Migration `0062_oauth_authorization_code.sql` is additive. No new secret or environment variable is required; `ACCOUNT_LOGIN_URL` optionally overrides the login console address (defaults to `https://account.nasven.com/login` in production and `http://localhost:3108/login` elsewhere).

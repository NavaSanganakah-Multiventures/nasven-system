# VartaLekh — Module Contract

**Module:** `backend/services/core-api/src/modules/vartalekh` · **Mount:** `/api/v1/vartalekh`
**Tables:** migrations `0073` (core), `0074` (Rejected status), `0075` (search/perf indexes)
**Frontends:** `frontend/apps/vartalekh` (public + author dashboard), admin console tab
(`frontend/apps/admin` → *VartaLekh प्रबंधन*, same endpoints).

## Guards

| Guard | Meaning |
| :-- | :-- |
| Public | No auth. |
| StrictOpt | `strict-optional.middleware`: valid session → identity, expired → anonymous; never rejects. |
| Auth | `authMiddleware` (central JWT; OIDC admin-console tokens qualify). |
| SuperAdmin | Auth + `superAdminGuard`: token `isSuperAdmin` claim **and** `users.is_superadmin` in DB. |
| Integration | `x-integration-key` header equals `VARTALEKH_INTEGRATION_KEY` (constant-time). |

## Endpoints (39)

- **Public:** `GET /posts` (filters: `category`, `search`, `page`, `limit≤100`; raw array),
  `GET /posts/:idOrSlug` (StrictOpt; unpublished visible only to owner/superadmin),
  `GET /categories`, `GET /authors/:idOrUsername`, `GET /navigation`, `GET /settings`
  (whitelisted fields only), `GET /sitemap` (XML; author URLs are `/author/:id`,
  includes `/blog`), `GET /robots`.
- **Author:** `POST /posts`, `PUT /posts/:id`, `DELETE /posts/:id` (owner or superadmin),
  `GET /dashboard/posts` (`status`, `q`, `page`, `limit` — default page 100; superadmin
  sees all posts), `GET|PUT /profile`, `POST /artist/apply` (409 if one is already pending),
  `GET /dashboard/artist/summary`, `GET /dashboard/artist/posts`.
- **AI:** `POST /ai/generate`, `POST /ai/optimize` (`seo`|`faqs`), `POST /ai/image-generate`
  — honest `501 AI_NOT_AVAILABLE` unless a real provider is AVAILABLE; deterministic
  placeholder text is never returned as an article. Providers: `modules/ai` orchestrator
  (`catalyst → gemini → cloudflare → local → deterministic`); Cloudflare model chain in
  `adapters/cloudflare.adapter.ts` (see `ai-providers.md`).
- **Integration:** `POST /integrations/publish` — `x-integration-key` gated, publishes as the
  named central `author_id`. Explicit invalid `status` → 400; absent status → `Published`
  (documented contract). Success is audit-logged and broadcast like dashboard creates.
- **SuperAdmin:** `GET /dashboard/stats`, `GET /dashboard/users` (`page`/`limit`, legacy
  `offset` still accepted), `PUT /dashboard/users/:id/role`,
  `PATCH /dashboard/users/:id` (name/email/username), `POST /posts/:id/ai-fix-slug`
  (deterministic slug repair; no AI call), `GET /dashboard/logs` (latest 100),
  `POST|PUT|DELETE /dashboard/categories`, `PUT /dashboard/posts/:id/status`,
  `GET|PUT /dashboard/settings`, `POST|PUT|DELETE /navigation` (POST also accepts bulk
  `{items:[...]}` replace, atomic single statement), `GET /dashboard/artist-applications`,
  `POST /dashboard/artist-applications/:id/approve|reject` (pending-only; re-decide → 409).
- **Realtime:** `GET /dashboard/stream` (SuperAdmin SSE; events: post created/updated/
  deleted, artist applied/decided).

## Editorial rules

- Statuses: `Draft`, `Pending Review`, `Published`, `Rejected`. Regular authors' new posts
  are held at `Pending Review`; superadmin creates publish immediately.
- `published_at` is stamped only on the transition **into** `Published`.
- Validation (400, not 500): title ≤300 chars, content ≤200k, excerpt ≤1000, SEO score
  0–100 finite, meta/faqs serialized ≤50k, category name ≤160 / slug ≤120,
  navigation/cover/logo URLs must be `https://…`, `http://…`, or root-relative.
  Slug/category uniqueness races map PG `23505` to slug-retry (posts) or 409 (categories).
- **Known deferred decisions** (see audit backlog): published-post edits by authors stay
  live without re-review (needs a versioning/`needs_review` design — owner decision);
  server-side HTML sanitization on write is not yet applied (render-side DOMPurify +
  Report-Only CSP are the current backstop; URL allowlists above are enforced).

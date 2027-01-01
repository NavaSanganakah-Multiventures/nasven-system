# VartaLekh — Module Contract

**Module:** `backend/services/core-api/src/modules/vartalekh` · **Mount:** `/api/v1/vartalekh`
**Tables:** migrations `0073` (core), `0074` (Rejected status), `0075` (search/perf indexes),
`0077` (pending versions), `0078` (engagement), `0079` (comments), `0080` (newsletter),
`0081` (preview tokens), `0082` (scheduled), `0083` (tags), `0084` (clarification loop)
**Frontends:** `frontend/apps/vartalekh` (public + author dashboard), admin console tab
(`frontend/apps/admin` → *VartaLekh प्रबंधन*, same endpoints).  
**Status (`Rule 06 §4.5`, 2026-12-26):** `IMPLEMENTED` — mounted at `/api/v1/vartalekh` with tests in `backend/tests/test-vartalekh-{api,engagement,ai-generation,utils}.ts`.

## Guards

| Guard | Meaning |
| :-- | :-- |
| Public | No auth. |
| StrictOpt | `strict-optional.middleware`: valid session → identity, expired → anonymous; never rejects. |
| Auth | `authMiddleware` (central JWT; OIDC admin-console tokens qualify). |
| SuperAdmin | Auth + `superAdminGuard`: token `isSuperAdmin` claim **and** `users.is_superadmin` in DB. |
| Integration | `x-integration-key` header equals `VARTALEKH_INTEGRATION_KEY` (constant-time). |

## Endpoints (58)

- **Public:** `GET /posts` (filters: `category`, `tag`, `search`, `page`, `limit≤100`; raw
  array; rows carry `view_count`, `like_count`, `tags[]`),
  `GET /posts/:idOrSlug` (StrictOpt; unpublished visible only to owner/superadmin or with a
  valid `?preview_token=`; rows also carry `viewer_liked`, `bookmarked_by_me`),
  `GET /posts/:id/comments` (approved only, oldest first), `POST /posts/:id/view`
  (fire-and-forget beacon; daily dedupe per viewer key),
  `GET /categories`, `GET /tags` (with published counts), `GET /authors/:idOrUsername`
  (StrictOpt; gains `follower_count`/`following_by_me`), `GET /navigation`, `GET /settings`
  (whitelisted fields only), `GET /sitemap` (XML; author URLs are `/author/:id`,
  includes `/blog`), `GET /robots`, `GET /feed` (RSS 2.0, latest 20; `?category=` optional),
  `POST /newsletter/signup` (public; honeypot + per-IP throttle), `POST /newsletter/unsubscribe`.
- **Author:** `POST /posts`, `PUT /posts/:id`, `DELETE /posts/:id` (owner or superadmin),
  `GET /dashboard/posts` (`status`, `q`, `page`, `limit` — default page 100; superadmin
  sees all posts; rows carry `needs_review`/`pending_updated_at`/`scheduled_at`/`tags[]`),
  `GET|PUT /profile`, `POST /artist/apply` (409 if one is already pending or already approved),
  `GET /dashboard/artist/summary`, `GET /dashboard/artist/posts`,
  `POST /posts/:id/reactions` (auth toggle `{kind:"like"}` → `{liked, like_count}`),
  `POST|DELETE /posts/:id/bookmark` (auth), `GET /bookmarks` (auth, paginated),
  `POST|DELETE /authors/:id/follow` (auth; `:id` = UUID or username),
  `POST|DELETE /posts/:id/comments` + `DELETE /comments/:id` (auth; create/delete per
  comments rules below), `POST /posts/:id/preview-token` (owner/superadmin; raw token
  returned once, hash stored), `DELETE /posts/:id/preview-tokens/:tokenId` (revoke).
- **AI:** `POST /ai/generate`, `POST /ai/optimize` (`seo`|`faqs`), `POST /ai/image-generate`
  — article generation/optimization require an AVAILABLE inference-capable adapter
  (Cloudflare, Gemini or local) and an eligible returned provider. The current Catalyst
  and deterministic adapters return local templates, not article inference, so neither
  may supply a generation or repair result. An unavailable inference result returns
  `501 AI_NOT_AVAILABLE`; malformed eligible output retains the existing one repair
  attempt. Capability metadata is not a live quality/uptime guarantee. The shared
  `modules/ai` default chain remains `cloudflare → gemini → local → catalyst → deterministic`;
  see `ai-providers.md`. Image generation and editorial moderation/publication are
  separate contracts; this text-generation guard changes neither.
- **Integration:** `POST /integrations/publish` — `x-integration-key` gated, publishes as the
  named central `author_id`. Explicit invalid `status` → 400; absent status → `Published`
  (documented contract). Success is audit-logged and broadcast like dashboard creates.
- **SuperAdmin:** `GET /dashboard/stats`, `GET /dashboard/users` (`page`/`limit`, legacy
  `offset` still accepted), `PUT /dashboard/users/:id/role`,
  `PATCH /dashboard/users/:id` (name/email/username), `POST /posts/:id/ai-fix-slug`
  (deterministic slug repair; no AI call), `GET /dashboard/logs` (latest 100),
  `POST|PUT|DELETE /dashboard/categories`, `PUT /dashboard/posts/:id/status`,
  `PUT /dashboard/posts/:id/review` (`{decision:"approve"|"reject"}` for captured
  published-post edits), `GET|PUT /dashboard/settings`, `POST|PUT|DELETE /navigation`
  (POST also accepts bulk `{items:[...]}` replace, atomic single statement),
  `GET /dashboard/artist-applications`,
  `POST /dashboard/artist-applications/:id/approve|reject` (pending-only; re-decide → 409),
  `GET /dashboard/comments` (`?status=pending|approved|rejected|all`),
  `PUT /dashboard/comments/:id/moderate` (`{status:"approved"|"rejected"}`).
- **Realtime:** `GET /dashboard/stream` (SuperAdmin SSE; events: post created/updated/
  deleted, artist applied/decided).

## Editorial rules

- Statuses: `Draft`, `Pending Review`, `Published`, `Rejected`, `Scheduled`,
  `Needs Clarification`. Regular authors' new posts are held at `Pending Review`;
  superadmin creates publish immediately. Only superadmins can set `Scheduled`
  (authors requesting it are held at `Pending Review`); due scheduled posts promote
  lazily on reads with `published_at = scheduled_at`. `Needs Clarification` is set by
  AI auto-review (or a superadmin) with the reason stored on the post; authors cannot
  set it themselves.
- **Published-edit re-review:** a regular author editing a live Published post never
  overwrites it — the edit (incl. tags) is captured in `vartalekh_post_pending_versions`
  and the public version stays live until a superadmin approves (swap-in) or rejects
  (discard) via the review endpoint. Leaving `Published` discards any pending version.
- **AI auto-review** (`ai-review.service.ts`): submissions, pending edits and reader
  comments are rubric-checked by the AI after the write succeeds (fire-and-forget).
  Clean verdict from a real provider → self-approve (publish / swap-in / comment
  visible). A real provider that flags the content → `Needs Clarification` with the AI
  reason stored on the post (author-visible in the dashboard + write-page banner);
  after the author fixes and resubmits (Needs Clarification → Pending Review), the AI
  re-reviews automatically — pass publishes, flag returns it to Needs Clarification
  with the new reason. A provider outage or an unparseable answer is **not** the
  author's fault: the post stays in `Pending Review` (human queue, reason recorded)
  instead of being bounced back. Every outcome is audit-logged (`vartalekh.ai_review`).
  Any author submission that resolves to `Pending Review` enters the queue — the write
  page sends that literal status, so the gate is on the *resolved* status, not on a
  requested `Published` (a superadmin choosing Pending Review keeps it for themselves).
  Reviews are coalesced on a 60s/post throttle (an in-window resubmission runs one
  trailing review, never a silent drop), a lazily-triggered recovery pass re-queues
  stale `Pending Review` posts after a restart without auto-publishing a post carrying
  a future `scheduled_at`, and approvals only apply to the exact title+content version
  reviewed (content guard — `updated_at` equality cannot work because PostgreSQL keeps
  microseconds while a JS Date keeps milliseconds). Pending-edit approvals likewise
  only swap the exact reviewed version.
- `published_at` is stamped only on the transition **into** `Published` (re-Publish via
  admin status does not reset it).
- **Sanitization on write:** article HTML is sanitized server-side at create/update
  (`sanitize.ts`, allowlist tags/attrs, http(s)/mailto links, `rel` forced); excerpt,
  bio and comment bodies are stored as plain text (all tags stripped). Legacy rows are
  protected by the frontend's render-side DOMPurify (second layer).
- **Comments:** create requires a live published+public post; others' comments start
  `pending` (post-author and superadmin comments auto-approve); public reads expose
  `approved` only; delete allowed for comment author, post author, or superadmin.
- **Newsletter (v1):** single opt-in (`confirmed` immediately), honeypot + 5/min/IP
  throttle, unsubscribe by email (token hash accepted when supplied). Confirmation-mail
  double opt-in is a later step.
- **Preview tokens:** raw token returned once at mint; only its SHA-256 is stored;
  grants read-only detail access to that one post until expiry (default 72h, max 720h)
  or revocation.
- **Tags:** `tags: string[]` (≤10 names ≤60 chars, slug-deduped) replaces a post's set
  wholesale when present on create/update (pending-captured on published edits).
- Validation (400, not 500): title ≤300 chars, content ≤200k, excerpt ≤1000, SEO score
  0–100 finite, meta/faqs serialized ≤50k, category name ≤160 / slug ≤120,
  navigation/cover/logo URLs must be `https://…`, `http://…`, or root-relative,
  comment body ≤2000 chars, `scheduled_at` must parse when supplied and be future when
  the effective status is `Scheduled`.
  Slug/category uniqueness races map PG `23505` to slug-retry (posts) or 409 (categories).

### Shared username (IMPLEMENTED, migration 0111)

The central account username is shared across organizations and products.
A profile may initially have no public username. When setting one, use the
account's claimed name if present. Conflicts return 409. Renaming an existing
public username also changes the central username in the same transaction.
An admin dashboard edit commits name, email and username together. A username
or email conflict returns the existing 409 response and leaves all fields and
profile creation unchanged, even when the conflicting username is private.
See the shared account username section in the auth contract.

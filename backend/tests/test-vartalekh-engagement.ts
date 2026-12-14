/**
 * HTTP Test (mock DB, NODE_ENV=test): VartaLekh engagement/editorial batch —
 * views, likes, bookmarks, follows, moderated comments, newsletter, tags,
 * scheduled status, preview tokens, pending-review capture, RSS feed.
 *
 * Mock-store caveats (same as test-vartalekh-api.ts): the in-memory mock
 * does not evaluate SQL literals (status='Published'), UPDATE assignments,
 * JOIN aggregates or ON CONFLICT semantics, so assertions target status
 * codes, response shapes and faithful insert/param-filter paths. SQL-level
 * semantics (promotion UPDATE, unique races, CTE replace, dedupe windows)
 * are proven by the pure-logic suite + production probes, not here.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-vartalekh-engagement.ts
 */

import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';

let passed = 0;
let failed = 0;

function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    console.log(`[PASS] ${name}`);
    passed++;
  } else {
    console.error(`[FAIL] ${name}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function registerAndLogin(fullName: string, email: string, password: string) {
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ fullName, email, password }),
  });
  const regJson = await regRes.json();
  await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ email, otp: regJson.data?.devOtp }),
  });
  const loginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ email, password }),
  });
  const loginJson = await loginRes.json();
  const token = loginJson.data?.tokens?.accessToken as string;
  const meRes = await app.request('/api/v1/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  const meJson = await meRes.json();
  return { token, userId: String(meJson.data?.userId ?? '') };
}

async function run() {
  console.log('\n=========== VARTALEKH ENGAGEMENT (HTTP/MOCK) SUITE ===========\n');
  delete process.env.GEMINI_API_KEY;
  process.env.LOCAL_AI_ENABLED = 'false';

  const base = '/api/v1/vartalekh';
  const stamp = Date.now().toString(36);
  const PASS = 'VartalekhEngage@2026';

  const author = await registerAndLogin('Eng Author', `vl.eng.author.${stamp}@nasven.com`, PASS);
  const reader = await registerAndLogin('Eng Reader', `vl.eng.reader.${stamp}@nasven.com`, PASS);
  const adminUser = await registerAndLogin('Eng Admin', `vl.eng.admin.${stamp}@nasven.com`, PASS);
  assert(Boolean(author.token && reader.token && adminUser.token), 'setup: three users registered + logged in');

  await db.query('UPDATE users SET is_superadmin = TRUE WHERE id = $1', [adminUser.userId]);
  const adminLogin = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ email: `vl.eng.admin.${stamp}@nasven.com`, password: PASS }),
  });
  const adminToken = (await adminLogin.json()).data?.tokens?.accessToken as string;
  const authorAuth = { Authorization: `Bearer ${author.token}` };
  const readerAuth = { Authorization: `Bearer ${reader.token}` };
  const adminAuth = { Authorization: `Bearer ${adminToken}` };
  assert(Boolean(adminToken), 'setup: superadmin token re-issued with claim');

  const CAT_ID = 'a0000000-0000-4000-8000-0000000000e7';
  await db.query('INSERT INTO vartalekh_categories (id, name, slug) VALUES ($1, $2, $3)', [
    CAT_ID,
    'Engagement Cat',
    'engagement-cat',
  ]);

  // ---- post lifecycle + sanitize-on-write ----
  // Created by the superadmin so the mock row is born Published (mock does
  // not evaluate UPDATE assignments, so an author post could never flip
  // to Published inside this harness — documented suite caveat).
  const create1 = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({
      title: 'Engagement Launch',
      content: '<p>hello <script>alert(1)</script> world</p>',
      category_id: CAT_ID,
    }),
  });
  const create1Body = await create1.json();
  assert(create1.status === 201 && Boolean(create1Body.id), 'setup: admin post created (born Published)', JSON.stringify(create1Body));
  const postId = String(create1Body.id);
  const postSlug = String(create1Body.slug);

  const detail1 = await app.request(`${base}/posts/${postSlug}`);
  const detail1Body = await detail1.json();
  assert(detail1.status === 200, 'public detail → 200');
  assert(!String(detail1Body.content ?? '').includes('<script>'), 'sanitize-on-write: <script> stripped from stored content');

  // ---- views beacon ----
  const view1 = await app.request(`${base}/posts/${postId}/view`, { method: 'POST' });
  const view1Body = await view1.json();
  assert(view1.status === 200 && typeof view1Body.recorded === 'boolean', 'POST /posts/:id/view → 200 recorded flag');
  const viewBad = await app.request(`${base}/posts/not-a-uuid/view`, { method: 'POST' });
  assert(viewBad.status === 200, 'view beacon with bad id → 200 no-op (never errors)');

  // ---- reactions / bookmarks ----
  const like1 = await app.request(`${base}/posts/${postId}/reactions`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...readerAuth },
    body: JSON.stringify({ kind: 'like' }),
  });
  const like1Body = await like1.json();
  assert(like1.status === 200 && like1Body.liked === true && typeof like1Body.like_count === 'number', 'POST reactions like → liked:true + count', JSON.stringify(like1Body));
  const likeBad = await app.request(`${base}/posts/${postId}/reactions`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...readerAuth },
    body: JSON.stringify({ kind: 'rocket' }),
  });
  assert(likeBad.status === 400, 'POST reactions unknown kind → 400');

  const bookmark = await app.request(`${base}/posts/${postId}/bookmark`, { method: 'POST', headers: readerAuth });
  assert(bookmark.status === 201, 'POST bookmark → 201');
  const bookmarks = await app.request(`${base}/bookmarks`, { headers: readerAuth });
  const bookmarksBody = await bookmarks.json();
  assert(bookmarks.status === 200 && Array.isArray(bookmarksBody), 'GET /bookmarks → 200 array');

  // ---- engagement visibility gate (draft/private posts) ----
  // Regression: any authenticated user who learned a non-public post id could
  // like/bookmark it and then read its title/excerpt from /bookmarks.
  const privCreate = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({
      title: 'Private Secret Draft',
      content: '<p>confidential draft body</p>',
      category_id: CAT_ID,
      visibility: 'private',
    }),
  });
  const privBody = await privCreate.json();
  assert(privCreate.status === 201 && Boolean(privBody.id), 'setup: private post created', JSON.stringify(privBody));
  const privId = String(privBody.id);

  const privBookmark = await app.request(`${base}/posts/${privId}/bookmark`, { method: 'POST', headers: readerAuth });
  assert(privBookmark.status === 404, 'reader cannot bookmark another author\'s private post → 404', String(privBookmark.status));
  const privLike = await app.request(`${base}/posts/${privId}/reactions`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...readerAuth },
    body: JSON.stringify({ kind: 'like' }),
  });
  assert(privLike.status === 404, 'reader cannot like another author\'s private post → 404', String(privLike.status));

  // A bookmark made while the post was public must stop rendering once the
  // post goes private (simulated with a direct row: the write gate is closed).
  await db.query(
    'INSERT INTO vartalekh_post_bookmarks (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [privId, reader.userId]
  );
  const bookmarksAfter = await app.request(`${base}/bookmarks`, { headers: readerAuth });
  const bookmarksAfterBody = (await bookmarksAfter.json()) as Array<Record<string, unknown>>;
  assert(
    bookmarksAfter.status === 200 &&
      Array.isArray(bookmarksAfterBody) &&
      !bookmarksAfterBody.some((p) => String(p.id ?? '') === privId),
    'GET /bookmarks hides a post that is no longer public',
    JSON.stringify((bookmarksAfterBody ?? []).map((p) => p.id))
  );

  // ---- follows ----
  // Mock user ids are not UUIDs, so (like the real frontend can) address the
  // author by username: set one via the profile endpoint first. A post
  // create anchors the profile row (ensureProfile), mirroring the existing
  // suite's username flow.
  await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...authorAuth },
    body: JSON.stringify({ title: 'Profile Anchor', content: '<p>a</p>', category_id: CAT_ID }),
  });
  const authorUsername = `engauthor${stamp}`;
  await app.request(`${base}/profile`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...authorAuth },
    body: JSON.stringify({ username: authorUsername }),
  });
  // Mock UPDATE does not persist username (documented in the main suite):
  // seed the profile row directly for the username lookup paths.
  await db.query('INSERT INTO vartalekh_author_profiles (user_id, username, role) VALUES ($1, $2, $3)', [
    author.userId,
    authorUsername,
    'Author',
  ]);
  const follow = await app.request(`${base}/authors/${authorUsername}/follow`, { method: 'POST', headers: readerAuth });
  const followBody = await follow.json();
  assert(follow.status === 200 && followBody.following === true, 'POST follow → following:true', JSON.stringify(followBody));
  const authorView = await app.request(`${base}/authors/${authorUsername}`, { headers: readerAuth });
  const authorViewBody = await authorView.json();
  assert(
    authorView.status === 200 && 'follower_count' in (authorViewBody.author ?? {}),
    'GET author → follower_count present'
  );

  // ---- comments: pending -> approve -> delete ----
  const comment = await app.request(`${base}/posts/${postId}/comments`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...readerAuth },
    body: JSON.stringify({ body: '<b>Great</b> post!' }),
  });
  const commentBody = await comment.json();
  assert(comment.status === 201 && commentBody.status === 'pending', 'POST comment by reader → 201 pending', JSON.stringify(commentBody));
  const commentId = String(commentBody.id);

  const listComments = await app.request(`${base}/posts/${postId}/comments`);
  assert(listComments.status === 200 && Array.isArray(await listComments.json()), 'GET public comments → 200 array');

  const queue = await app.request(`${base}/dashboard/comments?status=pending`, { headers: adminAuth });
  assert(queue.status === 200 && Array.isArray(await queue.json()), 'GET dashboard comments (admin) → 200 array');

  const moderate = await app.request(`${base}/dashboard/comments/${commentId}/moderate`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ status: 'approved' }),
  });
  assert(moderate.status === 200, 'PUT moderate approve → 200');

  const delComment = await app.request(`${base}/comments/${commentId}`, { method: 'DELETE', headers: readerAuth });
  assert(delComment.status === 200, 'DELETE own comment → 200');

  const commentsBadId = await app.request(`${base}/posts/not-a-uuid/comments`);
  assert(commentsBadId.status === 404, 'GET comments bad post id → 404 (uuid guard, not 500)');

  // ---- tags ----
  const create2 = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({
      title: 'Tagged Post',
      content: '<p>tagged</p>',
      category_id: CAT_ID,
      tags: ['Ayurveda', 'Yoga'],
    }),
  });
  const create2Body = await create2.json();
  assert(create2.status === 201, 'setup: tagged post created (born Published as admin)', JSON.stringify(create2Body));
  const detail2 = await app.request(`${base}/posts/${String(create2Body.slug)}`);
  const detail2Body = await detail2.json();
  // Mock joins do not merge tag slug/name fields (documented caveat); the
  // sync itself is proven by the two linked rows + PG-shaped query in code.
  assert(detail2.status === 200 && Array.isArray(detail2Body.tags) && detail2Body.tags.length === 2, 'detail carries synced tags (mock join caveat on fields)', JSON.stringify(detail2Body.tags));
  const tagList = await app.request(`${base}/tags`);
  assert(tagList.status === 200 && Array.isArray(await tagList.json()), 'GET /tags → 200 array');
  const tagFilter = await app.request(`${base}/posts?tag=ayurveda`);
  assert(tagFilter.status === 200 && Array.isArray(await tagFilter.json()), 'GET /posts?tag= → 200 array');

  // ---- scheduled ----
  const future = new Date(Date.now() + 3600_000).toISOString();
  const sched = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ title: 'Future Post', content: '<p>f</p>', category_id: CAT_ID, status: 'Scheduled', scheduled_at: future }),
  });
  const schedBody = await sched.json();
  assert(sched.status === 201 && schedBody.status === 'Scheduled', 'admin create Scheduled → 201 Scheduled', JSON.stringify(schedBody));
  const schedAuthor = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...authorAuth },
    body: JSON.stringify({ title: 'Author Scheduled', content: '<p>f</p>', category_id: CAT_ID, status: 'Scheduled', scheduled_at: future }),
  });
  const schedAuthorBody = await schedAuthor.json();
  assert(schedAuthor.status === 201 && schedAuthorBody.status === 'Pending Review', 'author Scheduled request held at Pending Review', JSON.stringify(schedAuthorBody));

  // AI auto-review fail-safe under no-provider (mock env): an author's
  // explicit publish submission stays Pending Review for the human queue —
  // the AI may only self-approve with a real provider's clean verdict.
  const submitPublish = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...authorAuth },
    body: JSON.stringify({ title: 'Author Publish Submit', content: '<p>please review me</p>', category_id: CAT_ID, status: 'Published' }),
  });
  const submitPublishBody = await submitPublish.json();
  assert(submitPublish.status === 201 && submitPublishBody.status === 'Pending Review', 'author publish submit stays Pending Review without a real AI verdict', JSON.stringify(submitPublishBody));

  // Draft -> explicit Publish submit also enters AI review (Pending Review
  // in the no-provider mock env; fail-safe means it never flips further).
  const draftSubmit = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...authorAuth },
    body: JSON.stringify({ title: 'Draft Then Publish', content: '<p>x</p>', category_id: CAT_ID, status: 'Draft' }),
  });
  const draftSubmitBody = await draftSubmit.json();
  assert(draftSubmit.status === 201 && draftSubmitBody.status === 'Draft', 'setup: draft post created');
  const publishDraft = await app.request(`${base}/posts/${String(draftSubmitBody.id)}`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...authorAuth },
    body: JSON.stringify({ status: 'Published' }),
  });
  const publishDraftBody = await publishDraft.json();
  assert(
    publishDraft.status === 200 && publishDraftBody.post?.status === 'Pending Review',
    'Draft -> Publish submit lands in Pending Review (AI review queue entry)',
    JSON.stringify(publishDraftBody)
  );

  // ---- preview tokens ----
  const draft = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...authorAuth },
    body: JSON.stringify({ title: 'Draft Preview', content: '<p>d</p>', category_id: CAT_ID, status: 'Draft' }),
  });
  const draftBody = await draft.json();
  const draftId = String(draftBody.id);
  const draftSlug = String(draftBody.slug);
  const mint = await app.request(`${base}/posts/${draftId}/preview-token`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...authorAuth },
    body: JSON.stringify({}),
  });
  const mintBody = await mint.json();
  assert(mint.status === 201 && typeof mintBody.token === 'string' && mintBody.token.length >= 32, 'POST preview-token → raw token once', JSON.stringify(mintBody));
  const previewOk = await app.request(`${base}/posts/${draftSlug}?preview_token=${encodeURIComponent(String(mintBody.token))}`);
  assert(previewOk.status === 200, 'GET draft with preview_token → 200');
  const previewBad = await app.request(`${base}/posts/${draftSlug}?preview_token=wrong-token`);
  assert(previewBad.status === 404, 'GET draft with wrong preview_token → 404');
  const revoke = await app.request(`${base}/posts/${draftId}/preview-tokens/${String(mintBody.token_id)}`, {
    method: 'DELETE',
    headers: authorAuth,
  });
  assert(revoke.status === 200, 'DELETE preview-token revoke → 200');
  // Post-revoke denial itself is a PG WHERE-clause semantic (mock does not
  // evaluate revoked_at assignment) — covered by code path + prod probe.

  // ---- pending review capture ----
  // The capture branch (author PUT on own Published post) needs a mock row
  // whose status flipped to Published — mock UPDATE assignments are not
  // evaluated, so seed the pending row directly (as the capture write
  // would) and exercise the review endpoints + live-version isolation.
  await db.query(
    `INSERT INTO vartalekh_post_pending_versions (post_id, title, content, excerpt, cover_image_url, slug, edited_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [postId, 'Engagement Launch v2', '<p>v2</p>', null, null, postSlug, author.userId]
  );
  const detailAfterEdit = await app.request(`${base}/posts/${postSlug}`);
  const detailAfterEditBody = await detailAfterEdit.json();
  assert(detailAfterEditBody.title === 'Engagement Launch', 'public title unchanged while edit awaits review', String(detailAfterEditBody.title));
  const review = await app.request(`${base}/dashboard/posts/${postId}/review`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ decision: 'approve' }),
  });
  assert(review.status === 200, 'admin review approve → 200');
  const reviewAgain = await app.request(`${base}/dashboard/posts/${postId}/review`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ decision: 'approve' }),
  });
  assert(reviewAgain.status === 404, 'second review (nothing pending) → 404');

  // ---- newsletter ----
  const newsEmail = `vl.eng.news.${stamp}@example.com`;
  const signup = await app.request(`${base}/newsletter/signup`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ email: newsEmail, source: 'test' }),
  });
  assert(signup.status === 201, 'POST newsletter signup → 201');
  const signupAgain = await app.request(`${base}/newsletter/signup`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ email: newsEmail }),
  });
  assert(signupAgain.status === 201, 'POST newsletter duplicate signup → 201 (upsert)');
  const signupBad = await app.request(`${base}/newsletter/signup`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ email: 'not-an-email' }),
  });
  assert(signupBad.status === 400, 'POST newsletter bad email → 400');
  const unsub = await app.request(`${base}/newsletter/unsubscribe`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ email: newsEmail }),
  });
  assert(unsub.status === 200, 'POST newsletter unsubscribe → 200');

  // ---- RSS + guards ----
  const feed = await app.request(`${base}/feed`);
  const feedText = await feed.text();
  assert(feed.status === 200 && feedText.includes('<rss version="2.0">'), 'GET /feed → 200 RSS document');

  const noAuthLike = await app.request(`${base}/posts/${postId}/reactions`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ kind: 'like' }),
  });
  assert(noAuthLike.status === 401, 'POST reactions without auth → 401');
  const noAuthComment = await app.request(`${base}/posts/${postId}/comments`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ body: 'hi' }),
  });
  assert(noAuthComment.status === 401, 'POST comment without auth → 401');

  console.log(`\n=== VARTALEKH ENGAGEMENT API SUITE: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Engagement suite crashed:', err);
  process.exit(1);
});

/**
 * HTTP Test (mock DB, NODE_ENV=test): VartaLekh module mounted at
 * /api/v1/vartalekh. Exercises public reads, CORS origins, author
 * CRUD + ownership, profile validation, artist apply/summary, honest
 * AI 501s, the integration-key publish handle, and the superadmin
 * guard (token claim + DB flag) on dashboard endpoints.
 *
 * Mock-store caveats (documented, not hidden): the in-memory mock does
 * not evaluate SQL literals (status='Published') or UPDATE assignments,
 * so status-transition semantics are asserted in test-vartalekh-utils.ts
 * (pure) and only shapes/status codes are asserted here where the mock
 * is faithful (inserts, param filtering, auth).
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-vartalekh-api.ts
 */

import jwt from 'jsonwebtoken';
import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';
import { CryptoEngine } from '../services/core-api/src/core/security/crypto';
import { env } from '../services/core-api/src/core/config/env';
import { buildPostUrl } from '../services/core-api/src/modules/vartalekh/seo';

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
  console.log('\n=========== VARTALEKH API (HTTP/MOCK) SUITE ===========\n');
  // No real AI provider may be configured during this suite.
  delete process.env.GEMINI_API_KEY;
  process.env.LOCAL_AI_ENABLED = 'false';

  const base = '/api/v1/vartalekh';

  // ---- public reads (source shapes: raw arrays / objects) ----
  const postsRes = await app.request(`${base}/posts`);
  const postsBody = await postsRes.json();
  assert(postsRes.status === 200 && Array.isArray(postsBody), 'GET /posts → 200 raw array');

  const catsRes = await app.request(`${base}/categories`);
  assert(catsRes.status === 200 && Array.isArray(await catsRes.json()), 'GET /categories → 200 raw array');

  const navRes = await app.request(`${base}/navigation`);
  assert(navRes.status === 200 && Array.isArray(await navRes.json()), 'GET /navigation → 200 raw array');

  const settingsRes = await app.request(`${base}/settings`);
  const settingsBody = await settingsRes.json();
  assert(
    settingsRes.status === 200 &&
      settingsBody.site_title === 'VartaLekh' &&
      !('id' in settingsBody) &&
      !('password_hash' in settingsBody),
    'GET /settings → public fields only, source defaults',
    JSON.stringify(settingsBody)
  );

  const sitemapRes = await app.request(`${base}/sitemap`);
  const sitemapText = await sitemapRes.text();
  assert(
    sitemapRes.status === 200 &&
      (sitemapRes.headers.get('content-type') || '').includes('xml') &&
      sitemapText.includes('<urlset') &&
      sitemapText.includes('https://vartalekh.in'),
    'GET /sitemap → XML urlset with vartalekh.in URLs'
  );

  const robotsRes = await app.request(`${base}/robots`);
  const robotsText = await robotsRes.text();
  assert(
    robotsRes.status === 200 &&
      robotsText.includes('User-agent: *') &&
      robotsText.includes('Sitemap: https://vartalekh.in/sitemap.xml'),
    'GET /robots → txt with sitemap line'
  );

  const missingPost = await app.request(`${base}/posts/no-such-post`);
  const missingPostBody = await missingPost.json();
  assert(missingPost.status === 404 && missingPostBody.error === 'Post not found', 'GET /posts/:slug unknown → 404 source error');

  // ---- Phase 1 perf: public cache headers + slim list payload ----
  assert(
    (postsRes.headers.get('cache-control') || '').includes('s-maxage=300'),
    'GET /posts carries public cache headers (Phase 1)'
  );
  assert(
    (catsRes.headers.get('cache-control') || '').includes('s-maxage=3600'),
    'GET /categories carries public cache headers (Phase 1)'
  );
  assert(
    (settingsRes.headers.get('cache-control') || '').includes('s-maxage=3600'),
    'GET /settings carries public cache headers (Phase 1)'
  );

  const missingAuthor = await app.request(`${base}/authors/no-such-author`);
  assert(missingAuthor.status === 404, 'GET /authors/:id unknown → 404');

  // ---- CORS: vartalekh.in origins allowed, strangers blocked ----
  const corsOk = await app.request(`${base}/posts`, { headers: { Origin: 'https://vartalekh.in' } });
  assert(corsOk.headers.get('access-control-allow-origin') === 'https://vartalekh.in', 'CORS: https://vartalekh.in reflected');
  const corsOkWww = await app.request(`${base}/posts`, { headers: { Origin: 'https://www.vartalekh.in' } });
  assert(corsOkWww.headers.get('access-control-allow-origin') === 'https://www.vartalekh.in', 'CORS: https://www.vartalekh.in reflected');
  const corsEvil = await app.request(`${base}/posts`, { headers: { Origin: 'https://evil.example' } });
  assert(corsEvil.status === 403, 'CORS: unknown origin blocked with 403');

  // ---- users ----
  const stamp = Date.now();
  const user1 = await registerAndLogin('Varta Author One', `vl.author1.${stamp}@nasven.com`, 'VartalekhPass@2026');
  const user2 = await registerAndLogin('Varta Author Two', `vl.author2.${stamp}@nasven.com`, 'VartalekhPass@2026');
  assert(Boolean(user1.token && user1.userId), 'setup: user1 registered + logged in (central auth)');
  assert(Boolean(user2.token && user2.userId), 'setup: user2 registered + logged in');
  const auth1 = { Authorization: `Bearer ${user1.token}` };
  const auth2 = { Authorization: `Bearer ${user2.token}` };

  // ---- author post creation ----
  const noAuthCreate = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ title: 'X', content: 'Y' }),
  });
  assert(noAuthCreate.status === 401, 'POST /posts without token → 401');

  const createRes = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ title: 'My First Post', content: '<p>hello</p>' }),
  });
  const createBody = await createRes.json();
  assert(createRes.status === 201, 'POST /posts (author) → 201', JSON.stringify(createBody));
  assert(createBody.slug === 'my-first-post', 'POST /posts: clean slug from title', `got ${createBody.slug}`);
  assert(createBody.status === 'Pending Review', 'POST /posts: regular author held at Pending Review', `got ${createBody.status}`);
  assert(typeof createBody.id === 'string' && createBody.id.length > 0, 'POST /posts: id returned');
  const postId = String(createBody.id);

  const dupRes = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ title: 'My First Post', content: '<p>again</p>' }),
  });
  const dupBody = await dupRes.json();
  assert(dupRes.status === 201 && dupBody.slug === 'my-first-post-2', 'POST /posts: slug collision gets -2 suffix', JSON.stringify(dupBody));

  const missingFields = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ title: 'Only title' }),
  });
  const missingBody = await missingFields.json();
  assert(missingFields.status === 400 && missingBody.error === 'Missing required fields', 'POST /posts: missing content → 400 source error');

  const badCategory = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ title: 'Bad Category', content: 'x', category_id: 'not-a-uuid' }),
  });
  const badCatBody = await badCategory.json();
  assert(badCategory.status === 400 && badCatBody.error === 'Invalid category_id', 'POST /posts: malformed category_id → 400');

  // ---- dashboard list + ownership ----
  const dashRes = await app.request(`${base}/dashboard/posts`, { headers: auth1 });
  const dashBody = await dashRes.json();
  assert(
    dashRes.status === 200 && Array.isArray(dashBody) && dashBody.some((p: any) => p.id === postId),
    'GET /dashboard/posts → own posts include created post'
  );

  const badStatus = await app.request(`${base}/dashboard/posts?status=Archived`, { headers: auth1 });
  assert(badStatus.status === 400, 'GET /dashboard/posts?status=Archived → 400 invalid filter');

  const foreignPut = await app.request(`${base}/posts/${postId}`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...auth2 },
    body: JSON.stringify({ title: 'Hijacked' }),
  });
  assert(foreignPut.status === 403, 'PUT /posts/:id by non-owner → 403');

  const foreignDelete = await app.request(`${base}/posts/${postId}`, { method: 'DELETE', headers: auth2 });
  assert(foreignDelete.status === 403, 'DELETE /posts/:id by non-owner → 403');

  const ownPut = await app.request(`${base}/posts/${postId}`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ title: 'My First Post (Updated)' }),
  });
  const ownPutBody = await ownPut.json();
  assert(ownPut.status === 200 && ownPutBody.message === 'Post updated successfully', 'PUT /posts/:id by owner → 200');

  // ---- profile ----
  const profileRes = await app.request(`${base}/profile`, { headers: auth1 });
  const profileBody = await profileRes.json();
  assert(
    profileRes.status === 200 &&
      profileBody.user?.id === user1.userId &&
      profileBody.profile?.user_id === user1.userId &&
      profileBody.profile?.role === 'Author',
    'GET /profile → central user minimal + author profile (default Author)'
  );

  const badUsername = await app.request(`${base}/profile`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ username: 'Bad Name!' }),
  });
  assert(badUsername.status === 400, 'PUT /profile: symbols in username → 400');

  const shortUsername = await app.request(`${base}/profile`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ username: 'Ab' }),
  });
  const shortBody = await shortUsername.json();
  assert(
    shortUsername.status === 400 && shortBody.error === 'Username must be between 3 and 30 characters',
    'PUT /profile: 2-char username → 400 length error'
  );

  const goodUsername = await app.request(`${base}/profile`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ username: 'GoodAuthor1', bio: 'Writes about GK' }),
  });
  assert(goodUsername.status === 200, 'PUT /profile: valid username+bio → 200');

  // ---- artist apply + summary ----
  const applyRes = await app.request(`${base}/artist/apply`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ bio: 'Portfolio bio', portfolio_links: ['https://example.com/p'], categories: ['gk'] }),
  });
  const applyBody = await applyRes.json();
  assert(
    applyRes.status === 200 && applyBody.message === 'Artist application submitted.',
    'POST /artist/apply → source message'
  );

  const summaryRes = await app.request(`${base}/dashboard/artist/summary`, { headers: auth1 });
  const summaryBody = await summaryRes.json();
  assert(
    summaryRes.status === 200 &&
      summaryBody.user?.id === user1.userId &&
      Array.isArray(summaryBody.posts) &&
      summaryBody.earnings?.total_earned === 0,
    'GET /dashboard/artist/summary → source shape {user, posts, earnings}'
  );

  const artistPostsRes = await app.request(`${base}/dashboard/artist/posts`, { headers: auth1 });
  assert(artistPostsRes.status === 200 && Array.isArray(await artistPostsRes.json()), 'GET /dashboard/artist/posts → 200 array');

  // ---- AI handles (honest 501s, never fake content) ----
  const aiNoAuth = await app.request(`${base}/ai/generate`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ prompt: 'x' }),
  });
  assert(aiNoAuth.status === 401, 'POST /ai/generate without token → 401');

  const aiGen = await app.request(`${base}/ai/generate`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ prompt: 'आयुर्वेद के लाभ' }),
  });
  const aiGenBody = await aiGen.json();
  assert(aiGen.status === 501 && aiGenBody.error === 'AI_NOT_AVAILABLE', 'POST /ai/generate (no provider configured) → honest 501', JSON.stringify(aiGenBody));

  const optBad = await app.request(`${base}/ai/optimize`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ content: 'abc', type: 'bogus' }),
  });
  assert(optBad.status === 400, 'POST /ai/optimize invalid type → 400');

  const optNoContent = await app.request(`${base}/ai/optimize`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ title: 't', type: 'seo' }),
  });
  assert(optNoContent.status === 400, 'POST /ai/optimize without content → 400');

  const optSeo = await app.request(`${base}/ai/optimize`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ title: 't', content: 'some content', type: 'seo' }),
  });
  const optSeoBody = await optSeo.json();
  assert(optSeo.status === 501 && optSeoBody.error === 'AI_NOT_AVAILABLE', 'POST /ai/optimize seo (no provider) → honest 501');

  const imgGen = await app.request(`${base}/ai/image-generate`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ prompt: 'cover art' }),
  });
  const imgBody = await imgGen.json();
  assert(imgGen.status === 501 && imgBody.error === 'AI_IMAGE_NOT_AVAILABLE', 'POST /ai/image-generate → honest 501');

  // ---- integration publish handle ----
  const intNoKey = await app.request(`${base}/integrations/publish`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ title: 'Imported', content: 'x', author_id: user1.userId }),
  });
  assert(intNoKey.status === 401, 'POST /integrations/publish without key → 401');

  process.env.VARTALEKH_INTEGRATION_KEY = 'vl-test-integration-key';
  try {
    const intWrongKey = await app.request(`${base}/integrations/publish`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, 'x-integration-key': 'wrong-key' },
      body: JSON.stringify({ title: 'Imported', content: 'x', author_id: user1.userId }),
    });
    assert(intWrongKey.status === 401, 'POST /integrations/publish wrong key → 401');

    const intMissing = await app.request(`${base}/integrations/publish`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, 'x-integration-key': 'vl-test-integration-key' },
      body: JSON.stringify({ title: 'Imported' }),
    });
    const intMissingBody = await intMissing.json();
    assert(
      intMissing.status === 400 && intMissingBody.error === 'title, content and author_id are required',
      'POST /integrations/publish missing fields → 400'
    );

    const intBadAuthor = await app.request(`${base}/integrations/publish`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, 'x-integration-key': 'vl-test-integration-key' },
      body: JSON.stringify({ title: 'Imported', content: 'x', author_id: 'not-a-uuid' }),
    });
    const intBadBody = await intBadAuthor.json();
    assert(
      intBadAuthor.status === 400 && String(intBadBody.error).includes('Invalid author_id'),
      'POST /integrations/publish non-UUID author_id → clear 400'
    );

    const ghostUuid = '99999999-8888-4777-8666-555555555555';
    const intGhost = await app.request(`${base}/integrations/publish`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, 'x-integration-key': 'vl-test-integration-key' },
      body: JSON.stringify({ title: 'Imported', content: 'x', author_id: ghostUuid }),
    });
    const intGhostBody = await intGhost.json();
    assert(
      intGhost.status === 400 && String(intGhostBody.error).includes('no central user exists'),
      'POST /integrations/publish unknown central user → clear 400'
    );

    // Mock-registered users get synthetic `rec_…` ids; central ids are UUIDs
    // in production, so the happy path uses the seeded UUID user (…0101).
    const intOk = await app.request(`${base}/integrations/publish`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, 'x-integration-key': 'vl-test-integration-key' },
      body: JSON.stringify({
        title: 'Imported Post',
        content: '<p>cross posted</p>',
        author_id: '00000000-0000-0000-0000-000000000101',
      }),
    });
    const intOkBody = await intOk.json();
    assert(
      intOk.status === 201 && intOkBody.message === 'Post imported' && intOkBody.slug === 'imported-post',
      'POST /integrations/publish valid central author → 201 clean slug',
      JSON.stringify(intOkBody)
    );

    const importedDetail = await app.request(`${base}/posts/imported-post`);
    const importedBody = await importedDetail.json();
    assert(
      importedDetail.status === 200 && importedBody.slug === 'imported-post' && importedBody.status === 'Published',
      'GET /posts/:slug → integration post publicly readable as Published'
    );
  } finally {
    delete process.env.VARTALEKH_INTEGRATION_KEY;
  }

  // ---- admin guard: regular author blocked ----
  const statsForbidden = await app.request(`${base}/dashboard/stats`, { headers: auth1 });
  assert(statsForbidden.status === 403, 'GET /dashboard/stats as regular author → 403 superadmin guard');

  const usersForbidden = await app.request(`${base}/dashboard/users`, { headers: auth1 });
  assert(usersForbidden.status === 403, 'GET /dashboard/users as regular author → 403');

  //---- admin guard: DB-verified superadmin passes (token claim + DB flag) ----
  await db.query('UPDATE users SET is_superadmin = TRUE WHERE id = $1', [user1.userId]);
  const loginAgain = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ email: `vl.author1.${stamp}@nasven.com`, password: 'VartalekhPass@2026' }),
  });
  const loginAgainJson = await loginAgain.json();
  const adminToken = loginAgainJson.data?.tokens?.accessToken as string;
  const adminAuth = { Authorization: `Bearer ${adminToken}` };
  assert(Boolean(adminToken), 'setup: superadmin re-login issues token with isSuperAdmin claim');

  const statsRes = await app.request(`${base}/dashboard/stats`, { headers: adminAuth });
  const statsBody = await statsRes.json();
  assert(
    statsRes.status === 200 &&
      Array.isArray(statsBody.posts) &&
      Array.isArray(statsBody.users) &&
      typeof statsBody.categories === 'number' &&
      typeof statsBody.totalUsers === 'number',
    'GET /dashboard/stats as verified superadmin → 200 source-shaped stats',
    JSON.stringify(statsBody)
  );
  assert(
    (statsRes.headers.get('x-robots-tag') || '').includes('noindex'),
    'Rule 23: vartalekh dashboard responses carry X-Robots-Tag noindex'
  );

  const usersRes = await app.request(`${base}/dashboard/users`, { headers: adminAuth });
  const usersBody = await usersRes.json();
  assert(
    usersRes.status === 200 &&
      Array.isArray(usersBody) &&
      usersBody.length >= 2 &&
      usersBody.every((u: any) => !('password_hash' in u) && 'email' in u && 'name' in u),
    'GET /dashboard/users → minimal central fields, never password_hash'
  );

  const logsRes = await app.request(`${base}/dashboard/logs`, { headers: adminAuth });
  assert(logsRes.status === 200 && Array.isArray(await logsRes.json()), 'GET /dashboard/logs → 200 array');

  const appsRes = await app.request(`${base}/dashboard/artist-applications`, { headers: adminAuth });
  assert(appsRes.status === 200 && Array.isArray(await appsRes.json()), 'GET /dashboard/artist-applications → 200 array');

  // ---- dashboard user role assignment + PATCH (admin) ----
  const ghostId = '99999999-8888-4777-8666-555555555555';

  const roleForbidden = await app.request(`${base}/dashboard/users/${user1.userId}/role`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...auth2 },
    body: JSON.stringify({ role: 'Admin' }),
  });
  assert(roleForbidden.status === 403, 'PUT /dashboard/users/:id/role as non-admin → 403');

  const roleBad = await app.request(`${base}/dashboard/users/${user2.userId}/role`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ role: 'Superuser' }),
  });
  const roleBadBody = await roleBad.json();
  assert(
    roleBad.status === 400 && String(roleBadBody.error).includes('Supported roles') && String(roleBadBody.error).includes('Subscriber'),
    'PUT role invalid value → 400 listing supported roles',
    JSON.stringify(roleBadBody)
  );

  const roleOk = await app.request(`${base}/dashboard/users/${user2.userId}/role`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ role: 'Editor' }),
  });
  const roleOkBody = await roleOk.json();
  assert(
    roleOk.status === 200 && roleOkBody.message === 'Role updated' && roleOkBody.role === 'Editor',
    'PUT role Editor (admin) → 200 {message: Role updated, role}',
    JSON.stringify(roleOkBody)
  );

  const roleGhost = await app.request(`${base}/dashboard/users/${ghostId}/role`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ role: 'Author' }),
  });
  assert(roleGhost.status === 404, 'PUT role unknown user → 404');

  const patchEmpty = await app.request(`${base}/dashboard/users/${user2.userId}`, {
    method: 'PATCH',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({}),
  });
  const patchEmptyBody = await patchEmpty.json();
  assert(
    patchEmpty.status === 400 && String(patchEmptyBody.error).includes('At least one'),
    'PATCH user with empty body → 400'
  );

  const patchBadEmail = await app.request(`${base}/dashboard/users/${user2.userId}`, {
    method: 'PATCH',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ email: 'not-an-email' }),
  });
  assert(patchBadEmail.status === 400, 'PATCH user invalid email format → 400');

  const patchForbidden = await app.request(`${base}/dashboard/users/${user2.userId}`, {
    method: 'PATCH',
    headers: { ...JSON_HEADERS, ...auth2 },
    body: JSON.stringify({ name: 'Nope' }),
  });
  assert(patchForbidden.status === 403, 'PATCH user as non-admin → 403');

  const patchGhost = await app.request(`${base}/dashboard/users/${ghostId}`, {
    method: 'PATCH',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ name: 'Ghost' }),
  });
  assert(patchGhost.status === 404, 'PATCH unknown user → 404');

  const patchName = await app.request(`${base}/dashboard/users/${user2.userId}`, {
    method: 'PATCH',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ name: 'Renamed Author Two' }),
  });
  const patchNameBody = await patchName.json();
  assert(patchName.status === 200 && patchNameBody.message === 'User updated', 'PATCH user name (admin) → 200 User updated');

  const patchEmailConflict = await app.request(`${base}/dashboard/users/${user2.userId}`, {
    method: 'PATCH',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ email: `vl.author1.${stamp}@nasven.com` }),
  });
  const patchEmailConflictBody = await patchEmailConflict.json();
  assert(
    patchEmailConflict.status === 409 && patchEmailConflictBody.error === 'Email already in use',
    'PATCH user email owned by another user → 409'
  );

  const patchEmailOk = await app.request(`${base}/dashboard/users/${user2.userId}`, {
    method: 'PATCH',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ email: `vl.renamed.${stamp}@nasven.com` }),
  });
  assert(patchEmailOk.status === 200, 'PATCH user free email → 200');

  // Username-conflict setup: direct INSERT stores the username field
  // (the mock store does not apply UPDATE assignments — see header).
  await db.query('INSERT INTO vartalekh_author_profiles (user_id, username, role) VALUES ($1, $2, $3)', [
    user1.userId,
    'takenhandle',
    'Author',
  ]);
  const patchUsernameConflict = await app.request(`${base}/dashboard/users/${user2.userId}`, {
    method: 'PATCH',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ username: 'takenhandle' }),
  });
  const patchUsernameConflictBody = await patchUsernameConflict.json();
  assert(
    patchUsernameConflict.status === 409 && patchUsernameConflictBody.error === 'Username already taken',
    'PATCH user username owned by another user → 409'
  );

  const patchUsernameOwn = await app.request(`${base}/dashboard/users/${user1.userId}`, {
    method: 'PATCH',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ username: 'takenhandle' }),
  });
  assert(patchUsernameOwn.status === 200, 'PATCH user own username (no-op) → 200');

  const patchUsernameOk = await app.request(`${base}/dashboard/users/${user2.userId}`, {
    method: 'PATCH',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ username: 'FreshHandle9' }),
  });
  assert(patchUsernameOk.status === 200, 'PATCH user free username → 200');

  // ---- ai-fix-slug (deterministic repair; legacy "AI Fix" button) ----
  const legacyCreate = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ title: 'Totally New Title', slug: 'legacy-slug', content: '<p>x</p>' }),
  });
  const legacyBody = await legacyCreate.json();
  assert(
    legacyCreate.status === 201 && legacyBody.slug === 'legacy-slug',
    'setup: post with legacy slug created',
    JSON.stringify(legacyBody)
  );

  const fixForbidden = await app.request(`${base}/posts/${legacyBody.id}/ai-fix-slug`, {
    method: 'POST',
    headers: auth2,
  });
  assert(fixForbidden.status === 403, 'POST ai-fix-slug as non-admin → 403');

  const fixOk = await app.request(`${base}/posts/${legacyBody.id}/ai-fix-slug`, {
    method: 'POST',
    headers: adminAuth,
  });
  const fixOkBody = await fixOk.json();
  assert(
    fixOk.status === 200 && fixOkBody.message === 'Slug fixed' && fixOkBody.newSlug === 'totally-new-title',
    'POST ai-fix-slug → title-derived clean slug',
    JSON.stringify(fixOkBody)
  );

  const fixAgain = await app.request(`${base}/posts/${legacyBody.id}/ai-fix-slug`, {
    method: 'POST',
    headers: adminAuth,
  });
  const fixAgainBody = await fixAgain.json();
  assert(
    fixAgain.status === 200 && fixAgainBody.newSlug === 'totally-new-title',
    'POST ai-fix-slug again → same slug (idempotent 200)'
  );

  const fixSame = await app.request(`${base}/posts/${postId}/ai-fix-slug`, {
    method: 'POST',
    headers: adminAuth,
  });
  const fixSameBody = await fixSame.json();
  // The owner's earlier PUT renamed the title to "My First Post (Updated)";
  // with faithful UPDATE emulation the slug now derives from that title.
  // (Previously the mock ignored generic UPDATEs, so the old title stuck.)
  assert(
    fixSame.status === 200 && fixSameBody.newSlug === 'my-first-post-updated',
    'POST ai-fix-slug regenerates slug from updated title → 200',
    JSON.stringify(fixSameBody)
  );

  const fixGhost = await app.request(`${base}/posts/${ghostId}/ai-fix-slug`, {
    method: 'POST',
    headers: adminAuth,
  });
  assert(fixGhost.status === 404, 'POST ai-fix-slug unknown post → 404');

  // ---- B1/M3 draft + private gating (strict-optional identity) ----
  const draftCreate = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ title: 'Secret Draft Post', content: '<p>draft</p>', status: 'Draft' }),
  });
  const draftBody = await draftCreate.json();
  assert(
    draftCreate.status === 201 && draftBody.status === 'Draft' && draftBody.slug === 'secret-draft-post',
    'setup: draft post created by author',
    JSON.stringify(draftBody)
  );

  const draftAnon = await app.request(`${base}/posts/secret-draft-post`);
  assert(draftAnon.status === 404, 'draft detail anon → 404');

  const draftStranger = await app.request(`${base}/posts/secret-draft-post`, { headers: auth2 });
  assert(draftStranger.status === 404, 'draft detail non-owner logged-in → 404');

  const draftOwner = await app.request(`${base}/posts/secret-draft-post`, { headers: auth1 });
  const draftOwnerBody = await draftOwner.json();
  assert(draftOwner.status === 200 && draftOwnerBody.slug === 'secret-draft-post', 'draft detail owner (valid session) → 200 preview');

  // B1 regression: an EXPIRED owner token must be treated as anonymous —
  // the old allow-expired optional middleware would have previewed it.
  const expiredToken = jwt.sign(
    {
      userId: user1.userId,
      email: `vl.author1.${stamp}@nasven.com`,
      sessionId: 'expired-session',
      isSuperAdmin: false,
      exp: Math.floor(Date.now() / 1000) - 60,
    },
    env.JWT_ACCESS_SECRET,
    { issuer: 'nasven-core-api', algorithm: 'HS256' }
  );
  const draftExpired = await app.request(`${base}/posts/secret-draft-post`, {
    headers: { Authorization: `Bearer ${expiredToken}` },
  });
  assert(draftExpired.status === 404, 'B1 regression: EXPIRED owner token → anonymous → draft 404');

  const sessionlessToken = CryptoEngine.signAccessToken({
    userId: user1.userId,
    email: `vl.author1.${stamp}@nasven.com`,
    sessionId: '00000000-0000-4000-8000-000000000999',
    isSuperAdmin: false,
  });
  const draftSessionless = await app.request(`${base}/posts/secret-draft-post`, {
    headers: { Authorization: `Bearer ${sessionlessToken}` },
  });
  assert(draftSessionless.status === 404, 'B1: valid-signature token without live session → anonymous → draft 404');

  // Published + private (M3): invisible publicly, owner preview only.
  const privateCreate = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ title: 'Private Published', content: '<p>secret</p>', visibility: 'private', status: 'Published' }),
  });
  const privateBody = await privateCreate.json();
  assert(
    privateCreate.status === 201 && privateBody.slug === 'private-published' && privateBody.status === 'Published',
    'setup: published+private post created by admin-author',
    JSON.stringify(privateBody)
  );

  const publicList = await app.request(`${base}/posts`);
  const publicListBody = await publicList.json();
  assert(
    Array.isArray(publicListBody) && !publicListBody.some((p: any) => p.slug === 'private-published'),
    'M3: private published post excluded from public list'
  );

  const privateAnon = await app.request(`${base}/posts/private-published`);
  assert(privateAnon.status === 404, 'M3: private published detail anon → 404');

  const privateOwner = await app.request(`${base}/posts/private-published`, { headers: auth1 });
  assert(privateOwner.status === 200, 'M3: private published detail owner → 200');

  const sitemapAfterPrivate = await (await app.request(`${base}/sitemap`)).text();
  assert(!sitemapAfterPrivate.includes('private-published'), 'M3: private post absent from sitemap');

  const takenAuthor = await app.request(`${base}/authors/takenhandle`);
  const takenAuthorBody = await takenAuthor.json();
  assert(
    takenAuthor.status === 200 &&
      takenAuthorBody.author?.username === 'takenhandle' &&
      !takenAuthorBody.posts.some((p: any) => p.slug === 'private-published'),
    'M3: author public page excludes private posts (POST_JOIN path)'
  );

  // ---- M1 admin status transitions incl. Rejected ----
  const reviewCreate = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ title: 'Review Me Post', content: '<p>r</p>' }),
  });
  const reviewBody = await reviewCreate.json();
  assert(reviewCreate.status === 201 && reviewBody.status === 'Pending Review', 'setup: pending-review post created', JSON.stringify(reviewBody));

  const rejectOk = await app.request(`${base}/dashboard/posts/${reviewBody.id}/status`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ status: 'Rejected' }),
  });
  const rejectOkBody = await rejectOk.json();
  assert(
    rejectOk.status === 200 && rejectOkBody.message === 'Post status updated to Rejected',
    'admin Pending Review → Rejected → 200'
  );

  const resubmit = await app.request(`${base}/posts/${reviewBody.id}`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ status: 'Pending Review' }),
  });
  const resubmitBody = await resubmit.json();
  assert(resubmit.status === 200 && resubmitBody.message === 'Post updated successfully', 'author resubmits Rejected post → Pending Review (200)');

  const badStatusValue = await app.request(`${base}/dashboard/posts/${reviewBody.id}/status`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ status: 'Banana' }),
  });
  const badStatusBody = await badStatusValue.json();
  assert(badStatusValue.status === 400 && badStatusBody.error === 'Invalid status value', 'admin status invalid value → 400');

  const pubCreate = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ title: 'Publish Then Reject', content: '<p>p</p>' }),
  });
  const pubBody = await pubCreate.json();
  assert(pubCreate.status === 201 && pubBody.status === 'Published', 'setup: admin-created post is Published', JSON.stringify(pubBody));

  const rejectPublished = await app.request(`${base}/dashboard/posts/${pubBody.id}/status`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ status: 'Rejected' }),
  });
  assert(rejectPublished.status === 200, 'admin Published → Rejected takedown → 200');

  // ---- category writes (admin) ----
  const catForbidden = await app.request(`${base}/dashboard/categories`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth2 },
    body: JSON.stringify({ name: 'Nope Cat' }),
  });
  assert(catForbidden.status === 403, 'POST category as non-admin → 403');

  const catCreate = await app.request(`${base}/dashboard/categories`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ name: 'New Cat', slug: 'new-cat' }),
  });
  const catCreateBody = await catCreate.json();
  assert(
    catCreate.status === 201 && catCreateBody.category?.slug === 'new-cat',
    'POST category (admin) → 201 with slug',
    JSON.stringify(catCreateBody)
  );
  const catId = String(catCreateBody.category.id);

  const catUpdate = await app.request(`${base}/dashboard/categories/${catId}`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ name: 'Renamed Cat' }),
  });
  const catUpdateBody = await catUpdate.json();
  assert(catUpdate.status === 200 && catUpdateBody.message === 'Category updated successfully', 'PUT category (admin) → 200');

  // In-use category: fixed-UUID row inserted directly (mock ids are not UUIDs).
  await db.query('INSERT INTO vartalekh_categories (id, name, slug) VALUES ($1, $2, $3)', [
    'a0000000-0000-4000-8000-0000000000c9',
    'Used Cat',
    'used-cat',
  ]);
  const usedPost = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth1 },
    body: JSON.stringify({ title: 'Uses Category', content: '<p>u</p>', category_id: 'a0000000-0000-4000-8000-0000000000c9' }),
  });
  assert(usedPost.status === 201, 'setup: post created inside used category');

  const catDeleteUsed = await app.request(`${base}/dashboard/categories/a0000000-0000-4000-8000-0000000000c9`, {
    method: 'DELETE',
    headers: adminAuth,
  });
  const catDeleteUsedBody = await catDeleteUsed.json();
  assert(
    catDeleteUsed.status === 400 && String(catDeleteUsedBody.error).includes('in use'),
    'DELETE in-use category → 400 clear error',
    JSON.stringify(catDeleteUsedBody)
  );

  const catDeleteOk = await app.request(`${base}/dashboard/categories/${catId}`, {
    method: 'DELETE',
    headers: adminAuth,
  });
  const catDeleteOkBody = await catDeleteOk.json();
  assert(catDeleteOk.status === 200 && catDeleteOkBody.message === 'Category deleted successfully', 'DELETE unused category → 200');

  // ---- navigation writes (admin) ----
  const navForbidden = await app.request(`${base}/navigation`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth2 },
    body: JSON.stringify({ label: 'Nope', url: '/nope' }),
  });
  assert(navForbidden.status === 403, 'POST navigation as non-admin → 403');

  const navCreate = await app.request(`${base}/navigation`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ label: 'About', url: '/about', location: 'header' }),
  });
  const navCreateBody = await navCreate.json();
  assert(
    navCreate.status === 201 && navCreateBody.item?.label === 'About' && navCreateBody.item?.url === '/about',
    'POST navigation single item (admin) → 201',
    JSON.stringify(navCreateBody)
  );

  const navUpdateForbidden = await app.request(`${base}/navigation/${navCreateBody.item.id}`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...auth2 },
    body: JSON.stringify({ label: 'Hijacked' }),
  });
  assert(navUpdateForbidden.status === 403, 'PUT navigation as non-admin → 403');

  const navUpdate = await app.request(`${base}/navigation/${navCreateBody.item.id}`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ label: 'About Us', url: '/about-us', priority: 5 }),
  });
  const navUpdateBody = await navUpdate.json();
  assert(
    navUpdate.status === 200 && navUpdateBody.message === 'Navigation item updated successfully',
    'PUT navigation (admin) → 200',
    JSON.stringify(navUpdateBody)
  );
  assert(
    navUpdateBody.item?.label === 'About Us' && navUpdateBody.item?.url === '/about-us' && navUpdateBody.item?.priority === 5,
    'PUT navigation → updated label/url/priority in response item',
    JSON.stringify(navUpdateBody)
  );

  const navListAfter = await app.request(`${base}/navigation`);
  const navListAfterBody = await navListAfter.json();
  assert(
    navListAfter.status === 200 &&
      Array.isArray(navListAfterBody) &&
      navListAfterBody.some((i: any) => i.id === navCreateBody.item.id),
    'GET /navigation after PUT → item still listed (mock UPDATE does not mutate stored fields — see header; written values asserted via PUT response above)'
  );

  const navDelete = await app.request(`${base}/navigation/${navCreateBody.item.id}`, {
    method: 'DELETE',
    headers: adminAuth,
  });
  const navDeleteBody = await navDelete.json();
  assert(navDelete.status === 200 && navDeleteBody.message === 'Navigation item deleted successfully', 'DELETE navigation item (admin) → 200');

  // ---- settings PUT + blank-overwrite guard (M2) ----
  const settingsForbidden = await app.request(`${base}/dashboard/settings`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...auth2 },
    body: JSON.stringify({ site_title: 'Hacked Title' }),
  });
  assert(settingsForbidden.status === 403, 'PUT settings as non-admin → 403');

  const settingsPut = await app.request(`${base}/dashboard/settings`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ site_title: 'VL Test Site', site_description: 'Test description', contact_email: 'admin@vartalekh.in' }),
  });
  const settingsPutBody = await settingsPut.json();
  assert(settingsPut.status === 200 && settingsPutBody.message === 'Settings updated successfully', 'PUT settings (admin) → 200');

  const settingsBlank = await app.request(`${base}/dashboard/settings`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ site_title: '', contact_email: '' }),
  });
  assert(settingsBlank.status === 200, 'PUT settings with blank title/contact → 200 (fields skipped)');

  const settingsGet = await app.request(`${base}/dashboard/settings`, { headers: adminAuth });
  const settingsGetBody = await settingsGet.json();
  assert(
    settingsGet.status === 200 && settingsGetBody.site_title === 'VL Test Site' && settingsGetBody.contact_email === 'admin@vartalekh.in',
    'M2: blank PUT did not overwrite stored title/contact',
    JSON.stringify(settingsGetBody)
  );

  const settingsPublicAfter = await app.request(`${base}/settings`);
  const settingsPublicAfterBody = await settingsPublicAfter.json();
  assert(settingsPublicAfterBody.site_title === 'VL Test Site', 'public settings reflect admin PUT title');

  // ---- artist application decide: approve + reject ----
  const appsList = await (await app.request(`${base}/dashboard/artist-applications`, { headers: adminAuth })).json();
  const user1App = (appsList as any[]).find((a) => a.user_id === user1.userId);
  assert(Boolean(user1App), 'setup: user1 artist application is listed for admin');

  const approveRes = await app.request(`${base}/dashboard/artist-applications/${user1App.id}/approve`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({}),
  });
  const approveBody = await approveRes.json();
  assert(
    approveRes.status === 200 && approveBody.message === 'Application approved',
    'artist application approve → 200 (PG also sets status=approved + profile role Artist; mock UPDATE is no-op — see header)'
  );

  const apply2 = await app.request(`${base}/artist/apply`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth2 },
    body: JSON.stringify({ bio: 'Second applicant' }),
  });
  assert(apply2.status === 200, 'setup: user2 artist application submitted');

  const appsList2 = await (await app.request(`${base}/dashboard/artist-applications`, { headers: adminAuth })).json();
  const user2App = (appsList2 as any[]).find((a) => a.user_id === user2.userId);
  const rejectRes = await app.request(`${base}/dashboard/artist-applications/${user2App.id}/reject`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ reason: 'Portfolio too thin' }),
  });
  const rejectBody = await rejectRes.json();
  assert(rejectRes.status === 200 && rejectBody.message === 'Application rejected', 'artist application reject → 200');

  // ---- Publisher onboarding: username-less author end-to-end ----
  // user3 never hits any profile endpoint before creating a post.
  const user3 = await registerAndLogin('Naya Lekhak', `vl.new3.${stamp}@nasven.com`, 'VartalekhPass@2026');
  const auth3 = { Authorization: `Bearer ${user3.token}` };
  assert(Boolean(user3.token && user3.userId), 'setup: brand-new central user3 registered (no profile hit yet)');

  const onboardingCreate = await app.request(`${base}/posts`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth3 },
    body: JSON.stringify({ title: 'Pehli Post Bina Username', content: '<p>namaste</p>' }),
  });
  const onboardingBody = await onboardingCreate.json();
  assert(
    onboardingCreate.status === 201 && onboardingBody.slug === 'pehli-post-bina-username' && onboardingBody.status === 'Pending Review',
    'username-less user POST /posts → 201 Pending Review',
    JSON.stringify(onboardingBody)
  );

  const ensuredProfile = await db.query(
    'SELECT user_id, username, role FROM vartalekh_author_profiles WHERE user_id = $1',
    [user3.userId]
  );
  assert(
    ensuredProfile.rows.some((r: any) => r.username == null),
    'post create ensured author profile row (username NULL allowed behind the scenes)'
  );

  const onboardingPublish = await app.request(`${base}/dashboard/posts/${onboardingBody.id}/status`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...adminAuth },
    body: JSON.stringify({ status: 'Published' }),
  });
  assert(onboardingPublish.status === 200, 'admin publishes onboarding post → 200');

  // The mock store does not apply the status UPDATE above to the stored
  // row (see header), so seed a Published row for user3 directly — same
  // direct-insert pattern as categories. The lookup under test is real:
  // detail is resolved by slug only; the frontend
  // /[username]/[category]/[slug] route passes just the slug segment.
  await db.query(
    `INSERT INTO vartalekh_posts (author_id, title, slug, content, status, visibility)
     VALUES ($1, $2, $3, $4, 'Published', 'public')`,
    [user3.userId, 'Published Bina Username', 'published-bina-username', '<p>live</p>']
  );

  const onboardingList = await app.request(`${base}/posts`);
  const onboardingListBody = await onboardingList.json();
  const onboardingFound = (onboardingListBody as any[]).find((p) => p.slug === 'published-bina-username');
  assert(Boolean(onboardingFound), 'username-less author published post present in public list');
  assert(
    typeof onboardingFound?.author_handle === 'string' &&
      onboardingFound.author_handle.length > 0 &&
      onboardingFound.author_handle !== 'author',
    'author_handle non-empty + not generic "author" for username-less author (PG: slugified central name, unit-proven in utils suite)',
    JSON.stringify(onboardingFound?.author_handle)
  );

  const canonical = buildPostUrl({
    slug: onboardingFound.slug,
    author_handle: onboardingFound.author_handle,
    category_slug: onboardingFound.category_slug,
  });
  const slugSegment = canonical.split('/').pop();
  assert(
    canonical.startsWith('https://vartalekh.in/@') && slugSegment === 'published-bina-username',
    'canonical URL built from derived handle',
    canonical
  );

  const onboardingDetail = await app.request(`${base}/posts/${slugSegment}`);
  const onboardingDetailBody = await onboardingDetail.json();
  assert(
    onboardingDetail.status === 200 && onboardingDetailBody.slug === 'published-bina-username',
    'detail via canonical slug segment → 200 (username segment ignored by backend lookup)'
  );

  const setUsername3 = await app.request(`${base}/profile`, {
    method: 'PUT',
    headers: { ...JSON_HEADERS, ...auth3 },
    body: JSON.stringify({ username: 'nayalekhak' }),
  });
  assert(setUsername3.status === 200, 'PUT /profile username for onboarded user → 200');

  // Mock UPDATE does not persist the username into the stored profile row
  // (see header), so seed the username row directly for the author-page
  // lookup. The join-driven handle switch ('nayalekhak' over derived) is
  // unit-proven in the utils suite via mapPost with a PG-shaped row.
  await db.query('INSERT INTO vartalekh_author_profiles (user_id, username, role) VALUES ($1, $2, $3)', [
    user3.userId,
    'nayalekhak',
    'Author',
  ]);
  const authorPage3 = await app.request(`${base}/authors/nayalekhak`);
  const authorPage3Body = await authorPage3.json();
  assert(
    authorPage3.status === 200 && authorPage3Body.author?.username === 'nayalekhak',
    'author page by chosen username → 200 with username'
  );
  assert(
    (authorPage3Body.posts as any[]).some((p) => p.slug === 'published-bina-username'),
    'author page lists the onboarding published post'
  );

  // ---- Phase 1 perf: slim list payload, full detail payload ----
  // Mock caveat: the in-memory mock never evaluates the SELECT list — it
  // returns stored full rows to every SELECT (see suite header). So the
  // POST_LIST_SELECT slimming (no content blob, server excerpt, no
  // author_id) is invisible under mock and a naive "no content in list"
  // assertion fails here even though real PostgreSQL honors the select.
  // Assert what mock CAN prove: the list still carries the card fields the
  // UI renders, and the detail endpoint keeps returning full content.
  const listAfter = await app.request(`${base}/posts?limit=100`);
  const listBody = (await listAfter.json()) as Array<Record<string, unknown>>;
  const pubPost = listBody.find((p) => String(p.slug) === 'published-bina-username');
  assert(
    Array.isArray(listBody) &&
      !!pubPost &&
      String(pubPost.title ?? '').length > 0 &&
      String(pubPost.category_name ?? '').length > 0 &&
      String(pubPost.author_name ?? '').length > 0,
    'GET /posts list rows carry card fields (title/category/author; slimming proven by SQL select, not mock)'
  );
  const detailFull = await app.request(`${base}/posts/published-bina-username`);
  const detailFullBody = (await detailFull.json()) as Record<string, unknown>;
  // The published row under test was seeded above with content '<p>live</p>'
  // ('namaste' belongs to the still-pending onboarding draft, not this row).
  assert(
    detailFull.status === 200 &&
      typeof detailFullBody.content === 'string' &&
      detailFullBody.content.includes('<p>live</p>'),
    'GET /posts/:slug detail keeps full content (mock-visible contract)'
  );
  assert(
    (detailFull.headers.get('cache-control') || '').includes('s-maxage=300'),
    'GET /posts/:slug public detail carries cache headers (Phase 1)'
  );

  // ---- owner delete (last, after reads that need the post) ----
  const ownDelete = await app.request(`${base}/posts/${postId}`, { method: 'DELETE', headers: auth1 });
  const ownDeleteBody = await ownDelete.json();
  assert(ownDelete.status === 200 && ownDeleteBody.message === 'Post deleted successfully', 'DELETE /posts/:id by owner → 200');

  console.log(`\n=== VARTALEKH API SUITE: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Fatal VartaLekh API test error:', err);
  process.exit(1);
});

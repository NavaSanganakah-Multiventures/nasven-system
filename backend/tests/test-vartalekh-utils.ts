/**
 * No-DB Unit Test: VartaLekh pure helpers
 * (backend/services/core-api/src/modules/vartalekh/utils.ts + seo.ts).
 *
 * Strict assertions on: slug generation + uniqueness, username rules,
 * post-status transitions (create/update), ownership + superadmin
 * decisions, integration author/key checks, public-settings whitelist,
 * pagination clamps, JSON parsing, sitemap/robots builders.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-vartalekh-utils.ts
 */

import {
  canManagePost,
  clampPagination,
  decideSuperAdminAccess,
  deriveAuthorHandle,
  ensureUniqueSlug,
  integrationAuthorError,
  isBasicEmail,
  isUuidLike,
  isValidPostStatus,
  isValidProfileRole,
  normalizeUsername,
  parseJsonObject,
  resolveCreateStatus,
  resolveUpdateStatus,
  slugify,
  toCount,
  toPublicSettings,
  toTextField,
  validateUsername,
  verifyIntegrationKey,
} from '../services/core-api/src/modules/vartalekh/utils';
import { buildSettingsPatch, canViewPost } from '../services/core-api/src/modules/vartalekh/access';
import { buildPostUrl, buildRobotsTxt, buildRssXml, buildSitemapXml, escapeXml } from '../services/core-api/src/modules/vartalekh/seo';
import { sanitizePlainText, sanitizePostContent } from '../services/core-api/src/modules/vartalekh/sanitize';
import { reviewContentWithAi } from '../services/core-api/src/modules/vartalekh/ai-review.service';
import {
  needsAuthorFix,
  planReview,
  REVIEW_THROTTLE_MS,
  shouldAutoReviewOnCreate,
  shouldAutoReviewOnUpdate,
} from '../services/core-api/src/modules/vartalekh/review-policy';
import { VartalekhSiteService } from '../services/core-api/src/modules/vartalekh/site.service';
import { VartalekhService } from '../services/core-api/src/modules/vartalekh/service';
import { PUBLIC_SETTINGS_FIELDS } from '../services/core-api/src/modules/vartalekh/types';
import { isSafePublicUrl, normalizeSeoScore, normalizeTagNames, validatePostInput } from '../services/core-api/src/modules/vartalekh/validation';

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

function eq(actual: unknown, expected: unknown, name: string) {
  assert(actual === expected, name, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

const UUID = '11111111-2222-4333-8444-555555555555';

async function run() {
  console.log('\n=========== VARTALEKH PURE UTILS SUITE ===========\n');

  // ---- slugify (source-website rules, unicode-aware) ----
  eq(slugify('Hello World! 2026'), 'hello-world-2026', 'slugify: basic ascii');
  eq(slugify('आयुर्वेद के लाभ'), 'आयुर्वेद-के-लाभ', 'slugify: keeps Devanagari letters');
  eq(slugify('  Multiple   Spaces--And__Underscores  '), 'multiple-spaces-andunderscores', 'slugify: collapses dashes, underscores removed (source rule)');
  eq(slugify('!!!'), 'post', 'slugify: empty result falls back to "post"');
  eq(slugify(''), 'post', 'slugify: empty string falls back to "post"');
  eq(slugify('a'.repeat(300)).length, 180, 'slugify: capped at 180 chars');
  assert(!slugify('Title / With? Symbols & More: Part 2').includes('/'), 'slugify: no legacy ?a= or slash segments');

  // ---- ensureUniqueSlug ----
  eq(ensureUniqueSlug('My Post', new Set()), 'my-post', 'uniqueSlug: free base returned');
  eq(ensureUniqueSlug('My Post', new Set(['my-post'])), 'my-post-2', 'uniqueSlug: first collision gets -2');
  eq(
    ensureUniqueSlug('My Post', new Set(['my-post', 'my-post-2', 'my-post-3'])),
    'my-post-4',
    'uniqueSlug: skips taken suffixes in order'
  );
  eq(ensureUniqueSlug('!!!', new Set(['post'])), 'post-2', 'uniqueSlug: fallback slug also uniquified');

  // ---- username ----
  eq(normalizeUsername('  Ab Cdef '), 'abcdef', 'username normalize: lowercase + strip spaces');
  eq(validateUsername('abcdef'), null, 'username valid: 6 chars');
  eq(validateUsername('ab'), 'Username must be between 3 and 30 characters', 'username too short rejected');
  eq(validateUsername('a'.repeat(31)), 'Username must be between 3 and 30 characters', 'username too long rejected');
  eq(
    validateUsername('bad!name'),
    'Username may only contain letters, numbers, hyphens and underscores',
    'username bad char rejected'
  );
  eq(validateUsername(normalizeUsername('Good_User-1')), null, 'username underscore/hyphen allowed after normalize');

  // ---- isUuidLike ----
  eq(isUuidLike(UUID), true, 'uuid: canonical accepted');
  eq(isUuidLike('not-a-uuid'), false, 'uuid: garbage rejected');
  eq(isUuidLike(123), false, 'uuid: non-string rejected');
  eq(isUuidLike(undefined), false, 'uuid: undefined rejected');

  // ---- post status validation + transitions ----
  eq(isValidPostStatus('Published'), true, 'status: Published valid');
  eq(isValidPostStatus('Pending Review'), true, 'status: Pending Review valid');
  eq(isValidPostStatus('Draft'), true, 'status: Draft valid');
  eq(isValidPostStatus('Rejected'), true, 'status: Rejected valid (M1)');
  eq(isValidPostStatus('published'), false, 'status: lowercase invalid (exact source literals)');
  eq(isValidPostStatus('Archived'), false, 'status: unknown value invalid');
  eq(isValidPostStatus(undefined), false, 'status: undefined invalid');

  // ---- username-less author handle (publisher onboarding) ----
  eq(deriveAuthorHandle('Real Person'), 'real-person', 'deriveHandle: slugified central name');
  eq(deriveAuthorHandle('आयुर्वेद लेखक'), 'आयुर्वेद-लेखक', 'deriveHandle: Devanagari name slugified');
  eq(deriveAuthorHandle(''), 'author', 'deriveHandle: empty name → author fallback');
  eq(deriveAuthorHandle(null), 'author', 'deriveHandle: null → author fallback');
  eq(deriveAuthorHandle('!!!'), 'author', 'deriveHandle: symbol-only name → author fallback');

  const mappedNoUsername = VartalekhService.mapPost({
    author_name: 'Real Person',
    author_handle: null,
    category_slug: 'gk',
    slug: 'hello',
    status: 'Published',
    visibility: 'public',
    author_id: 'u1',
  });
  eq(mappedNoUsername.author_name, 'Real Person', 'mapPost: author_name from central user (not Unknown)');
  eq(mappedNoUsername.author_handle, 'real-person', 'mapPost: handle derived from central name when username null');
  const mappedWithUsername = VartalekhService.mapPost({
    author_name: 'Real Person',
    author_handle: 'nayalekhak',
    slug: 'hello',
  });
  eq(mappedWithUsername.author_handle, 'nayalekhak', 'mapPost: chosen username wins over derived handle');
  const mappedNameless = VartalekhService.mapPost({ slug: 'hello' });
  eq(mappedNameless.author_name, 'Unknown Author', 'mapPost: truly missing user → Unknown Author');
  eq(mappedNameless.author_handle, 'unknown-author', 'mapPost: nameless fallback handle derived + non-empty');
  eq(
    buildPostUrl(mappedNoUsername),
    'https://vartalekh.in/@real-person/gk/hello',
    'canonical URL uses derived handle (detail lookup is by slug; username segment ignored)'
  );

  // ---- profile roles (dashboard assignment, record-only) + email shape ----
  for (const role of ['Admin', 'Editor', 'Author', 'Artist', 'Subscriber']) {
    eq(isValidProfileRole(role), true, `profile role: ${role} accepted`);
  }
  eq(isValidProfileRole('Superuser'), false, 'profile role: Superuser rejected');
  eq(isValidProfileRole('admin'), false, 'profile role: lowercase rejected (exact literals)');
  eq(isValidProfileRole(undefined), false, 'profile role: undefined rejected');
  eq(isBasicEmail('author@example.com'), true, 'email: plain address accepted');
  eq(isBasicEmail('  author@example.co.in '), true, 'email: trimmed before check');
  eq(isBasicEmail('not-an-email'), false, 'email: missing @ rejected');
  eq(isBasicEmail('a@b'), false, 'email: missing domain dot rejected');
  eq(isBasicEmail('a b@c.com'), false, 'email: inner space rejected');
  eq(isBasicEmail(''), false, 'email: empty rejected');

  eq(resolveCreateStatus('Published', false), 'Pending Review', 'create: author cannot self-publish');
  eq(resolveCreateStatus('Published', true), 'Published', 'create: superadmin may publish');
  eq(resolveCreateStatus('Draft', false), 'Draft', 'create: author draft respected');
  eq(resolveCreateStatus(undefined, false), 'Pending Review', 'create: author default Pending Review');
  eq(resolveCreateStatus(undefined, true), 'Published', 'create: superadmin default Published');
  eq(resolveCreateStatus('nonsense', false), 'Pending Review', 'create: invalid value falls back to Pending Review');

  eq(resolveUpdateStatus(undefined, 'Published', false), undefined, 'update: undefined leaves status unchanged');
  eq(resolveUpdateStatus('bogus', 'Draft', false), null, 'update: invalid value rejected (null)');
  eq(resolveUpdateStatus('Published', 'Pending Review', false), 'Pending Review', 'update: author cannot move into Published');
  eq(resolveUpdateStatus('Published', 'Published', false), 'Published', 'update: editing own published post keeps Published');
  eq(resolveUpdateStatus('Draft', 'Published', false), 'Draft', 'update: author may unpublish to Draft');
  eq(resolveUpdateStatus('Published', 'Draft', true), 'Published', 'update: superadmin may publish any post');

  // ---- Rejected transitions (M1) ----
  eq(resolveCreateStatus('Rejected', false), 'Pending Review', 'create: author cannot create as Rejected');
  eq(resolveCreateStatus('Rejected', true), 'Rejected', 'create: superadmin may create as Rejected');
  eq(resolveCreateStatus('Pending Review', true), 'Pending Review', 'create: superadmin explicit Pending stays Pending');
  eq(resolveUpdateStatus('Pending Review', 'Rejected', false), 'Pending Review', 'update: author resubmits Rejected post to Pending Review');
  eq(resolveUpdateStatus('Rejected', 'Pending Review', false), 'Pending Review', 'update: author cannot set Rejected (held at Pending)');
  eq(resolveUpdateStatus('Rejected', 'Pending Review', true), 'Rejected', 'update: admin Pending→Rejected allowed');
  eq(resolveUpdateStatus('Rejected', 'Published', true), 'Rejected', 'update: admin Published→Rejected takedown allowed');
  eq(resolveUpdateStatus('Published', 'Rejected', true), 'Published', 'update: admin Rejected→Published allowed');

  // ---- public visibility gate (M3/B1 predicate) ----
  const pubPost = { status: 'Published', visibility: 'public', author_id: 'author-1' };
  const privPost = { status: 'Published', visibility: 'private', author_id: 'author-1' };
  const draftPost = { status: 'Draft', visibility: 'public', author_id: 'author-1' };
  const rejectedPost = { status: 'Rejected', visibility: 'public', author_id: 'author-1' };
  const legacyPost = { status: 'Published', author_id: 'author-1' };
  const ownerViewer = { userId: 'author-1', isSuperAdminVerified: false };
  const strangerViewer = { userId: 'someone-else', isSuperAdminVerified: false };
  const adminViewer = { userId: 'someone-else', isSuperAdminVerified: true };
  eq(canViewPost(pubPost, null), true, 'visibility: published+public anon visible');
  eq(canViewPost(legacyPost, null), true, 'visibility: published without visibility field visible (legacy row)');
  eq(canViewPost(privPost, null), false, 'visibility: published+private anon hidden');
  eq(canViewPost(privPost, strangerViewer), false, 'visibility: published+private stranger hidden');
  eq(canViewPost(privPost, ownerViewer), true, 'visibility: published+private owner preview');
  eq(canViewPost(draftPost, null), false, 'visibility: draft anon hidden');
  eq(canViewPost(draftPost, strangerViewer), false, 'visibility: draft stranger hidden');
  eq(canViewPost(draftPost, ownerViewer), true, 'visibility: draft owner preview');
  eq(canViewPost(rejectedPost, null), false, 'visibility: rejected anon hidden');
  eq(canViewPost(rejectedPost, adminViewer), true, 'visibility: rejected superadmin preview');

  // ---- settings blank-overwrite guard (M2) ----
  eq(JSON.stringify(buildSettingsPatch({ site_title: '' })), '{}', 'settings patch: empty title skipped');
  eq(JSON.stringify(buildSettingsPatch({ site_title: '   ', contact_email: '' })), '{}', 'settings patch: whitespace title + empty contact skipped');
  eq(buildSettingsPatch({ site_title: 'New Title' }).site_title, 'New Title', 'settings patch: real title kept');
  eq(buildSettingsPatch({ site_logo: '' }).site_logo, '', 'settings patch: empty logo allowed (clearable)');
  eq(buildSettingsPatch({ site_logo: null }).site_logo, null, 'settings patch: null logo allowed');
  eq(buildSettingsPatch({ social_links: { twitter: 'x' } }).social_links, '{"twitter":"x"}', 'settings patch: social object stringified');
  eq(JSON.stringify(buildSettingsPatch({})), '{}', 'settings patch: empty input → empty patch');

  // ---- ownership + superadmin decisions ----
  eq(canManagePost({ userId: UUID, isSuperAdminVerified: false }, UUID), true, 'ownership: owner manages own post');
  eq(canManagePost({ userId: UUID, isSuperAdminVerified: false }, 'other-author'), false, 'ownership: stranger blocked');
  eq(canManagePost({ userId: UUID, isSuperAdminVerified: true }, 'other-author'), true, 'ownership: verified superadmin bypass');
  eq(canManagePost({ userId: UUID, isSuperAdminVerified: false }, 'other-author'), false, 'ownership: unverified claim gives no bypass');

  eq(decideSuperAdminAccess(true, true), true, 'superadmin: token claim + DB flag both true');
  eq(decideSuperAdminAccess(true, false), false, 'superadmin: DB flag false denies (stale token)');
  eq(decideSuperAdminAccess(false, true), false, 'superadmin: missing token claim denies even if DB true');
  eq(decideSuperAdminAccess(undefined, true), false, 'superadmin: undefined claim denies');
  eq(decideSuperAdminAccess('true', true), false, 'superadmin: string "true" is not boolean true');

  // ---- integration key + author resolution ----
  eq(verifyIntegrationKey('secret-key-1', 'secret-key-1'), true, 'integration key: exact match accepted');
  eq(verifyIntegrationKey('wrong-key', 'secret-key-1'), false, 'integration key: mismatch rejected');
  eq(verifyIntegrationKey('anything', ''), false, 'integration key: empty env secret fails closed');
  eq(verifyIntegrationKey(undefined, 'secret-key-1'), false, 'integration key: missing header rejected');
  eq(verifyIntegrationKey(null, null), false, 'integration key: both empty still rejected');

  eq(integrationAuthorError('', true), 'title, content and author_id are required', 'integration author: empty id message');
  eq(
    integrationAuthorError('jai-hanuman', false),
    'Invalid author_id: expected a central NASVEN user UUID',
    'integration author: non-UUID message'
  );
  eq(
    integrationAuthorError(UUID, false),
    'Invalid author_id: no central user exists with this id',
    'integration author: unknown UUID message'
  );
  eq(integrationAuthorError(UUID, true), null, 'integration author: resolved UUID passes');

  // ---- public settings whitelist ----
  const pub = toPublicSettings({
    id: 'row-id',
    site_title: 'VartaLekh',
    site_description: 'Desc',
    site_logo: 'https://cdn.example/logo.png',
    contact_email: 'admin@vartalekh.in',
    social_links: '{"twitter":""}',
    password_hash: 'must-not-leak',
    api_key: 'must-not-leak',
    created_at: '2026-01-01',
  } as Record<string, unknown> as never);
  eq(pub.site_title, 'VartaLekh', 'public settings: title kept');
  eq(pub.site_logo, 'https://cdn.example/logo.png', 'public settings: logo kept');
  assert(!('password_hash' in pub) && !('api_key' in pub) && !('id' in pub) && !('created_at' in pub), 'public settings: secret/internal fields stripped');
  eq(
    JSON.stringify(Object.keys(pub).sort()),
    JSON.stringify([...PUBLIC_SETTINGS_FIELDS].sort()),
    'public settings: exactly the whitelisted fields'
  );
  const defaults = toPublicSettings(null);
  eq(defaults.site_title, 'VartaLekh', 'public settings: null row uses source defaults');
  eq(defaults.contact_email, 'admin@vartalekh.in', 'public settings: default contact email');
  const partial = toPublicSettings({ site_title: null, site_logo: null } as never);
  eq(partial.site_title, 'VartaLekh', 'public settings: null title falls back to default');
  eq(partial.site_logo, null, 'public settings: null logo stays null');

  // ---- pagination ----
  eq(JSON.stringify(clampPagination(undefined, undefined)), JSON.stringify({ page: 1, limit: 50, offset: 0 }), 'pagination: defaults page1/limit50');
  eq(JSON.stringify(clampPagination('3', '10')), JSON.stringify({ page: 3, limit: 10, offset: 20 }), 'pagination: page3/limit10 offset20');
  eq(clampPagination('1', '500').limit, 100, 'pagination: limit clamped to 100');
  eq(clampPagination('0', '0').page, 1, 'pagination: page floor 1');
  eq(clampPagination('x', 'y').limit, 50, 'pagination: garbage falls back to defaults');

  // ---- JSON parsing (AI output) ----
  eq(parseJsonObject('{"a":1}')?.a, 1, 'parseJson: plain object');
  eq(parseJsonObject('```json\n{"a":2}\n```')?.a, 2, 'parseJson: fenced json stripped');
  eq(parseJsonObject('Here you go: {"a":3} done')?.a, 3, 'parseJson: prose-wrapped object extracted');
  eq(parseJsonObject('not json at all'), null, 'parseJson: garbage returns null');
  eq(parseJsonObject('[1,2,3]'), null, 'parseJson: top-level array returns null');
  eq(parseJsonObject(''), null, 'parseJson: empty returns null');

  // ---- misc ----
  eq(toCount('12'), 12, 'toCount: numeric string coerced');
  eq(toCount(undefined), 0, 'toCount: undefined is 0');
  eq(toCount('x'), 0, 'toCount: garbage is 0');
  eq(toTextField('already-text'), 'already-text', 'toTextField: string passthrough');
  eq(toTextField({ a: 1 }), '{"a":1}', 'toTextField: object stringified');
  eq(toTextField(undefined), null, 'toTextField: undefined is null');

  // ---- SEO builders ----
  eq(escapeXml('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;', 'escapeXml: all five entities');
  eq(
    buildPostUrl({ slug: 'aayurved-ke-labh', author_handle: 'jai', category_slug: 'ayurveda' }),
    'https://vartalekh.in/@jai/ayurveda/aayurved-ke-labh',
    'postUrl: canonical /@user/category/slug'
  );
  eq(
    buildPostUrl({ slug: 'hello-world', author_handle: null, category_slug: null }),
    'https://vartalekh.in/@author/uncategorized/hello-world',
    'postUrl: fallbacks author/uncategorized'
  );
  const xml = buildSitemapXml(
    [{ slug: 'hello-world', author_handle: 'jai', category_slug: 'gk', updated_at: '2026-01-02T00:00:00.000Z' }],
    [{ slug: 'gk' }],
    [{ user_id: UUID, username: 'jai' }]
  );
  assert(xml.includes('<loc>https://vartalekh.in/@jai/gk/hello-world</loc>'), 'sitemap: post URL canonical');
  assert(xml.includes('<loc>https://vartalekh.in/c?c=gk</loc>'), 'sitemap: category URL source shape');
  assert(xml.includes(`<loc>https://vartalekh.in/author/${UUID}</loc>`), 'sitemap: author URL by id (real /author route)');
  assert(xml.includes('<loc>https://vartalekh.in/blog</loc>'), 'sitemap: blog archive included');
  assert(xml.includes('2026-01-02T00:00:00.000Z'), 'sitemap: post lastmod from updated_at');
  assert(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), 'sitemap: xml declaration');
  const robots = buildRobotsTxt();
  assert(robots.includes('User-agent: *'), 'robots: wildcard agent');
  assert(robots.includes('Disallow: /dashboard/'), 'robots: dashboard disallowed');
  assert(robots.includes('Sitemap: https://vartalekh.in/sitemap.xml'), 'robots: sitemap line');

  // ---- navigation input normalization (source backend + frontend keys) ----
  const nav = VartalekhSiteService.navigationValues({ label: 'Home', href: '/', position: '2' });
  eq(nav?.url, '/', 'navigation: href accepted as url');
  eq(nav?.priority, 2, 'navigation: position accepted as priority');
  eq(nav?.location, 'header', 'navigation: default location header');
  eq(VartalekhSiteService.navigationValues({ label: 'X' }), null, 'navigation: missing url rejected');
  eq(VartalekhSiteService.navigationValues({ url: '/x' }), null, 'navigation: missing label rejected');
  eq(VartalekhSiteService.navigationValues({ label: 'X', url: '/x' })?.priority, 0, 'navigation: missing priority defaults 0');
  eq(VartalekhSiteService.navigationValues({ label: 'X', url: 'javascript:alert(1)' }), null, 'navigation: javascript: URL rejected');
  eq(VartalekhSiteService.navigationValues({ label: 'X', url: '//evil.example/x' }), null, 'navigation: protocol-relative URL rejected');

  // ---- input validation hardening (P0-5) ----
  eq(validatePostInput({ title: 'ठीक है', content: '<p>x</p>' }, 'create'), null, 'validate: valid create passes');
  assert(validatePostInput({ title: 42, content: 'x' } as never, 'create') !== null, 'validate: numeric title rejected');
  assert(validatePostInput({ title: 'x', content: '   ' }, 'create') !== null, 'validate: blank content rejected');
  assert(validatePostInput({ title: 'x'.repeat(301), content: 'y' }, 'create') !== null, 'validate: overlong title rejected');
  assert(validatePostInput({ title: 'ok', content: 'ok', seo_score: 'abc' } as never, 'create') !== null, 'validate: NaN seo_score rejected');
  assert(validatePostInput({ title: 'ok', content: 'ok', cover_image_url: 'data:text/html;base64,x' }, 'create') !== null, 'validate: data: cover rejected');
  eq(validatePostInput({ title: '' }, 'update') !== null, true, 'validate: empty title update rejected');
  eq(normalizeSeoScore(55.9), 55, 'seoScore: truncates to int');
  eq(normalizeSeoScore(101), 'invalid', 'seoScore: >100 invalid');
  eq(isSafePublicUrl('https://example.com/a.jpg'), true, 'safeUrl: https ok');
  eq(isSafePublicUrl('/storage/a.jpg'), true, 'safeUrl: root-relative ok');
  eq(isSafePublicUrl('javascript:alert(1)'), false, 'safeUrl: javascript rejected');

  // ---- server-side sanitization (P0-2) ----
  eq(sanitizePostContent('<p>ठीक <strong>है</strong></p><script>alert(1)</script>'), '<p>ठीक <strong>है</strong></p>', 'sanitize: script stripped, allowed tags kept');
  assert(!sanitizePostContent('<a href="javascript:alert(1)">x</a>').includes('javascript:'), 'sanitize: javascript href dropped');
  assert(sanitizePostContent('<a href="https://example.com">x</a>').includes('rel="noopener noreferrer"'), 'sanitize: links gain rel noopener');
  eq(sanitizePlainText('<b>hi</b> <script>x</script>'), 'hi', 'sanitize: plain text strips all tags');
  eq(sanitizePostContent(42 as never), '', 'sanitize: non-string content -> empty');

  // ---- tags normalization ----
  eq(JSON.stringify(normalizeTagNames([' Ayurveda ', 'yoga', 'AYURVEDA'])), JSON.stringify(['Ayurveda', 'yoga']), 'tags: trim + slug dedupe');
  eq(normalizeTagNames('yoga' as never), null, 'tags: non-array rejected');
  eq(normalizeTagNames(['x'.repeat(61)]), null, 'tags: overlong name rejected');
  eq(normalizeTagNames(Array.from({ length: 11 }, (_, i) => `t${i}`)), null, 'tags: >10 rejected');
  assert(validatePostInput({ title: 'ok', content: 'ok', tags: 'yoga' as never }, 'create') !== null, 'validate: bad tags rejected');

  // ---- RSS builder ----
  const rss = buildRssXml([
    { slug: 'aayurved-ke-labh', title: 'आयुर्वेद <लाभ>', excerpt: 'पूरा लेख', author_handle: 'jai', category_slug: 'ayurveda', published_at: '2026-01-02T00:00:00.000Z' },
  ]);
  assert(rss.includes('<rss version="2.0">'), 'rss: rss 2.0 root');
  assert(rss.includes('<title>आयुर्वेद &lt;लाभ&gt;</title>'), 'rss: title escaped');
  assert(rss.includes('<link>https://vartalekh.in/@jai/ayurveda/aayurved-ke-labh</link>'), 'rss: item link canonical');
  assert(rss.includes('<pubDate>Fri, 02 Jan 2026'), 'rss: pubDate from published_at');

  // ---- scheduled status mapping + preview gate ----
  eq(resolveCreateStatus('Scheduled', true), 'Scheduled', 'schedule: superadmin may schedule');
  eq(resolveCreateStatus('Scheduled', false), 'Pending Review', 'schedule: author held for review');
  eq(resolveUpdateStatus('Scheduled', 'Draft', false), 'Pending Review', 'schedule: author cannot self-schedule');
  eq(resolveUpdateStatus('Scheduled', 'Published', false), 'Pending Review', 'schedule: author live post stays gated');
  eq(resolveUpdateStatus('Published', 'Published', false), 'Published', 'schedule: live post status quo kept');
  eq(resolveUpdateStatus('Needs Clarification', 'Pending Review', false), undefined, 'clarification: author cannot set it (no-op)');
  eq(resolveUpdateStatus('Needs Clarification', 'Pending Review', true), 'Needs Clarification', 'clarification: superadmin may set it');
  eq(resolveCreateStatus('Needs Clarification', false), 'Pending Review', 'clarification: author create held at Pending Review');
  eq(resolveUpdateStatus('Published', 'Needs Clarification', false), 'Pending Review', 'clarification: resubmit maps back to Pending Review for re-review');
  eq(canViewPost({ status: 'Draft', visibility: 'public', author_id: UUID }, null, true), true, 'preview: valid preview token admits');
  eq(canViewPost({ status: 'Draft', visibility: 'public', author_id: UUID }, null), false, 'preview: draft hidden without token');

  // ---- AI auto-review fail-safe: no real provider in test env -> always
  // human queue ("review"), never a silent self-approve.
  const noProviderReview = await reviewContentWithAi({ kind: 'comment', text: 'बिल्कुल सामान्य टिप्पणी' });
  eq(noProviderReview.verdict, 'review', 'ai-review: deterministic-only env never self-approves');
  eq(noProviderReview.reason, 'ai_unavailable', 'ai-review: reason recorded for the audit log');

  // ---- AI auto-review throttle: an in-window request must be deferred
  // (coalesced), never dropped — dropping left resubmissions unreviewed.
  eq(planReview(1_000, 0), 'run', 'review-throttle: first request runs immediately');
  eq(planReview(30_000, 1_000), 'defer', 'review-throttle: burst inside the window is deferred, not dropped');
  eq(planReview(1_000 + REVIEW_THROTTLE_MS, 1_000), 'run', 'review-throttle: window expiry runs the trailing review');

  // ---- AI review failure routing: an outage is not the author's fault.
  eq(needsAuthorFix({ verdict: 'review', reason: 'ai_unavailable' }), false, 'ai-review: provider outage keeps the post in the human queue');
  eq(needsAuthorFix({ verdict: 'review', reason: 'ai_error' }), false, 'ai-review: provider error keeps the post in the human queue');
  eq(needsAuthorFix({ verdict: 'review', reason: 'ai_unparseable' }), false, 'ai-review: unparseable verdict keeps the post in the human queue');
  eq(needsAuthorFix({ verdict: 'review', reason: 'spam links found' }), true, 'ai-review: a real content flag goes back to the author');
  eq(needsAuthorFix({ verdict: 'approve', reason: '' }), false, 'ai-review: approved content needs no author fix');

  // ---- AI queue gate: the REAL frontend payload must reach the AI.
  // Regression: the gate required status === 'Published', but the write page
  // submits status 'Pending Review' for every non-admin author, so posts sat
  // in Pending Review with no AI pass at all.
  eq(
    shouldAutoReviewOnCreate(resolveCreateStatus('Pending Review', false), false),
    true,
    'ai-review gate: frontend submit (Pending Review) reaches the AI queue'
  );
  eq(
    shouldAutoReviewOnCreate(resolveCreateStatus('Published', false), false),
    true,
    'ai-review gate: author publish request (coerced to Pending Review) reaches the AI queue'
  );
  eq(
    shouldAutoReviewOnCreate(resolveCreateStatus('Pending Review', true), true),
    false,
    'ai-review gate: superadmin Pending Review stays with the human reviewer'
  );
  eq(
    shouldAutoReviewOnUpdate(resolveUpdateStatus('Pending Review', 'Needs Clarification', false), 'Needs Clarification', false),
    true,
    'ai-review gate: resubmission after Needs Clarification reaches the AI queue'
  );
  eq(
    shouldAutoReviewOnUpdate(resolveUpdateStatus('Pending Review', 'Pending Review', false), 'Pending Review', false),
    true,
    'ai-review gate: re-submitting a stuck Pending Review post reaches the AI queue'
  );
  eq(
    shouldAutoReviewOnUpdate(resolveUpdateStatus('Published', 'Published', false), 'Published', false),
    false,
    'ai-review gate: edits to a live post are not re-queued'
  );

  console.log(`\n=== VARTALEKH PURE UTILS SUITE: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run();

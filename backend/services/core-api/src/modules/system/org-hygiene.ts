/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Organization Hygiene — test-residue detection (Rule 16 §11.1, Rule 17 §3)
 *
 * The test suites create a real organization on every run, through
 * `POST /auth/register` with an `orgName` such as "Plivo Enterprise Org 1k2j3".
 * Nothing ever deleted them. This module is the single, auditable definition of
 * "this row looks like test residue", used by the one-off flagging script and
 * by the admin console filter.
 *
 * It never deletes anything. It only explains why a row looks like residue, so
 * a human can veto a false positive.
 */

export interface OrgCandidate {
  name: string;
  slug?: string | null;
  ownerEmails?: string[] | null;
  createdAt?: string | null;
}

/** Names the automated suites hand to `POST /auth/register`. */
const TEST_NAME_PATTERNS: Array<{ reason: string; re: RegExp }> = [
  { reason: 'name contains "test"', re: /\btest(ing)?\b/i },
  { reason: 'name follows the "<Module> Enterprise Org" test pattern', re: /\benterprise org\b/i },
  { reason: 'name follows the "<Module> 360 Org" test pattern', re: /\b360 org\b/i },
  { reason: 'name ends with a generated stamp (Org <token>)', re: /\borg\s+[a-z0-9]{5,}$/i },
  { reason: 'name is a mesh/suite fixture', re: /\bmesh enterprise\b/i },
  { reason: 'name is a demo fixture', re: /\b(demo|dummy|sample)\b/i },
];

/** Emails the suites use. A real client never signs up from these. */
const TEST_EMAIL_PATTERNS: Array<{ reason: string; re: RegExp }> = [
  { reason: 'owner email is an example domain', re: /@example\.(com|org|net)$/i },
  { reason: 'owner email is a test address', re: /^(test|qa|demo)[._-]?[^@]*@/i },
  { reason: 'owner email carries a +test tag', re: /\+test[^@]*@/i },
  { reason: 'owner email is on a test subdomain', re: /@[^@]*\.(test|localhost)$/i },
];

/** Every reason this row looks like test residue (empty = looks real). */
export function testResidueReasons(candidate: OrgCandidate): string[] {
  const reasons: string[] = [];
  const name = (candidate.name || '').trim();
  const slug = (candidate.slug || '').trim();

  for (const { reason, re } of TEST_NAME_PATTERNS) {
    if (re.test(name) || (slug && re.test(slug))) reasons.push(reason);
  }

  const emails = (candidate.ownerEmails || []).filter(Boolean);
  if (emails.length > 0 && emails.every((email) => TEST_EMAIL_PATTERNS.some(({ re }) => re.test(email)))) {
    reasons.push('every owner email is a test address');
  }

  return reasons;
}

export function looksLikeTestResidue(candidate: OrgCandidate): boolean {
  return testResidueReasons(candidate).length > 0;
}

/**
 * Test organizations must never be created on purpose. Callers use this to
 * decide whether to record `created_via = 'TEST'` instead of the real origin.
 */
export function isTestEnvironment(): boolean {
  return process.env.NODE_ENV === 'test' || process.env.USE_REAL_DB === 'false';
}

/** Origin labels written to `organizations.created_via` (migration 0045). */
export type OrgCreatedVia = 'ADMIN' | 'REGISTER' | 'SELF_SERVICE' | 'SEED' | 'TEST';

export function originForTestAwareness(intended: OrgCreatedVia): OrgCreatedVia {
  return isTestEnvironment() ? 'TEST' : intended;
}

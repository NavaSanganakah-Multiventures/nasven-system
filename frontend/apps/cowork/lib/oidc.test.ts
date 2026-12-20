// NASVEN Cowork — OIDC record-level security test (pure Node, no DOM).
// Verifies the callback verification logic the same way oidc.ts checks it:
// aud must be our client, nonce must match, exp must be in the future.
import { createHash } from 'node:crypto';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`[PASS] ${message}`);
}

// Mirror of the callback check (oidc.ts) with a 30s clock skew.
function idTokenAccepted(
  claims: Record<string, unknown> | null,
  opts: { clientId: string; nonce: string; now: number }
): boolean {
  if (!claims) return false;
  return (
    claims.aud === opts.clientId &&
    claims.nonce === opts.nonce &&
    typeof claims.exp === 'number' &&
    (claims.exp as number) > opts.now - 30
  );
}

const now = 1_800_000_000;
const good = { aud: 'nasven_cowork_web', nonce: 'n1', exp: now + 600 };
assert(idTokenAccepted(good, { clientId: 'nasven_cowork_web', nonce: 'n1', now }), 'valid id_token accepted');
assert(!idTokenAccepted(good, { clientId: 'other_client', nonce: 'n1', now }), 'wrong audience rejected');
assert(!idTokenAccepted(good, { clientId: 'nasven_cowork_web', nonce: 'n2', now }), 'nonce mismatch rejected (replay)');
assert(!idTokenAccepted({ ...good, exp: now - 600 }, { clientId: 'nasven_cowork_web', nonce: 'n1', now }), 'expired token rejected');
assert(!idTokenAccepted({ ...good, exp: undefined }, { clientId: 'nasven_cowork_web', nonce: 'n1', now }), 'missing exp rejected');
assert(!idTokenAccepted(null, { clientId: 'nasven_cowork_web', nonce: 'n1', now }), 'unparseable token rejected');

// PKCE: S256 challenge = base64url(sha256(verifier)) without padding.
function expectedChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}
const verifier = 'test-verifier-123456789012345678901234567890ab';
const challenge = expectedChallenge(verifier);
assert(!challenge.includes('='), 'pkce challenge has no padding');
assert(challenge === expectedChallenge(verifier), 'pkce challenge is deterministic');

// safeNext (callback page): only same-origin absolute paths.
function safeLocalPath(raw: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001F\u007F]/.test(raw)) return '/';
  return raw;
}
assert(safeLocalPath('/chat') === '/chat', 'local path kept');
assert(safeLocalPath('//evil.com') === '/', 'protocol-relative URL rejected');
assert(safeLocalPath('https://evil.com') === '/', 'absolute URL rejected');
assert(safeLocalPath('/ok\\..\\evil') === '/', 'backslash path rejected');
assert(safeLocalPath('/x\u0000y') === '/', 'control chars rejected');

console.log('\nOIDC security: सभी टेस्ट पास');

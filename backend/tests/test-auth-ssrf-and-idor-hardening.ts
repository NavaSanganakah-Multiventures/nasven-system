/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Security regression tests for IDORs, RBAC escalation, AI model injection,
 * and notifications UUID fallback.
 *
 * Run: npx tsx backend/tests/test-auth-ssrf-and-idor-hardening.ts
 */

import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { AuthController } from '../services/core-api/src/modules/auth/auth.controller';
import { OrgModulesController } from '../services/core-api/src/modules/auth/org-modules.controller';
import { InstitutionalPolicyController } from '../services/core-api/src/modules/auth/institutional-policy.controller';
import { GeminiAdapter } from '../services/core-api/src/modules/ai/adapters/gemini.adapter';
import { CloudflareAiAdapter } from '../services/core-api/src/modules/ai/adapters/cloudflare.adapter';

async function main() {
  let passed = 0;

  // 1. ADMIN cannot grant OWNER role via createMember
  const authApp = new Hono();
  authApp.use('*', async (c, next) => {
    c.set('user' as never, { userId: 'u_admin', orgId: 'org_1', role: 'ADMIN', isSuperAdmin: false } as never);
    c.set('orgId' as never, 'org_1' as never);
    await next();
  });
  authApp.post('/users', AuthController.createMember);

  const escalateRes = await authApp.request('/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'new@nasven.com', fullName: 'New User', role: 'OWNER' }),
  });
  assert.equal(escalateRes.status, 403);
  console.log('[PASS] Non-OWNER ADMIN blocked from creating OWNER member (403)');
  passed++;

  // 2. OrgModulesController ignores caller-supplied query orgId for non-superadmin
  const { OrgModulesService } = await import(
    '../services/core-api/src/modules/auth/org-modules.service.ts'
  );
  const origGetOrgModules = OrgModulesService.getOrgModules;
  let seenOrgId = '';
  OrgModulesService.getOrgModules = async (orgId: string) => {
    seenOrgId = orgId;
    return { orgId, enabledModules: [] } as any;
  };
  try {
    const modApp = new Hono();
    modApp.use('*', async (c, next) => {
      c.set('user' as never, { userId: 'u1', orgId: 'org_own', role: 'OWNER', isSuperAdmin: false } as never);
      c.set('orgId' as never, 'org_own' as never);
      await next();
    });
    modApp.get('/org-modules', OrgModulesController.getModules);
    const modRes = await modApp.request('/org-modules?orgId=org_victim');
    assert.equal(modRes.status, 200);
    assert.equal(seenOrgId, 'org_own');
    console.log('[PASS] OrgModulesController ignores query orgId override for non-superadmin');
    passed++;
  } finally {
    OrgModulesService.getOrgModules = origGetOrgModules;
  }

  // Internal service errors must not become client-visible module responses.
  const origUpdateOrgModules = OrgModulesService.updateOrgModules;
  const failApp = new Hono();
  failApp.use('*', async (c, next) => {
    c.set('user' as never, { userId: 'u1', orgId: 'org_own', role: 'OWNER', isSuperAdmin: false } as never);
    c.set('orgId' as never, 'org_own' as never);
    await next();
  });
  failApp.get('/org-modules', OrgModulesController.getModules);
  failApp.put('/org-modules', OrgModulesController.updateModules);
  OrgModulesService.getOrgModules = async () => { throw new Error('internal-database-detail'); };
  OrgModulesService.updateOrgModules = async () => { throw new Error('internal-database-detail'); };
  try {
    for (const [method, code] of [['GET', 'MODULES_FETCH_FAILED'], ['PUT', 'MODULES_UPDATE_FAILED']] as const) {
      const res = await failApp.request('/org-modules', method === 'PUT' ? {
        method, headers: { 'Content-Type': 'application/json' }, body: '{"enabledModules":["astrology"]}',
      } : { method });
      const text = await res.text();
      assert.equal(res.status, 500);
      assert.equal(JSON.parse(text).error.code, code);
      assert.ok(!text.includes('internal-database-detail'));
      passed++;
    }
    const badJson = await failApp.request('/org-modules', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{' });
    assert.equal(badJson.status, 400);
    passed++;
    for (const enabledModules of [[], ['unknown'], [42]]) {
      const res = await failApp.request('/org-modules', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabledModules }),
      });
      assert.equal(res.status, 400);
      assert.equal((await res.json()).error.code, 'INVALID_INPUT');
      passed++;
    }
  } finally {
    OrgModulesService.getOrgModules = origGetOrgModules;
    OrgModulesService.updateOrgModules = origUpdateOrgModules;
  }

  // 3. InstitutionalPolicyController ignores cross-tenant orgId/userId query params for students
  const { InstitutionalPolicyService } = await import(
    '../services/core-api/src/modules/auth/institutional-policy.service.ts'
  );
  const origCheck = InstitutionalPolicyService.checkEnrollmentEligibility;
  let seenPair = { u: '', o: '' };
  InstitutionalPolicyService.checkEnrollmentEligibility = async (u: string, o: string) => {
    seenPair = { u, o };
    return { eligible: true } as any;
  };
  try {
    const polApp = new Hono();
    polApp.use('*', async (c, next) => {
      c.set('user' as never, { userId: 'u_student', orgId: 'org_own', role: 'STUDENT', isSuperAdmin: false } as never);
      c.set('orgId' as never, 'org_own' as never);
      await next();
    });
    polApp.get('/eligibility', InstitutionalPolicyController.checkEligibility);
    const polRes = await polApp.request('/eligibility?orgId=org_victim&userId=u_victim');
    assert.equal(polRes.status, 200);
    assert.deepEqual(seenPair, { u: 'u_student', o: 'org_own' });
    console.log('[PASS] InstitutionalPolicyController enforces caller userId/orgId for non-admins');
    passed++;
  } finally {
    InstitutionalPolicyService.checkEnrollmentEligibility = origCheck;
  }

  // 4. AI Adapters reject malicious model path injection
  process.env.GEMINI_API_KEY = 'dummy_key';
  const gemini = new GeminiAdapter();
  await assert.rejects(
    () => gemini.generateText({ prompt: 'hi', model: '../v1/other?x=1' }),
    /Invalid Gemini model/i
  );
  console.log('[PASS] GeminiAdapter rejects malicious model identifier');
  passed++;

  process.env.CLOUDFLARE_ACCOUNT_ID = 'acc_1';
  process.env.CLOUDFLARE_API_TOKEN = 'tok_1';
  const cf = new CloudflareAiAdapter();
  await assert.rejects(
    () => cf.generateText({ prompt: 'hi', model: '@cf/../../secrets' }),
    /Invalid Cloudflare AI model/i
  );
  console.log('[PASS] CloudflareAiAdapter rejects path traversal in model identifier');
  passed++;

  console.log(`\n${passed} passed, 0 failed`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

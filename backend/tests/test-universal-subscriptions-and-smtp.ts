/**
 * Integration Test: Universal Subscriptions & Dual-Zone SMTP Engine
 * Verifies Dynamic Plan Management, Tenant Entitlements, Feature Gating (403),
 * Plan Upgrades with Invoices/Receipts, and AES-256 Encrypted Custom SMTP Settings.
 */
export {};

const BASE_URL = 'http://127.0.0.1:3000/api/v1';

async function runSubscriptionAndSmtpTests() {
  console.log('\n================================================================');
  console.log('--- NASVEN UNIVERSAL SUBSCRIPTIONS & DUAL-ZONE SMTP TEST SUITE ---');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName} - ${detail || 'Assertion failed'}`);
      failed++;
    }
  }

  // 1. Public Plans Discovery
  console.log('1. Public Plans Discovery...');
  const plansRes = await fetch(`${BASE_URL}/subscriptions/plans`);
  const plansData = await plansRes.json();
  assert(plansData.success && Array.isArray(plansData.data.plans), 'Fetched public plans list');
  assert(plansData.data.plans.length >= 6, 'Found the six-plan Vedic catalog');
  const publicSlugs = plansData.data.plans.map((p: any) => p.slug);
  assert(
    publicSlugs.includes('vedic-community-free') &&
      publicSlugs.includes('jyotish-pro') &&
      publicSlugs.includes('vedic-master-suite'),
    'Vedic plan slugs are publicly listed'
  );

  // 2. Superadmin Authentication
  console.log('\n2. Superadmin Authentication...');
  const loginRes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dheetantra@nasven.com', password: process.env.CI_ADMIN_PASSWORD || '' }),
  });
  const loginData = await loginRes.json();
  if (!loginData.success) {
    console.error('Superadmin login response:', loginRes.status, JSON.stringify(loginData));
  }
  assert(loginData.success && loginData.data?.tokens?.accessToken, 'Superadmin logged in');
  const superadminToken = loginData.data?.tokens?.accessToken;

  // 3. Superadmin Dynamic Plan Creation
  console.log('\n3. Superadmin Dynamic Plan Creation...');
  const uniqueCode = `custom-plan-${Date.now()}`;
  const createPlanRes = await fetch(`${BASE_URL}/subscriptions/admin/plans`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${superadminToken}`,
    },
    body: JSON.stringify({
      planName: 'Dynamic Vedic University Tier',
      planCode: uniqueCode,
      moduleScope: 'VEDIC_OS',
      billingCycle: 'YEARLY',
      price: 9999.0,
      currency: 'INR',
      features: ['vedic_os_access', 'custom_smtp_server'],
      quotas: { max_students: -1, max_courses: -1, storage_mb: 50000 },
    }),
  });
  const createPlanData = await createPlanRes.json();
  assert(createPlanData.success && createPlanData.data?.id, 'Superadmin dynamically created new plan');
  const dynamicPlanId = createPlanData.data?.id;

  // 4. Update Dynamic Plan
  console.log('\n4. Updating Dynamic Plan Details...');
  const updatePlanRes = await fetch(`${BASE_URL}/subscriptions/admin/plans/${dynamicPlanId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${superadminToken}`,
    },
    body: JSON.stringify({
      price: 8999.0,
      features: ['vedic_os_access', 'custom_smtp_server', 'all_modules_access'],
    }),
  });
  const updatePlanData = await updatePlanRes.json();
  assert(updatePlanData.success && Number(updatePlanData.data?.price) === 8999, 'Dynamically updated plan price and features');

  // 5. Tenant Entitlements Verification (Master Org)
  console.log('\n5. Checking Master Org Entitlements...');
  const entitlementsRes = await fetch(`${BASE_URL}/subscriptions/my-entitlements`, {
    headers: { Authorization: `Bearer ${superadminToken}` },
  });
  const entitlementsData = await entitlementsRes.json();
  assert(entitlementsData.success, 'Fetched tenant entitlements');
  assert(
    entitlementsData.data?.effectiveFeatures?.includes('custom_smtp_server'),
    'Master Org holds custom_smtp_server entitlement'
  );
  assert(
    typeof entitlementsData.data?.quotas?.users?.used === 'number' &&
      entitlementsData.data?.quotas?.students?.retired === true &&
      entitlementsData.data?.quotas?.courses?.retired === true,
    'Entitlements report Core user quota; retiring LMS quotas are unlimited shims'
  );

  // 6. Test Feature Gating on Free Organization
  console.log('\n6. Testing Feature Gating (Free Org vs Enterprise Feature)...');
  const testFreeEmail = `freetenant_${Date.now()}@navasanganakah.com`;
  const registerFreeRes = await fetch(`${BASE_URL}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testFreeEmail,
      password: 'StrongPassword@2026',
      fullName: 'Free Plan Principal',
      orgName: 'Rural Free Gurukul',
    }),
  });
  const registerFreeData = await registerFreeRes.json();
  assert(
    registerFreeData.success && registerFreeData.data?.requiresEmailVerification === true,
    'Created test Free Organization (verification pending)'
  );

  const freeVerifyRes = await fetch(`${BASE_URL}/auth/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testFreeEmail, otp: registerFreeData.data?.devOtp }),
  });
  assert(freeVerifyRes.status === 200, 'Verified test Free Organization email');

  const freeLoginRes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testFreeEmail, password: 'StrongPassword@2026' }),
  });
  const freeLoginData = await freeLoginRes.json();
  assert(freeLoginData.success && freeLoginData.data?.tokens?.accessToken, 'Free Organization owner logged in');
  const freeToken = freeLoginData.data?.tokens?.accessToken;
  const freeOrgId = freeLoginData.data?.user?.orgId || freeLoginData.data?.activeOrgId;

  // 6b. New SaaS lifecycle: self-signed-up orgs start PENDING and paid
  //     subscriptions require superadmin verification.
  console.log('\n6b. Superadmin verifies the free org (SaaS lifecycle)...');
  const freeOrgVerifyRes = await fetch(`${BASE_URL}/system/tenants/${freeOrgId}/verify`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${superadminToken}` },
  });
  const freeOrgVerifyData = await freeOrgVerifyRes.json();
  assert(freeOrgVerifyData.success, 'Superadmin verified the free org (VERIFIED)');

  // Attempt to save custom SMTP on Free Org (Feature Gated) -> Must fail with 403 UPGRADE_REQUIRED
  const freeSmtpAttempt = await fetch(`${BASE_URL}/settings/smtp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${freeToken}`,
    },
    body: JSON.stringify({
      smtpHost: 'smtp.freemail.org',
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: 'info@freemail.org',
      smtpPass: 'secret123',
      fromEmail: 'info@freemail.org',
      fromName: 'Free Org',
    }),
  });
  const freeSmtpData = await freeSmtpAttempt.json();
  assert(
    freeSmtpAttempt.status === 403 && freeSmtpData.error?.code === 'UPGRADE_REQUIRED',
    'FeatureGate successfully blocked Free Org from custom SMTP (403 UPGRADE_REQUIRED)'
  );

  // 7. Reject unpaid self-subscription, then upgrade Free Org via Superadmin assignment
  console.log('\n7. Rejecting unpaid self-subscribe & upgrading Free Org via Superadmin...');
  const unpaidUpgradeRes = await fetch(`${BASE_URL}/subscriptions/subscribe`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${freeToken}`,
    },
    body: JSON.stringify({
      planId: 'plan_vedic_os_enterprise',
      billingCycle: 'MONTHLY',
    }),
  });
  const unpaidUpgradeData = await unpaidUpgradeRes.json();
  assert(
    unpaidUpgradeRes.status === 402 && unpaidUpgradeData.error?.code === 'PAYMENT_REQUIRED',
    'Blocked unverified paid-plan self-subscription (402 PAYMENT_REQUIRED)'
  );

  const upgradeRes = await fetch(`${BASE_URL}/subscriptions/admin/subscriptions/assign`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${superadminToken}`,
    },
    body: JSON.stringify({
      orgId: freeOrgId,
      planId: 'plan_vedic_os_enterprise',
      billingCycle: 'MONTHLY',
    }),
  });
  const upgradeData = await upgradeRes.json();
  assert(
    upgradeRes.status === 200 && upgradeData.success && upgradeData.data?.id,
    'Successfully upgraded tenant to Vedic OS Enterprise tier via Superadmin assignment'
  );

  // 8. Custom SMTP Configuration on Enterprise Tenant
  console.log('\n8. Configuring Custom SMTP on Upgraded Tenant...');
  const enterpriseSmtpRes = await fetch(`${BASE_URL}/settings/smtp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${freeToken}`,
    },
    body: JSON.stringify({
      smtpHost: 'smtp.institution.edu',
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: 'admissions@institution.edu',
      smtpPass: 'EnterpriseSmtpPass@2026',
      fromEmail: 'admissions@institution.edu',
      fromName: 'Shri Sharda Gurukul Admissions Office',
    }),
  });
  const enterpriseSmtpData = await enterpriseSmtpRes.json();
  assert(
    enterpriseSmtpRes.status === 201 && enterpriseSmtpData.success,
    'Configured tenant custom SMTP with AES-256-GCM encryption'
  );
  assert(!enterpriseSmtpData.data?.smtp_pass, 'Password omitted/masked from API response');

  // 9. Read Custom SMTP Settings
  console.log('\n9. Fetching Saved Custom SMTP Settings...');
  const getSmtpRes = await fetch(`${BASE_URL}/settings/smtp`, {
    headers: { Authorization: `Bearer ${freeToken}` },
  });
  const getSmtpData = await getSmtpRes.json();
  assert(
    getSmtpData.success && getSmtpData.data?.hasCustomSmtp && getSmtpData.data?.smtpHost === 'smtp.institution.edu',
    'Retrieved custom SMTP settings cleanly'
  );

  // 10. SMTP Test Connection Endpoint
  console.log('\n10. Testing SMTP Diagnostic Ping...');
  const testPingRes = await fetch(`${BASE_URL}/settings/smtp/test`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${freeToken}`,
    },
    body: JSON.stringify({ targetEmail: 'principal@institution.edu' }),
  });
  const testPingData = await testPingRes.json();
  assert(testPingRes.status === 200 && testPingData.success, 'SMTP test diagnostic execution accepted');

  // 11. Cleanup Dynamic Plan
  console.log('\n11. Cleaning Up Dynamic Plan...');
  const deletePlanRes = await fetch(`${BASE_URL}/subscriptions/admin/plans/${dynamicPlanId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${superadminToken}` },
  });
  const deletePlanData = await deletePlanRes.json();
  assert(deletePlanData.success, 'Superadmin deactivated dynamic plan');

  // Summary
  console.log('\n================================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runSubscriptionAndSmtpTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});

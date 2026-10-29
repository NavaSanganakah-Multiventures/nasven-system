/**
 * Integration Test: School Scholar Register (दाखिल-खारिज पंजी) & TC Engine
 * Verifies Statutory UDISE+ Registration, Character/Bonafide Certificates,
 * Transfer Certificate (TC) Issuance, and Public Anti-Fraud QR Verification.
 */
export {};

const BASE_URL = 'http://127.0.0.1:3000/api/v1';

async function runTest() {
  console.log('\n================================================================');
  console.log('--- NASVEN SCHOOL ERP: SCHOLAR REGISTER & TC INTEGRATION SUITE ---');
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

  // 1. Admin Login
  console.log('1. Admin Authentication...');
  const loginRes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dheetantra@nasven.com', password: 'Nasven@2026Secure' }),
  });
  const loginData = await loginRes.json();
  assert(loginData.success && loginData.data.tokens.accessToken, 'Admin logged in');
  const token = loginData.data.tokens.accessToken;

  // 2. Register Scholar into Scholar Register (दाखिल-खारिज पंजी)
  console.log('\n2. Registering Scholar into Scholar Register (SR Master)...');
  const scholarPayload = {
    firstName: 'Devendra',
    lastName: 'Shukla',
    fatherName: 'Pt. Ramsevak Shukla',
    fatherOccupation: 'Adhyapak / Vedic Scholar',
    motherName: 'Smt. Shanti Devi',
    motherOccupation: 'Homemaker',
    dateOfBirth: '2010-06-15',
    dobInWords: 'Fifteen June Two Thousand Ten',
    gender: 'MALE',
    category: 'GENERAL',
    religion: 'Hindu',
    nationality: 'Indian',
    admissionClass: 'Class 9',
    currentClass: 'Class 9',
    udisePenNumber: 'PEN20260987654',
    samagraId: '109876543',
    familyId: '87654321',
    aadharNumber: '432187650987',
    contactPhone: '+919876511223',
    localAddress: 'Ward No 2, Gindorhat, Biaora, Rajgarh, MP',
    permanentAddress: 'Ward No 2, Gindorhat, Biaora, Rajgarh, MP',
  };

  const regRes = await fetch(`${BASE_URL}/lms/school/scholars`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(scholarPayload),
  });
  const regData = await regRes.json();
  assert(regData.success && regData.data.scholarId, 'Scholar registered into statutory registry');
  const scholarId = regData.data.scholarId;
  const scholarNumber = regData.data.scholar_number;
  console.log(`   Assigned Scholar Number: ${scholarNumber}`);

  // 3. Search / List Scholars
  console.log('\n3. Searching Scholar Records...');
  const listRes = await fetch(`${BASE_URL}/lms/school/scholars?search=Devendra`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listData = await listRes.json();
  assert(
    listData.success && listData.data.scholars.some((s: any) => s.scholar_id === scholarId),
    'Scholar found in search by first name'
  );

  // 4. Get Scholar Complete Dossier
  console.log('\n4. Fetching Scholar Dossier...');
  const dossierRes = await fetch(`${BASE_URL}/lms/school/scholars/${scholarId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const dossierData = await dossierRes.json();
  assert(
    dossierData.success && dossierData.data.samagra_id === '109876543',
    'Scholar dossier fetched with statutory UDISE and Samagra details'
  );

  // 5. Update Scholar Record
  console.log('\n5. Updating Scholar Record...');
  const updateRes = await fetch(`${BASE_URL}/lms/school/scholars/${scholarId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ currentClass: 'Class 10', contactPhone: '+919876599887' }),
  });
  const updateData = await updateRes.json();
  assert(updateData.success && updateData.data.current_class === 'Class 10', 'Scholar record updated');

  // 6. Issue Character Certificate
  console.log('\n6. Issuing Character Certificate...');
  const charCertRes = await fetch(`${BASE_URL}/lms/school/certificates`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      scholarId: scholarId,
      certificateType: 'CHARACTER',
      purpose: 'State Sanskrit Board Olympiad Entry',
    }),
  });
  const charCertData = await charCertRes.json();
  assert(charCertData.success && charCertData.data.verification_hash, 'Character Certificate issued with SHA-256 hash');

  // 7. Issue Bonafide Certificate
  console.log('\n7. Issuing Bonafide Certificate...');
  const bonafideRes = await fetch(`${BASE_URL}/lms/school/certificates`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      scholarId: scholarId,
      certificateType: 'BONAFIDE',
      purpose: 'Government Merit Scholarship Application',
    }),
  });
  const bonafideData = await bonafideRes.json();
  assert(bonafideData.success && bonafideData.data.certificateId, 'Bonafide Certificate issued');

  // 8. List Scholar Certificates
  console.log('\n8. Querying Issued Certificates...');
  const certsListRes = await fetch(`${BASE_URL}/lms/school/certificates?scholar_id=${scholarId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const certsListData = await certsListRes.json();
  assert(certsListData.success && certsListData.data.total >= 2, 'Listed all issued certificates for scholar');

  // 9. Dues Protection: Attempt TC Issuance with Pending Dues
  console.log('\n9. Financial Dues Guard: Attempt TC with Pending Dues...');
  const blockedTcRes = await fetch(`${BASE_URL}/lms/school/tc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      scholarId: scholarId,
      reasonForLeaving: 'Higher Education Relocation',
      isDuesCleared: false,
    }),
  });
  assert(blockedTcRes.status === 400, 'TC issuance rejected when financial dues are pending (HTTP 400)');

  // 10. Issue Transfer Certificate (TC)
  console.log('\n10. Issuing Official Transfer Certificate (TC)...');
  const tcRes = await fetch(`${BASE_URL}/lms/school/tc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      scholarId: scholarId,
      reasonForLeaving: 'Admitted to Higher Gurukul Research Academy',
      lastClassStudied: 'Class 10',
      lastExamStatus: 'PASSED',
      isDuesCleared: true,
      totalWorkingDays: 220,
      totalPresentDays: 215,
      conductAndCharacter: 'Exemplary',
      generalRemarks: 'Passed with First Class Honours in Vedic Mathematics and Shastras',
    }),
  });
  const tcData = await tcRes.json();
  assert(tcData.success && tcData.data.tcId, 'Transfer Certificate officially issued');
  const tcId = tcData.data.tcId;
  const tcNumber = tcData.data.tc_number;
  console.log(`   Issued TC Number: ${tcNumber}`);

  // 11. Verify Scholar Status Automatically Transitioned to TC_ISSUED
  const postTcScholarRes = await fetch(`${BASE_URL}/lms/school/scholars/${scholarId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const postTcScholarData = await postTcScholarRes.json();
  assert(
    postTcScholarData.success && postTcScholarData.data.status === 'TC_ISSUED',
    'Scholar status automatically updated to TC_ISSUED in statutory registry'
  );

  // 12. Fetch TC Details
  console.log('\n11. Fetching TC Record...');
  const getTcRes = await fetch(`${BASE_URL}/lms/school/tc/${tcId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const getTcData = await getTcRes.json();
  assert(getTcData.success && getTcData.data.tc_number === tcNumber, 'TC details fetched with student details');

  // 13. Public Anti-Fraud QR Verification (No Authentication Header)
  console.log('\n12. Public Anti-Fraud QR Verification (Zero-Auth)...');
  const verifyRes = await fetch(`${BASE_URL}/lms/school/tc/verify/${encodeURIComponent(tcNumber)}`);
  const verifyData = await verifyRes.json();
  assert(
    verifyData.success && verifyData.valid === true && verifyData.data.status === 'ISSUED',
    'Public QR verification successfully validated authentic TC record'
  );

  console.log('\n================================================================');
  console.log(`FINAL RESULT: TOTAL PASSED: ${passed} | TOTAL FAILED: ${failed}`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTest().catch((err) => {
  console.error('Test Suite encountered an error:', err);
  process.exit(1);
});

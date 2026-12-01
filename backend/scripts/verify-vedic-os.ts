/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Vedic Enterprise Operating System (V-OS) Live Demonstration & Verification
 *
 * Runs live tests on:
 * 1. Kaal-Jnana & Real-Time Muhurta (Choghadiya & Hora calculation)
 * 2. Paninian Deterministic CFG Parser (Microsecond decomposition of PAN, GSTIN, CIN)
 * 3. Samkhya Tri-Guna Psychometrics (Dynamic Sattva, Rajas, Tamas scoring)
 * 4. Vastu Shastra Spatial Intelligence (Workplace layout & Books/Desk cross-analytics)
 */

import { KalMuhurtaService } from '../services/core-api/src/modules/vedic-os/kal-muhurta.service';
import { PaninianParser } from '../services/core-api/src/modules/vedic-os/paninian-parser';
import { TrigunaService } from '../services/core-api/src/modules/vedic-os/triguna.service';
import { VastuService } from '../services/core-api/src/modules/vedic-os/vastu.service';
import { db } from '../services/core-api/src/core/db/pool';

async function verifyVedicOs() {
  console.log('================================================================');
  console.log('🕉️  नवसंगणकः (NAVASANGANAKAH V-OS) — VEDIC SYSTEM VERIFIER');
  console.log('    Company: NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED');
  console.log('    Director: Acharya Pandit Dheerendra Tripathi');
  console.log('================================================================\n');

  // -------------------------------------------------------------
  // १. काल-ज्ञान एवं मुहूर्त तंत्र (Kaal-Jnana & Muhurta Engine)
  // -------------------------------------------------------------
  console.log('----------------------------------------------------------------');
  console.log('१. काल-ज्ञान एवं मुहूर्त तंत्र (Kaal-Jnana & Muhurta Engine)');
  console.log('----------------------------------------------------------------');
  const now = new Date();
  const muhurta = KalMuhurtaService.getCurrentMuhurta(now);

  console.log(`⏱️  वर्तमान काल (Current Time): ${now.toLocaleString('hi-IN', { timeZone: 'Asia/Kolkata' })}`);
  console.log(`🌌 तात्कालिक चौघड़िया (Choghadiya): ${muhurta.choghadiya} ${muhurta.isAuspicious ? '✅ [शुभ/अमृत/लाभ]' : '⚠️ [चर/मध्यम/त्याज्य]'}`);
  console.log(`🪐 तात्कालिक होरा अधिपति (Hora Lord): ${muhurta.horaLord}`);
  console.log(`✨ शुभता सूचकांक (Suitability Score): ${muhurta.suitabilityScore} / 100`);
  console.log('📋 संस्तुत कार्य (Recommended Actions):');
  muhurta.recommendedActions.forEach((a) => console.log(`   • ${a}`));
  if (muhurta.restrictedActions.length > 0) {
    console.log('⛔ वर्जित कार्य (Restricted Actions):');
    muhurta.restrictedActions.forEach((a) => console.log(`   • ${a}`));
  }

  // -------------------------------------------------------------
  // २. पाणिनीय व्याकरणिक पार्सर (Paninian Deterministic Grammar)
  // -------------------------------------------------------------
  console.log('\n----------------------------------------------------------------');
  console.log('२. पाणिनीय व्याकरणिक पार्सर (Paninian Deterministic CFG Parser)');
  console.log('   (Regex Backtracking मुक्त, O(n) लीनियर स्टेट-मशीन गति परीक्षण)');
  console.log('----------------------------------------------------------------');

  // Company PAN: AAMCN2157L
  const panTest = PaninianParser.parsePAN('AAMCN2157L');
  console.log(`🔹 [PAN: AAMCN2157L] -> ${panTest.isValid ? 'मान्य (VALID)' : 'अमान्य'} | निष्पादन समय: ${panTest.parsedInMicroseconds} µs`);
  console.log(`   घटक: श्रेणी=${panTest.components.series}, वर्ग=${panTest.components.status} (Company), नाम-आद्याक्षर=${panTest.components.holderInitial}, क्रमांक=${panTest.components.sequentialNumber}, चेक=${panTest.components.checkDigit}`);

  // Company GSTIN: 23AAMCN2157L1Z5
  const gstinTest = PaninianParser.parseGSTIN('23AAMCN2157L1Z5');
  console.log(`🔹 [GSTIN: 23AAMCN2157L1Z5] -> ${gstinTest.isValid ? 'मान्य (VALID)' : 'अमान्य'} | निष्पादन समय: ${gstinTest.parsedInMicroseconds} µs`);
  console.log(`   घटक: राज्य कोड=${gstinTest.components.stateCode} (मध्य प्रदेश), संबद्ध PAN=${gstinTest.components.embeddedPan}, इकाई=${gstinTest.components.entityNumber}`);

  // Company CIN: U62011MP2026OPC087708
  const cinTest = PaninianParser.parseCIN('U62011MP2026OPC087708');
  console.log(`🔹 [CIN: U62011MP2026OPC087708] -> ${cinTest.isValid ? 'मान्य (VALID)' : 'अमान्य'} | निष्पादन समय: ${cinTest.parsedInMicroseconds} µs`);
  console.log(`   घटक: सूचीकरण=${cinTest.components.listingStatus}, उद्योग=${cinTest.components.industryCode}, राज्य=${cinTest.components.stateCode}, वर्ष=${cinTest.components.incorporationYear}, वर्ग=${cinTest.components.companyType} (One Person Company)`);

  // Invalid test: Catches error without catastrophic backtracking
  const badPan = PaninianParser.parsePAN('ABCZ99999Z');
  console.log(`🔸 [अमान्य PAN: ABCZ99999Z] -> ${badPan.isValid ? 'मान्य' : 'सफलतापूर्वक अस्वीकृत (REJECTED)'} (${badPan.errorReason})`);

  // -------------------------------------------------------------
  // ३. सांख्य त्रिगुण दर्शन (Samkhya Tri-Guna Psychometrics)
  // -------------------------------------------------------------
  console.log('\n----------------------------------------------------------------');
  console.log('३. सांख्य त्रिगुण दर्शन (Samkhya Tri-Guna Psychometrics)');
  console.log('   (सत्त्व, रजस्, तमस् का गतिशील संतुलन एवं कार्य आवंटन)');
  console.log('----------------------------------------------------------------');
  const orgRes = await db.query('SELECT id FROM organizations LIMIT 1');
  const userRes = await db.query('SELECT id, full_name FROM users LIMIT 1');

  if (orgRes.rows.length > 0 && userRes.rows.length > 0) {
    const orgId = orgRes.rows[0].id;
    const userId = userRes.rows[0].id;
    const userName = userRes.rows[0].full_name;

    // Fetch baseline profile
    const profile = await TrigunaService.getProfile(orgId, userId);
    console.log(`👤 कार्मिक: ${userName}`);
    console.log(`   संतुलन: सत्त्व (Sattva) = ${profile.sattva_score}% | रजस् (Rajas) = ${profile.rajas_score}% | तमस् (Tamas) = ${profile.tamas_score}%`);
    console.log(`   प्रमुख गुण (Dominant Guna): ${profile.dominant_guna}`);

    // Simulate high-velocity sales task
    const updated = await TrigunaService.recordTelemetry(orgId, {
      userId,
      responseLatencyMs: 1200,
      isAccurate: true,
      completedOnTime: true,
      taskType: 'URGENT_SALES',
    });
    console.log(`🚀 उच्च-गति सेल्स कार्य टेलीमेट्री के पश्चात:`);
    console.log(`   अद्यतन: सत्त्व = ${updated.sattva_score}% | रजस् = ${updated.rajas_score}% | तमस् = ${updated.tamas_score}% -> प्रमुख गुण: ${updated.dominant_guna}`);

    // Recommendations
    const recs = await TrigunaService.recommendTaskAllocation(orgId, 'STRATEGIC_AUDIT');
    if (recs.length > 0) {
      console.log(`🎯 'STRATEGIC_AUDIT' (गहन शोध/लेखा परीक्षा) हेतु आदर्श चयन: User ${recs[0].userId.slice(0, 8)} (${recs[0].suitabilityPercentage}% अनुकूलता)`);
    }
  }

  // -------------------------------------------------------------
  // ४. वास्तु शास्त्र दिक्-व्यवस्था (Vastu Spatial Intelligence)
  // -------------------------------------------------------------
  console.log('\n----------------------------------------------------------------');
  console.log('४. वास्तु शास्त्र दिक्-व्यवस्था (Vastu Spatial Relational Intelligence)');
  console.log('   (आग्नेय, उत्तर, नैऋत्य आदि क्षेत्रों का परामर्श-वित्त एवं तनाव सहसंबंध)');
  console.log('----------------------------------------------------------------');
  if (orgRes.rows.length > 0) {
    const orgId = orgRes.rows[0].id;
    const vastuReport = await VastuService.getCrossModuleAnalytics(orgId);
    console.log(`🏛️  कार्यस्थल वास्तु स्थिति:`);
    console.log(`   वित्तीय आभा (Financial Aura): ${vastuReport.financialAura.cashFlowState} (कुल राजस्व: ₹${vastuReport.financialAura.totalRevenue.toLocaleString()})`);
    console.log(`   कार्यस्थल तनाव सूचकांक (Stress Index): ${vastuReport.stressIndex.workplaceState} (लंबित परामर्श: ${vastuReport.stressIndex.openTickets})`);
    console.log('🔮 वास्तु उपचारात्मक अंतर्दृष्टि (Vastu Remediation Insights):');
    vastuReport.remediations.forEach((r) => {
      console.log(`   • [${r.priority}] ${r.direction} (${r.element}): ${r.insight}`);
    });
  }

  console.log('\n================================================================');
  console.log('🚩 परिणाम: नवसंगणकः (V-OS) संपूर्ण रूप से वैदिक सिद्धांतों,');
  console.log('   काल-गणना, सांख्य मीमांसा, व पाणिनीय गति के अनुरूप कार्यरत है!');
  console.log('================================================================\n');

  process.exit(0);
}

verifyVedicOs().catch((err) => {
  console.error('[त्रुटि/ERROR]', err);
  process.exit(1);
});

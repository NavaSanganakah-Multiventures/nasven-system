// ग्रह परिचय — classical graha associations, one record per graha.
// NASVEN Jyotish Offline. Pure Dart, no imports, Rule 12 compliant.
//
// Reference only. Every field names the text it comes from, and nothing here
// is an instruction: no mantra, no japa count, no daan, no "wear this gem".
// The रत्न and धातु rows are associations in the classical tables, not advice.
//
// Sources (all held in the NASVEN astrology collection):
//   फलदीपिका — श्लोक ६ (उच्च/नीच अंश), अध्याय २ की तालिकाएँ
//     (धातु, वस्त्र-रंग, स्वाद, रत्न, अनाज, क्षेत्र) और वृक्ष-वर्ग (श्लोक ३७)
//   बृहत् पराशर होरा शास्त्र — समिधा श्लोक २१ (ग्रह-वृक्ष), षड्बल (दिग्बल दिशा)
//   ज्योतिष-रत्नाकर — ग्रह-दिशा (पृ. ५५)
//   मुहूर्त-चिंतामणि — नवरत्न श्लोक ९–११ (रत्न, धातु)
//   सर्वार्थ-चिन्तामणि — श्लोक ७६ (लिंग, शुभ/पाप)

class GrahaReference {
  const GrahaReference({
    required this.id,
    required this.nameHindi,
    required this.swaRashi,
    required this.uccha,
    required this.neecha,
    required this.moolatrikona,
    required this.ratna,
    required this.dhatu,
    required this.vriksha,
    required this.vrikshaVarga,
    required this.ranga,
    required this.disha,
    required this.digbala,
    required this.linga,
    required this.prakriti,
    required this.anaj,
    required this.kshetra,
    required this.swad,
    this.matBhed = '',
  });

  final String id;
  final String nameHindi;

  /// Own sign(s) — स्वराशि.
  final String swaRashi;

  /// Exaltation — उच्च, with the degree.
  final String uccha;

  /// Debilitation — नीच, with the degree.
  final String neecha;

  /// मूलत्रिकोण and its degree range.
  final String moolatrikona;

  /// Gemstone association in the classical tables — साहचर्य, not advice.
  final String ratna;

  /// Metal association — धातु.
  final String dhatu;

  /// Tree — ग्रह-वृक्ष, from the समिधा list.
  final String vriksha;

  /// Tree class — फलदीपिका's वृक्ष-वर्ग for this graha.
  final String vrikshaVarga;

  /// Cloth colour in फलदीपिका's table.
  final String ranga;

  /// Direction the graha rules — ज्योतिष-रत्नाकर.
  final String disha;

  /// Direction of digbala strength — BPHS षड्बल. A different thing from [disha].
  final String digbala;

  /// Gender — सर्वार्थ-चिन्तामणि श्लोक ७६.
  final String linga;

  /// शुभ / पाप nature.
  final String prakriti;

  final String anaj;
  final String kshetra;
  final String swad;

  /// Where the texts disagree, both readings are named here. Empty if settled.
  final String matBhed;
}

const List<GrahaReference> grahaReferences = <GrahaReference>[
  GrahaReference(
    id: 'sun', nameHindi: 'सूर्य',
    swaRashi: 'सिंह', uccha: 'मेष १०°', neecha: 'तुला १०°', moolatrikona: 'सिंह ०°–२०°',
    ratna: 'माणिक', dhatu: 'तांबा', vriksha: 'अर्क (आक)',
    vrikshaVarga: 'ऊँचे और अन्तःसार (कठोर) वृक्ष',
    ranga: 'केसरिया', disha: 'पूर्व', digbala: 'दक्षिण',
    linga: 'पुरुष', prakriti: 'पाप (क्रूर)',
    anaj: 'गेहूँ', kshetra: 'कलिंग', swad: 'कड़वा',
  ),
  GrahaReference(
    id: 'moon', nameHindi: 'चन्द्रमा',
    swaRashi: 'कर्क', uccha: 'वृषभ ३°', neecha: 'वृश्चिक ३°', moolatrikona: 'वृषभ ४°–३०°',
    ratna: 'मोती', dhatu: 'कांसा', vriksha: 'पलाश',
    vrikshaVarga: 'लता-वल्ली, दुग्ध-पुष्प वाले वृक्ष',
    ranga: 'सफेद', disha: 'वायव्य', digbala: 'उत्तर',
    linga: 'स्त्री', prakriti: 'शुभ (सौम्य)',
    anaj: 'चावल', kshetra: 'यवन', swad: 'नमकीन',
    matBhed: 'धातु: फलदीपिका कांसा; मुहूर्त-चिंतामणि चाँदी (रौप्य)',
  ),
  GrahaReference(
    id: 'mars', nameHindi: 'मंगल',
    swaRashi: 'मेष, वृश्चिक', uccha: 'मकर २८°', neecha: 'कर्क २८°', moolatrikona: 'मेष ०°–१२°',
    ratna: 'मूंगा', dhatu: 'तांबा', vriksha: 'खदिर (खैर)',
    vrikshaVarga: 'कंटकी (काँटेदार) वृक्ष',
    ranga: 'लाल', disha: 'दक्षिण', digbala: 'दक्षिण',
    linga: 'पुरुष', prakriti: 'पाप (क्रूर)',
    anaj: 'मसूर', kshetra: 'अवन्ती', swad: 'तिक्त',
  ),
  GrahaReference(
    id: 'mercury', nameHindi: 'बुध',
    swaRashi: 'मिथुन, कन्या', uccha: 'कन्या १५°', neecha: 'मीन १५°',
    moolatrikona: 'कन्या १५°–२०°',
    ratna: 'पन्ना', dhatu: 'सीसा', vriksha: 'अपामार्ग (चिरचिरी)',
    vrikshaVarga: 'निष्फल (बिना फल) वृक्ष',
    ranga: 'हरा', disha: 'उत्तर', digbala: 'पूर्व',
    linga: 'नपुंसक', prakriti: 'शुभ (पाप-युक्त हो तो पाप)',
    anaj: 'मूंग', kshetra: 'मगध', swad: 'मिला-जुला',
    matBhed: 'धातु: फलदीपिका सीसा; मुहूर्त-चिंतामणि स्वर्ण',
  ),
  GrahaReference(
    id: 'jupiter', nameHindi: 'बृहस्पति',
    swaRashi: 'धनु, मीन', uccha: 'कर्क ५°', neecha: 'मकर ५°', moolatrikona: 'धनु ०°–१०°',
    ratna: 'पुखराज', dhatu: 'सोना', vriksha: 'पीपल',
    vrikshaVarga: 'फलदार वृक्ष',
    ranga: 'पीला', disha: 'ईशान', digbala: 'पूर्व',
    linga: 'पुरुष', prakriti: 'शुभ (सौम्य)',
    anaj: 'चना', kshetra: 'सिन्धु', swad: 'मीठा',
  ),
  GrahaReference(
    id: 'venus', nameHindi: 'शुक्र',
    swaRashi: 'वृषभ, तुला', uccha: 'मीन २७°', neecha: 'कन्या २७°',
    moolatrikona: 'तुला ०°–५°',
    ratna: 'हीरा', dhatu: 'चाँदी', vriksha: 'गूलर',
    vrikshaVarga: 'लता-वल्ली, दुग्ध-पुष्प वाले वृक्ष',
    ranga: 'सफेद', disha: 'आग्नेय', digbala: 'उत्तर',
    linga: 'स्त्री', prakriti: 'शुभ (सौम्य)',
    anaj: 'श्याम मूंग', kshetra: 'कीकट', swad: 'खट्टा',
    matBhed: 'मूलत्रिकोण: फलदीपिका तुला ०°–५°; अन्य संस्करण ०°–१५°',
  ),
  GrahaReference(
    id: 'saturn', nameHindi: 'शनि',
    swaRashi: 'मकर, कुम्भ', uccha: 'तुला २०°', neecha: 'मेष २०°', moolatrikona: 'कुम्भ ०°–२०°',
    ratna: 'नीलम', dhatu: 'लोहा', vriksha: 'शमी',
    vrikshaVarga: 'कंटकी वृक्ष, साल वृक्ष',
    ranga: '—', disha: 'पश्चिम', digbala: 'पश्चिम',
    linga: 'नपुंसक', prakriti: 'पाप (क्रूर)',
    anaj: 'तिल', kshetra: 'सौराष्ट्र', swad: '—',
    matBhed: 'वस्त्र-रंग फलदीपिका की तालिका में नहीं',
  ),
  GrahaReference(
    id: 'rahu', nameHindi: 'राहु',
    swaRashi: 'कुम्भ (मतभेद)', uccha: 'वृषभ (मतभेद: मिथुन)', neecha: 'वृश्चिक (मतभेद: धनु)',
    moolatrikona: '—',
    ratna: 'गोमेद', dhatu: 'सीसा', vriksha: 'दूर्वा',
    vrikshaVarga: 'गुल्म और झाड़ियाँ',
    ranga: '—', disha: 'नैऋत्य', digbala: '—',
    linga: '—', prakriti: 'पाप (छाया-ग्रह)',
    anaj: 'उड़द', kshetra: 'अम्बर', swad: '—',
    matBhed: 'उच्च/नीच और स्वराशि पर ग्रंथों में मतभेद; मूलत्रिकोण नहीं',
  ),
  GrahaReference(
    id: 'ketu', nameHindi: 'केतु',
    swaRashi: 'वृश्चिक (मतभेद)', uccha: 'वृश्चिक (मतभेद: धनु)', neecha: 'वृषभ (मतभेद: मिथुन)',
    moolatrikona: '—',
    ratna: 'लहसुनिया (वैडूर्य)', dhatu: '—', vriksha: 'कुश',
    vrikshaVarga: 'गुल्म और झाड़ियाँ',
    ranga: '—', disha: '—', digbala: '—',
    linga: '—', prakriti: 'पाप (छाया-ग्रह)',
    anaj: 'कुल्थी', kshetra: 'पर्वत', swad: '—',
    matBhed: 'उच्च/नीच पर मतभेद; फलदीपिका केतु का पात्र मिट्टी का बताती है, धातु नहीं',
  ),
];

/// The nine grahas in the order the app's engine uses.
const List<String> grahaReferenceIds = <String>[
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
];

const List<String> grahaReferenceSources = <String>[
  'फलदीपिका — श्लोक ६ (उच्च/नीच अंश), अध्याय २ (धातु, वस्त्र-रंग, स्वाद, रत्न, अनाज, क्षेत्र), श्लोक ३७ (वृक्ष-वर्ग)',
  'बृहत् पराशर होरा शास्त्र — समिधा श्लोक २१ (ग्रह-वृक्ष), षड्बल (दिग्बल दिशा)',
  'ज्योतिष-रत्नाकर — ग्रह-दिशा',
  'मुहूर्त-चिंतामणि — नवरत्न श्लोक ९–११ (रत्न और धातु)',
  'सर्वार्थ-चिन्तामणि — श्लोक ७६ (लिंग, शुभ/पाप)',
];

/// The record for [id], or null when the id is not one of the nine grahas.
GrahaReference? grahaReferenceFor(String id) {
  for (final GrahaReference r in grahaReferences) {
    if (r.id == id) return r;
  }
  return null;
}

// Classical Ashtakoota tables, kept apart from the scoring logic.
//
// Part of `gun_milan.dart`; the private names are shared with the engine.

part of 'gun_milan.dart';

const List<String> _varnaName = <String>[
  'ब्राह्मण', 'क्षत्रिय', 'वैश्य', 'शूद्र',
];

// Fire→क्षत्रिय, earth→वैश्य, air→शूद्र, water→ब्राह्मण.
const List<int> _varnaByRashi = <int>[
  1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0,
];

// 0 चतुष्पद, 1 मनुष्य, 2 जलचर, 3 वनचर, 4 कीट.
//
// Vashya is keyed to the janma **nakshatra pada**, the frame the avakahada
// chakra uses, so most entries are simply the rashi class read at pada
// granularity (a pada never straddles a rashi boundary). The classical
// half-sign rule for धनु / मकर splits at exactly 15° of the sign, which falls
// *inside* पूर्वाषाढा पाद 1 and श्रवण पाद 2; those two padas are decided by
// degree in `_vashyaClass` (the book rounds them to whole padas), and their
// rows below only record the book's rounded value.
const List<List<int>> _vashyaOfNakshatraPada = <List<int>>[
  <int>[0, 0, 0, 0], // अश्विनी
  <int>[0, 0, 0, 0], // भरणी
  <int>[0, 0, 0, 0], // कृत्तिका
  <int>[0, 0, 0, 0], // रोहिणी
  <int>[0, 0, 1, 1], // मृगशिरा — चतु.२ / मान.२
  <int>[1, 1, 1, 1], // आर्द्रा
  <int>[1, 1, 1, 2], // पुनर्वसु — मान.३ / जल.१
  <int>[2, 2, 2, 2], // पुष्य
  <int>[2, 2, 2, 2], // अश्लेषा
  <int>[3, 3, 3, 3], // मघा
  <int>[3, 3, 3, 3], // पूर्वाफाल्गुनी
  <int>[3, 1, 1, 1], // उत्तराफाल्गुनी — वन.१ / मान.३
  <int>[1, 1, 1, 1], // हस्त
  <int>[1, 1, 1, 1], // चित्रा
  <int>[1, 1, 1, 1], // स्वाति
  <int>[1, 1, 1, 4], // विशाखा — मान.३ / कीट.१
  <int>[4, 4, 4, 4], // अनुराधा
  <int>[4, 4, 4, 4], // ज्येष्ठा
  <int>[1, 1, 1, 1], // मूल
  <int>[1, 0, 0, 0], // पूर्वाषाढा — मान.१ / चतु.३
  <int>[0, 0, 0, 0], // उत्तराषाढा
  <int>[0, 2, 2, 2], // श्रवण — चतु.१ / जलच.३
  <int>[2, 2, 1, 1], // धनिष्ठा — जलचर / मान.२
  <int>[1, 1, 1, 1], // शतभिषा
  <int>[1, 1, 1, 2], // पूर्वाभाद्रपद — मान.३ / जल.१
  <int>[2, 2, 2, 2], // उत्तराभाद्रपद
  <int>[2, 2, 2, 2], // रेवती
];
const List<String> _vashyaName = <String>[
  'चतुष्पद', 'मनुष्य', 'जलचर', 'वनचर', 'कीट',
];

// Yoni order: अश्व, गज, मेष, सर्प, सिंह, श्वान, मार्जार, मूषक, गौ,
// महिष, व्याघ्र, मृग, वानर, नकुल.
const List<int> _yoniOfNakshatra = <int>[
  0, 1, 2, 3, 3, 5, 6, 2, 6, 7, 7, 8, 9, 10,
  9, 10, 11, 11, 5, 12, 13, 12, 4, 0, 4, 8, 1,
];
const List<String> _yoniName = <String>[
  'अश्व', 'गज', 'मेष', 'सर्प', 'सिंह', 'श्वान', 'मार्जार',
  'मूषक', 'गौ', 'महिष', 'व्याघ्र', 'मृग', 'वानर', 'नकुल',
];

// 14x14 animal-maitri table, 4 = same … 0 = sworn enemy. Re-derived Dec 2026
// from the BPHS yoni-affinity table as published by two independent
// implementations (they agree on every cell except Horse–Deer: 3 vs 1;
// 3 is used here). The previous matrix was a hand-pattern that missed the
// Shwana–Mriga enmity and scored several friendly pairs as neutral.
const List<List<int>> _yoniMatrix = <List<int>>[
  <int>[4, 2, 2, 3, 1, 2, 2, 2, 1, 0, 1, 3, 3, 2],
  <int>[2, 4, 3, 3, 0, 2, 2, 2, 2, 3, 1, 2, 3, 2],
  <int>[2, 3, 4, 2, 1, 1, 2, 1, 3, 3, 1, 2, 0, 3],
  <int>[3, 3, 2, 4, 2, 2, 1, 1, 1, 1, 2, 2, 2, 0],
  <int>[1, 0, 1, 2, 4, 1, 1, 2, 1, 1, 1, 1, 2, 2],
  <int>[2, 2, 1, 2, 1, 4, 2, 1, 2, 2, 1, 0, 2, 1],
  <int>[2, 2, 2, 1, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2],
  <int>[2, 2, 1, 1, 2, 1, 0, 4, 2, 2, 2, 2, 2, 1],
  <int>[1, 2, 3, 1, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2],
  <int>[0, 3, 3, 1, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2],
  <int>[1, 1, 1, 2, 1, 1, 1, 2, 0, 1, 4, 1, 1, 2],
  <int>[3, 2, 2, 2, 1, 0, 3, 2, 3, 2, 1, 4, 2, 2],
  <int>[3, 3, 0, 2, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3],
  <int>[2, 2, 3, 0, 2, 1, 2, 1, 2, 2, 2, 2, 3, 4],
];

// Deva, Manushya, Rakshasa.
const List<int> _ganaOfNakshatra = <int>[
  0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2,
  0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0,
];
const List<String> _ganaName = <String>['देव', 'मनुष्य', 'राक्षस'];

// Adi, Madhya, Antya — the repeating six-nakshatra cycle
// [Adi, Madhya, Antya, Antya, Madhya, Adi], the same cycle two independent
// implementations publish (verified against web sources, Dec 2026).
// The previous hand-written table drifted from index 12 onward.
const List<int> _nadiOfNakshatra = <int>[
  0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1,
  2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2,
];
const List<String> _nadiName = <String>['आदि', 'मध्य', 'अन्त्य'];

const List<String> _nakshatraNamesEn = <String>[
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni',
  'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha',
  'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana',
  'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada',
  'Revati',
];

// The keys must match `rashiLordsHindi`: the Moon's lord there is `चंद्र`
// (anusvara), while the graha's display name is `चन्द्र` (conjunct). Mixing
// the two silently turned every Moon relation into "neutral".
const Map<String, List<String>> _friends = <String, List<String>>{
  'सूर्य': <String>['चंद्र', 'मंगल', 'गुरु'],
  'चंद्र': <String>['सूर्य', 'बुध'],
  'मंगल': <String>['सूर्य', 'चंद्र', 'गुरु'],
  'बुध': <String>['सूर्य', 'शुक्र'],
  'गुरु': <String>['सूर्य', 'चंद्र', 'मंगल'],
  'शुक्र': <String>['बुध', 'शनि'],
  'शनि': <String>['बुध', 'शुक्र'],
};

const Map<String, List<String>> _enemies = <String, List<String>>{
  'सूर्य': <String>['शुक्र', 'शनि'],
  'चंद्र': <String>[],
  'मंगल': <String>['बुध'],
  'बुध': <String>['चंद्र'],
  'गुरु': <String>['बुध', 'शुक्र'],
  'शुक्र': <String>['सूर्य', 'चंद्र'],
  'शनि': <String>['सूर्य', 'चंद्र', 'मंगल'],
};

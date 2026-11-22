// Shared Vedic and Astronomical Constants for NASVEN Jyotish Offline.
// Pure Dart. No network, no third-party server dependency.

const String engineVersion = '1.0.0';

const List<String> rashiNamesHindi = [
  'मेष', 'वृषभ', 'मिथुन', 'कर्क',
  'सिंह', 'कन्या', 'तुला', 'वृश्चिक',
  'धनु', 'मकर', 'कुंभ', 'मीन',
];

const List<String> rashiNamesEn = [
  'Aries', 'Taurus', 'Gemini', 'Cancer',
  'Leo', 'Virgo', 'Libra', 'Scorpio',
  'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

const List<String> nakshatraNamesHindi = [
  'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु',
  'पुष्य', 'आश्लेषा', 'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त',
  'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा', 'मूल', 'पूर्वाषाढ़ा',
  'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वा भाद्रपद',
  'उत्तरा भाद्रपद', 'रेवती',
];

/// 9-fold Vimshottari cycle of nakshatra lords.
const List<String> nakshatraLordsHindi = [
  'केतु', 'शुक्र', 'सूर्य', 'चंद्र', 'मंगल', 'राहु', 'गुरु', 'शनि', 'बुध',
];

/// Classical sign lords for Rashi index 0..11.
const List<String> rashiLordsHindi = [
  'मंगल', 'शुक्र', 'बुध', 'चंद्र', 'सूर्य', 'बुध',
  'शुक्र', 'मंगल', 'गुरु', 'शनि', 'शनि', 'गुरु',
];

const double degPerRashi = 30.0;
const double degPerNakshatra = 360.0 / 27.0; // 13° 20' = 13.333333333333334
const double degPerPada = 360.0 / 108.0;     // 3° 20' = 3.3333333333333335

/// Lahiri Ayanamsa at J2000.0 (degrees) — Astrodienst / Chitrapaksha standard.
const double lahiriJ2000 = 23.853056;

/// Obliquity polynomial coefficients (IAU model).
class ObliquityCoeffs {
  const ObliquityCoeffs._();
  static const double a0 = 23.43929111;
  static const double a1 = -0.013004167;
  static const double a2 = -0.0000001639;
  static const double a3 = 0.0000005036;
}

/// Mean Rahu (ascending node) polynomial coefficients (Meeus mean node).
class RahuMeanCoeffs {
  const RahuMeanCoeffs._();
  static const double a0 = 125.04452;
  static const double a1 = -1934.136261;
  static const double a2 = 0.0020708;
  static const double a3 = 1.0 / 450000.0;
}

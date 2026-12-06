// City directory — bundled places with coordinates and time-zone offset.

import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Folds Latin diacritics to plain ASCII so "Rājkot" is found by "rajkot".
///
/// Devanagari is left untouched: a Hindi query is matched against the Hindi
/// name directly.
String foldCityText(String input) {
  final String lower = input.toLowerCase();
  final StringBuffer out = StringBuffer();
  for (final int rune in lower.runes) {
    final String ch = String.fromCharCode(rune);
    out.write(_latinFold[ch] ?? ch);
  }
  return out.toString().replaceAll(RegExp(r'\s+'), ' ').trim();
}

const Map<String, String> _latinFold = <String, String>{
  'à': 'a', 'á': 'a', 'â': 'a', 'ã': 'a', 'ä': 'a', 'å': 'a',
  'ā': 'a', 'ă': 'a', 'ą': 'a', 'ǎ': 'a',
  'ç': 'c', 'ć': 'c', 'č': 'c',
  'ď': 'd', 'đ': 'd', 'ð': 'd',
  'è': 'e', 'é': 'e', 'ê': 'e', 'ë': 'e', 'ē': 'e', 'ė': 'e',
  'ę': 'e', 'ě': 'e',
  'ğ': 'g', 'ġ': 'g', 'ǧ': 'g',
  'ì': 'i', 'í': 'i', 'î': 'i', 'ï': 'i', 'ī': 'i', 'į': 'i', 'ı': 'i',
  'ł': 'l', 'ľ': 'l', 'ĺ': 'l', 'ḷ': 'l',
  'ñ': 'n', 'ń': 'n', 'ň': 'n', 'ṇ': 'n', 'ṅ': 'n',
  'ò': 'o', 'ó': 'o', 'ô': 'o', 'õ': 'o', 'ö': 'o', 'ø': 'o',
  'ō': 'o', 'ő': 'o', 'ŏ': 'o', 'ǒ': 'o',
  'ŕ': 'r', 'ř': 'r', 'ṛ': 'r', 'ṝ': 'r',
  'ś': 's', 'š': 's', 'ş': 's', 'ṣ': 's', 'ș': 's',
  'ť': 't', 'ţ': 't', 'ṭ': 't', 'ț': 't',
  'ù': 'u', 'ú': 'u', 'û': 'u', 'ü': 'u', 'ū': 'u', 'ů': 'u',
  'ű': 'u', 'ų': 'u', 'ǔ': 'u',
  'ý': 'y', 'ÿ': 'y', 'ŷ': 'y',
  'ź': 'z', 'ž': 'z', 'ż': 'z', 'ẓ': 'z',
  'ḥ': 'h', 'ṃ': 'm', 'ṁ': 'm',
  'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'þ': 'th',
};

class City {
  const City({
    required this.name,
    required this.hindiName,
    required this.region,
    required this.countryCode,
    required this.latitude,
    required this.longitude,
    required this.tzOffset,
    this.aliases = '',
    this.searchName = '',
  });

  final String name;
  final String hindiName;
  final String region;
  final String countryCode;
  final double latitude;
  final double longitude;
  final double tzOffset;

  /// `|`-separated alternate spellings (old names, common transliterations).
  final String aliases;

  /// [name] folded to ASCII, precomputed once at parse time.
  final String searchName;

  bool get isIndia => countryCode == 'IN';

  String get countryName => countryNamesHindi[countryCode] ?? countryCode;

  String get subtitle {
    if (isIndia) return region;
    return region.isEmpty ? countryName : '$region, $countryName';
  }

  String get displayName => hindiName.isEmpty ? name : hindiName;

  String get placeLabel {
    final String base = hindiName.isEmpty ? name : '$hindiName ($name)';
    return isIndia ? '$base, $region' : '$base, $countryName';
  }

  String get tzLabel {
    final double abs = tzOffset.abs();
    final String hh = abs.floor().toString().padLeft(2, '0');
    final int minutes = ((abs - abs.floor()) * 60).round();
    final String mm = minutes.toString().padLeft(2, '0');
    return 'UTC${tzOffset < 0 ? '-' : '+'}$hh:$mm';
  }

  /// Rows travel as one tab-separated line, so the parse can run in an isolate.
  String toRow() => <String>[
        name,
        hindiName,
        region,
        countryCode,
        latitude.toString(),
        longitude.toString(),
        tzOffset.toString(),
        aliases,
      ].join('\t');

  static City fromRow(String line) {
    final List<String> f = line.split('\t');
    return City(
      name: f[0],
      hindiName: f[1],
      region: f[2],
      countryCode: f[3],
      latitude: double.tryParse(f[4]) ?? 0,
      longitude: double.tryParse(f[5]) ?? 0,
      tzOffset: double.tryParse(f[6]) ?? 5.5,
      aliases: f.length > 7 ? f[7] : '',
      searchName: foldCityText(f[0]),
    );
  }
}

const Map<String, String> countryNamesHindi = <String, String>{
  'IN': 'भारत', 'NP': 'नेपाल', 'LK': 'श्रीलंका', 'BD': 'बांग्लादेश', 'PK': 'पाकिस्तान',
  'BT': 'भूटान', 'MM': 'म्यांमार', 'AF': 'अफ़ग़ानिस्तान', 'CN': 'चीन', 'JP': 'जापान',
  'KR': 'दक्षिण कोरिया', 'TH': 'थाईलैंड', 'MY': 'मलेशिया', 'SG': 'सिंगापुर',
  'ID': 'इंडोनेशिया', 'PH': 'फ़िलीपींस', 'VN': 'वियतनाम', 'AE': 'संयुक्त अरब अमीरात',
  'SA': 'सऊदी अरब', 'QA': 'क़तर', 'KW': 'कुवैत', 'BH': 'बहरीन', 'OM': 'ओमान',
  'IR': 'ईरान', 'IQ': 'इराक', 'IL': 'इज़राइल', 'TR': 'तुर्की', 'RU': 'रूस',
  'GB': 'यूनाइटेड किंगडम', 'IE': 'आयरलैंड', 'FR': 'फ़्रांस', 'DE': 'जर्मनी',
  'IT': 'इटली', 'ES': 'स्पेन', 'PT': 'पुर्तगाल', 'NL': 'नीदरलैंड', 'BE': 'बेल्जियम',
  'CH': 'स्विट्ज़रलैंड', 'AT': 'ऑस्ट्रिया', 'SE': 'स्वीडन', 'NO': 'नॉर्वे',
  'DK': 'डेनमार्क', 'FI': 'फ़िनलैंड', 'PL': 'पोलैंड', 'GR': 'ग्रीस', 'HU': 'हंगरी',
  'CZ': 'चेकिया', 'RO': 'रोमानिया', 'UA': 'यूक्रेन', 'US': 'अमेरिका', 'CA': 'कनाडा',
  'MX': 'मेक्सिको', 'BR': 'ब्राज़ील', 'AR': 'अर्जेंटीना', 'CL': 'चिली', 'PE': 'पेरू',
  'CO': 'कोलंबिया', 'VE': 'वेनेज़ुएला', 'EC': 'इक्वाडोर', 'AU': 'ऑस्ट्रेलिया',
  'NZ': 'न्यूज़ीलैंड', 'ZA': 'दक्षिण अफ़्रीका', 'EG': 'मिस्र', 'NG': 'नाइजीरिया',
  'KE': 'केन्या', 'TZ': 'तंज़ानिया', 'UG': 'युगांडा', 'ET': 'इथियोपिया',
  'GH': 'घाना', 'MU': 'मॉरीशस', 'SC': 'सेशेल्स', 'MG': 'मेडागास्कर', 'FJ': 'फ़िजी',
  'GY': 'गुयाना', 'TT': 'त्रिनिदाद और टोबैगो', 'SR': 'सूरीनाम', 'KZ': 'कज़ाख़िस्तान',
  'UZ': 'उज़्बेकिस्तान', 'GE': 'जॉर्जिया', 'AM': 'आर्मेनिया', 'AZ': 'अज़रबैजान',
  'MN': 'मंगोलिया', 'KH': 'कंबोडिया', 'LA': 'लाओस', 'BN': 'ब्रुनेई', 'HK': 'हांगकांग',
  'TW': 'ताइवान', 'JO': 'जॉर्डन', 'LB': 'लेबनान', 'SY': 'सीरिया', 'YE': 'यमन',
  'MV': 'मालदीव',
};

/// Parses the whole TSV off the UI thread — 36k rows would otherwise jank the
/// first search on a low-end phone.
List<City> parseCityRows(String raw) {
  final List<City> cities = <City>[];
  for (final String line in const LineSplitter().convert(raw)) {
    if (line.isEmpty) continue;
    if (line.split('\t').length < 7) continue;
    cities.add(City.fromRow(line));
  }
  return cities;
}

/// Ranks [all] against [query]: exact names first, then prefixes, then
/// substrings, then state/country matches. Indian towns win ties.
List<City> rankCityMatches(List<City> all, String query, {int limit = 60}) {
  final String raw = query.trim();
  final String q = foldCityText(raw);
  if (q.isEmpty) return popularMatches(all, limit: limit);

  final List<City> exact = <City>[];
  final List<City> prefix = <City>[];
  final List<City> contains = <City>[];
  final List<City> region = <City>[];

  for (final City c in all) {
    final String name =
        c.searchName.isEmpty ? foldCityText(c.name) : c.searchName;
    final String hi = c.hindiName;
    final String reg = foldCityText(c.region);
    final String country = foldCityText(c.countryName);

    bool aliasExact = false;
    bool aliasPrefix = false;
    bool aliasContains = false;
    if (c.aliases.isNotEmpty) {
      for (final String alias in c.aliases.split('|')) {
        if (alias == q) {
          aliasExact = true;
          break;
        }
        if (alias.startsWith(q)) aliasPrefix = true;
        if (alias.contains(q)) aliasContains = true;
      }
    }

    if (name == q || hi == raw || aliasExact) {
      exact.add(c);
    } else if (name.startsWith(q) || hi.startsWith(raw) || aliasPrefix) {
      prefix.add(c);
    } else if (name.contains(q) || hi.contains(raw) || aliasContains) {
      contains.add(c);
    } else if (reg.contains(q) || country.contains(q)) {
      region.add(c);
    }
  }

  int byCountry(City a, City b) {
    if (a.isIndia == b.isIndia) return a.name.compareTo(b.name);
    return a.isIndia ? -1 : 1;
  }

  exact.sort(byCountry);
  prefix.sort(byCountry);
  contains.sort(byCountry);
  region.sort(byCountry);

  return <City>[...exact, ...prefix, ...contains, ...region]
      .take(limit)
      .toList();
}

/// The curated first screen when the query is empty, in the listed order.
List<City> popularMatches(List<City> all, {int limit = 60}) {
  final List<City> out = <City>[];
  for (final String name in popularCities) {
    final String folded = foldCityText(name);
    for (final City c in all) {
      final String n =
          c.searchName.isEmpty ? foldCityText(c.name) : c.searchName;
      if (n == folded || c.aliases.split('|').contains(folded)) {
        if (!out.contains(c)) out.add(c);
        break;
      }
    }
    if (out.length >= limit) break;
  }
  return out;
}

class CityRepository {
  CityRepository._();

  static final CityRepository instance = CityRepository._();

  static const String _assetPath = 'assets/data/cities.tsv';

  List<City>? _all;
  Future<void>? _loading;

  bool get isReady => _all != null;

  Future<void> load() => _loading ??= _load();

  Future<void> _load() async {
    final String raw = await rootBundle.loadString(_assetPath, cache: false);
    _all = await compute(parseCityRows, raw);
  }

  Future<List<City>> search(String query, {int limit = 60}) async {
    await load();
    final List<City> all = _all ?? const <City>[];
    return rankCityMatches(all, query, limit: limit);
  }

  /// Synchronous variant for the inline autocomplete; returns nothing until
  /// [load] has finished (main.dart warms it at startup).
  List<City> searchSync(String query, {int limit = 60}) {
    final List<City>? all = _all;
    if (all == null) return const <City>[];
    return rankCityMatches(all, query, limit: limit);
  }
}

const List<String> popularCities = <String>[
  'Ujjain', 'Delhi', 'New Delhi', 'Mumbai', 'Jaipur', 'Lucknow', 'Varanasi',
  'Haridwar', 'Mathura', 'Vrindavan', 'Prayagraj', 'Ayodhya', 'Amritsar',
  'Ahmedabad', 'Surat', 'Pune', 'Nagpur', 'Indore', 'Bhopal', 'Patna',
  'Kolkata', 'Chennai', 'Bengaluru', 'Hyderabad', 'Chandigarh', 'Jodhpur',
  'Udaipur', 'Raipur', 'Ranchi', 'Bhubaneswar', 'Guwahati', 'Thiruvananthapuram',
  'Kochi', 'Coimbatore', 'Kathmandu', 'Colombo', 'Dubai', 'London', 'Toronto',
  'New York', 'Singapore', 'Sydney', 'Moscow',
];

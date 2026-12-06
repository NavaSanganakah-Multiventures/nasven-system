// City directory — bundled places with coordinates and time-zone offset.

import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

class City {
  const City({
    required this.name,
    required this.hindiName,
    required this.region,
    required this.countryCode,
    required this.latitude,
    required this.longitude,
    required this.tzOffset,
  });

  final String name;
  final String hindiName;
  final String region;
  final String countryCode;
  final double latitude;
  final double longitude;
  final double tzOffset;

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
    final String q = query.trim().toLowerCase();
    if (q.isEmpty) {
      return all.where((City c) => popularCities.contains(c.name)).take(limit).toList();
    }

    final List<City> exact = <City>[];
    final List<City> prefix = <City>[];
    final List<City> contains = <City>[];
    final List<City> region = <City>[];

    for (final City c in all) {
      final String name = c.name.toLowerCase();
      final String hi = c.hindiName;
      if (name == q || hi == query.trim()) {
        exact.add(c);
      } else if (name.startsWith(q) || hi.startsWith(query.trim())) {
        prefix.add(c);
      } else if (name.contains(q) || hi.contains(query.trim())) {
        contains.add(c);
      } else if (c.region.toLowerCase().contains(q) || c.countryName.contains(query.trim())) {
        region.add(c);
      }
      // Scan the whole directory: an early break used to miss an exact match
      // that sat after a long run of weaker prefix matches.
    }

    int byCountry(City a, City b) {
      if (a.isIndia == b.isIndia) return a.name.compareTo(b.name);
      return a.isIndia ? -1 : 1;
    }

    exact.sort(byCountry);
    prefix.sort(byCountry);
    contains.sort(byCountry);
    region.sort(byCountry);

    return <City>[...exact, ...prefix, ...contains, ...region].take(limit).toList();
  }

  static const List<String> popularCities = <String>[
    'Ujjain', 'Delhi', 'New Delhi', 'Mumbai', 'Jaipur', 'Lucknow', 'Varanasi',
    'Haridwar', 'Mathura', 'Vrindavan', 'Prayagraj', 'Ayodhya', 'Amritsar',
    'Ahmedabad', 'Surat', 'Pune', 'Nagpur', 'Indore', 'Bhopal', 'Patna',
    'Kolkata', 'Chennai', 'Bengaluru', 'Hyderabad', 'Chandigarh', 'Jodhpur',
    'Udaipur', 'Raipur', 'Ranchi', 'Bhubaneswar', 'Guwahati', 'Thiruvananthapuram',
    'Kochi', 'Coimbatore', 'Kathmandu', 'Colombo', 'Dubai', 'London', 'Toronto',
    'New York', 'Singapore', 'Sydney', 'Moscow',
  ];
}

// The bundled city table must carry a real UTC offset for every place.
//
// A wrong offset is invisible on screen but shifts the chart: half an hour moves
// the lagna about 7.5 degrees, and a full hour can push the ascendant into the
// next sign. The table is data, so nothing in the app can catch a bad value at
// runtime — these tests are the guard. The same table once carried half-hour
// offsets that exist nowhere on Earth (US -6.5, Russia +2.5, Australia +7.5), and
// rows whose coordinates belonged to a different state of the same name.

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/city.dart';

/// Offsets a country's zones can actually have. A value outside the set means
/// the row was filled by a guess, not by a time zone.
const Map<String, List<double>> _countryOffsets = <String, List<double>>{
  'IN': <double>[5.5],
  'NP': <double>[5.75],
  'LK': <double>[5.5],
  'BD': <double>[6],
  'PK': <double>[5],
  'BT': <double>[6],
  'MV': <double>[5],
  'MM': <double>[6.5],
  'AF': <double>[4.5],
  'IR': <double>[3.5],
  'AE': <double>[4],
  'SA': <double>[3],
  'QA': <double>[3],
  'OM': <double>[4],
  'IQ': <double>[3],
  'IL': <double>[2],
  'TR': <double>[3],
  'RU': <double>[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  'US': <double>[-10, -9, -8, -7, -6, -5],
  'CA': <double>[-8, -7, -6, -5, -4, -3.5],
  'MX': <double>[-8, -7, -6, -5],
  'BR': <double>[-5, -4, -3],
  'AR': <double>[-3],
  'PE': <double>[-5],
  'CL': <double>[-6, -4, -3],
  'AU': <double>[8, 9.5, 10],
  'NZ': <double>[12],
  'JP': <double>[9],
  'KR': <double>[9],
  'CN': <double>[6, 8],
  'HK': <double>[8],
  'SG': <double>[8],
  'TW': <double>[8],
  'TH': <double>[7],
  'VN': <double>[7],
  'MY': <double>[8],
  'ID': <double>[7, 8, 9],
  'PH': <double>[8],
  'GB': <double>[0],
  'IE': <double>[0],
  'FR': <double>[1],
  'DE': <double>[1],
  'IT': <double>[1],
  'ES': <double>[0, 1],
  'NL': <double>[1],
  'CH': <double>[1],
  'AT': <double>[1],
  'BE': <double>[1],
  'PT': <double>[-1, 0],
  'SE': <double>[1],
  'NO': <double>[1],
  'DK': <double>[1],
  'FI': <double>[2],
  'PL': <double>[1],
  'CZ': <double>[1],
  'HU': <double>[1],
  'GR': <double>[2],
  'UA': <double>[2, 3],
  'ZA': <double>[2],
  'EG': <double>[2],
  'NG': <double>[1],
  'KE': <double>[3],
};

/// Cities an astrologer will type, with the standard offset of their zone.
/// Matched on name + region + country, because half the world shares a name.
const List<(String, String, String, double)> _knownCities =
    <(String, String, String, double)>[
  ('Delhi', 'दिल्ली', 'IN', 5.5),
  ('Mumbai', 'महाराष्ट्र', 'IN', 5.5),
  ('Kolkata', 'पश्चिम बंगाल', 'IN', 5.5),
  ('Chennai', 'तमिलनाडु', 'IN', 5.5),
  ('Bengaluru', 'कर्नाटक', 'IN', 5.5),
  ('Jaipur', 'राजस्थान', 'IN', 5.5),
  ('Bhopal', 'मध्य प्रदेश', 'IN', 5.5),
  ('Ujjain', 'मध्य प्रदेश', 'IN', 5.5),
  ('Varanasi', 'उत्तर प्रदेश', 'IN', 5.5),
  ('Srinagar', 'जम्मू और कश्मीर', 'IN', 5.5),
  ('Kathmandu', 'Bagmati Province', 'NP', 5.75),
  ('Dhaka', 'Dhaka Division', 'BD', 6),
  ('Karachi', 'Sindh', 'PK', 5),
  ('Kabul', 'Kabul', 'AF', 4.5),
  ('Dubai', 'Dubai', 'AE', 4),
  ('Riyadh', 'Riyadh Region', 'SA', 3),
  ('Doha', 'Baladiyat ad Dawhah', 'QA', 3),
  ('Muscat', 'Muscat', 'OM', 4),
  ('Baghdad', 'Baghdad', 'IQ', 3),
  ('Istanbul', 'Istanbul', 'TR', 3),
  ('Cairo', 'Cairo', 'EG', 2),
  ('Lagos', 'Lagos', 'NG', 1),
  ('Nairobi', 'Nairobi County', 'KE', 3),
  ('Johannesburg', 'Gauteng', 'ZA', 2),
  ('London', 'England', 'GB', 0),
  ('Paris', 'Ile-de-France', 'FR', 1),
  ('Berlin', 'State of Berlin', 'DE', 1),
  ('Rome', 'Lazio', 'IT', 1),
  ('Madrid', 'Madrid', 'ES', 1),
  ('Amsterdam', 'North Holland', 'NL', 1),
  ('Vienna', 'Vienna', 'AT', 1),
  ('Lisbon', 'Lisbon', 'PT', 0),
  ('Dublin', 'Leinster', 'IE', 0),
  ('Stockholm', 'Stockholm', 'SE', 1),
  ('Oslo', 'Oslo', 'NO', 1),
  ('Copenhagen', 'Capital Region', 'DK', 1),
  ('Helsinki', 'Uusimaa', 'FI', 2),
  ('Warsaw', 'Mazovia', 'PL', 1),
  ('Prague', 'Prague', 'CZ', 1),
  ('Athens', 'Attica', 'GR', 2),
  ('Moscow', 'Moscow', 'RU', 3),
  ('Kyiv', 'Kyiv City', 'UA', 2),
  ('Chicago', 'Illinois', 'US', -6),
  ('Denver', 'Colorado', 'US', -7),
  ('Phoenix', 'Arizona', 'US', -7),
  ('Anchorage', 'Alaska', 'US', -9),
  ('Honolulu', 'Hawaii', 'US', -10),
  ('El Paso', 'Texas', 'US', -7),
  ('Los Angeles', 'California', 'US', -8),
  ('Phenix City', 'Alabama', 'US', -5),
  ('Toronto', 'Ontario', 'CA', -5),
  ('Vancouver', 'British Columbia', 'CA', -8),
  ('Calgary', 'Alberta', 'CA', -7),
  ('Mexico City', 'Mexico City', 'MX', -6),
  ('Rio de Janeiro', 'Rio de Janeiro', 'BR', -3),
  ('Buenos Aires', 'Buenos Aires F.D.', 'AR', -3),
  ('Lima', 'Lima Province', 'PE', -5),
  ('Tokyo', 'Tokyo', 'JP', 9),
  ('Seoul', 'Seoul', 'KR', 9),
  ('Beijing', 'Beijing', 'CN', 8),
  ('Shanghai', 'Shanghai', 'CN', 8),
  ('Hong Kong', '', 'HK', 8),
  ('Singapore', '', 'SG', 8),
  ('Bangkok', 'Bangkok', 'TH', 7),
  ('Jakarta', 'Jakarta', 'ID', 7),
  ('Manila', 'National Capital Region', 'PH', 8),
  ('Hanoi', 'Hanoi', 'VN', 7),
  ('Taipei', 'Taiwan', 'TW', 8),
  ('Sydney', 'New South Wales', 'AU', 10),
  ('Melbourne', 'Victoria', 'AU', 10),
  ('Perth', 'Western Australia', 'AU', 8),
  ('Adelaide', 'South Australia', 'AU', 9.5),
  ('Darwin', 'Northern Territory', 'AU', 9.5),
  ('Auckland', 'Auckland', 'NZ', 12),
];

/// Rows that used to carry the coordinates of a same-named place elsewhere.
const List<(String, String, String, double, double)> _collisionRows =
    <(String, String, String, double, double)>[
  ('Denver', 'Colorado', 'US', 39.74, -104.99),
  ('Phoenix', 'Arizona', 'US', 33.45, -112.07),
  ('Anchorage', 'Alaska', 'US', 61.22, -149.90),
  ('El Paso', 'Texas', 'US', 31.76, -106.49),
];

void main() {
  late List<City> cities;

  setUpAll(() {
    final String raw = File('assets/data/cities.tsv').readAsStringSync();
    cities = parseCityRows(raw);
  });

  City? find(String name, String region, String country) {
    for (final City c in cities) {
      if (c.name == name && c.region == region && c.countryCode == country) {
        return c;
      }
    }
    return null;
  }

  test('the bundled city table parses', () {
    expect(cities.length, greaterThan(36000));
  });

  test('every offset is a real quarter-hour offset inside -12..+14', () {
    final List<String> bad = <String>[];
    for (final City c in cities) {
      final double offset = c.tzOffset;
      final double quarters = offset * 4;
      if (offset < -12 || offset > 14 || (quarters - quarters.round()).abs() > 1e-9) {
        bad.add('${c.name} (${c.countryCode}) = $offset');
      }
    }
    expect(bad, isEmpty, reason: 'not a real UTC offset: ${bad.take(10).join(', ')}');
  });

  test('a country never carries a zone it does not have', () {
    final List<String> bad = <String>[];
    for (final City c in cities) {
      final List<double>? allowed = _countryOffsets[c.countryCode];
      if (allowed == null) continue;
      if (!allowed.contains(c.tzOffset)) {
        bad.add('${c.name}, ${c.region} (${c.countryCode}) = ${c.tzOffset}');
      }
    }
    expect(bad, isEmpty, reason: 'impossible offset: ${bad.take(10).join(', ')}');
  });

  test('India is a single time zone', () {
    final Iterable<City> indian = cities.where((City c) => c.countryCode == 'IN');
    expect(indian, isNotEmpty);
    expect(indian.every((City c) => c.tzOffset == 5.5), isTrue);
  });

  test('known cities carry the standard offset of their zone', () {
    final List<String> wrong = <String>[];
    for (final (String name, String region, String cc, double expected) in _knownCities) {
      final City? city = find(name, region, cc);
      if (city == null) {
        wrong.add('$name, $region ($cc) missing from the table');
      } else if (city.tzOffset != expected) {
        wrong.add('$name, $region ($cc) = ${city.tzOffset}, expected $expected');
      }
    }
    expect(wrong, isEmpty, reason: wrong.join('; '));
  });

  test('name-collision rows carry their own coordinates', () {
    final List<String> wrong = <String>[];
    for (final (String name, String region, String cc, double lat, double lon)
        in _collisionRows) {
      final City? city = find(name, region, cc);
      if (city == null) {
        wrong.add('$name, $region ($cc) missing from the table');
        continue;
      }
      if ((city.latitude - lat).abs() > 0.2 || (city.longitude - lon).abs() > 0.2) {
        wrong.add('$name, $region ($cc) at ${city.latitude}, ${city.longitude}');
      }
    }
    expect(wrong, isEmpty, reason: wrong.join('; '));
  });
}

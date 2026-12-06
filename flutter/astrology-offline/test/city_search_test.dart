// City search must find a town however the user spells it.

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/city.dart';

const City _rajkot = City(
  name: 'Rajkot',
  hindiName: '',
  region: 'गुजरात',
  countryCode: 'IN',
  latitude: 22.2916,
  longitude: 70.7932,
  tzOffset: 5.5,
  searchName: 'rajkot',
);

const City _sholapur = City(
  name: 'Sholapur',
  hindiName: 'सोलापूर',
  region: 'महाराष्ट्र',
  countryCode: 'IN',
  latitude: 17.6599,
  longitude: 75.9064,
  tzOffset: 5.5,
  aliases: 'solapur|sollapura',
  searchName: 'sholapur',
);

const City _bengaluru = City(
  name: 'Bengaluru',
  hindiName: 'बंगलौर',
  region: 'कर्नाटक',
  countryCode: 'IN',
  latitude: 12.9719,
  longitude: 77.5937,
  tzOffset: 5.5,
  aliases: 'bangalore',
  searchName: 'bengaluru',
);

const City _ujjain = City(
  name: 'Ujjain',
  hindiName: 'उज्जैन',
  region: 'मध्य प्रदेश',
  countryCode: 'IN',
  latitude: 23.1824,
  longitude: 75.7764,
  tzOffset: 5.5,
  searchName: 'ujjain',
);

void main() {
  test('foldCityText removes IAST diacritics', () {
    expect(foldCityText('Rājkot'), 'rajkot');
    expect(foldCityText('Kolhāpur'), 'kolhapur');
    expect(foldCityText('Jhānsi'), 'jhansi');
    expect(foldCityText('  New   Delhi '), 'new delhi');
  });

  test('a row carries aliases and a folded search name', () {
    final City city = City.fromRow(
      'Sholapur\tसोलापूर\tमहाराष्ट्र\tIN\t17.6599\t75.9064\t5.5\t'
      'solapur|sollapura',
    );
    expect(city.name, 'Sholapur');
    expect(city.aliases, 'solapur|sollapura');
    expect(city.searchName, 'sholapur');
    expect(city.placeLabel, contains('सोलापूर'));
  });

  test('ranking finds accented, renamed and Hindi spellings', () {
    const List<City> all = <City>[_rajkot, _sholapur, _bengaluru, _ujjain];

    expect(rankCityMatches(all, 'rajkot').first.name, 'Rajkot');
    expect(rankCityMatches(all, 'Rājkot').first.name, 'Rajkot');
    expect(rankCityMatches(all, 'solapur').first.name, 'Sholapur');
    expect(rankCityMatches(all, 'bangalore').first.name, 'Bengaluru');
    expect(rankCityMatches(all, 'उज्जैन').first.name, 'Ujjain');
    expect(rankCityMatches(all, 'गुजरात').first.name, 'Rajkot');
  });

  test('the bundled file carries clean names and aliases', () {
    final List<String> lines =
        File('assets/data/cities.tsv').readAsLinesSync();

    bool hasAlias(String name, String alias) {
      for (final String line in lines) {
        final List<String> f = line.split('\t');
        if (f.length > 7 &&
            f[0] == name &&
            f[7].split('|').contains(alias)) {
          return true;
        }
      }
      return false;
    }

    expect(lines.any((String l) => l.startsWith('Rajkot\t')), isTrue);
    expect(hasAlias('Sholapur', 'solapur'), isTrue);
    expect(hasAlias('Hubballi', 'hubli'), isTrue);
    expect(hasAlias('Ballari', 'bellary'), isTrue);
    expect(hasAlias('Kalaburagi', 'gulbarga'), isTrue);
    expect(hasAlias('Bengaluru', 'bangalore'), isTrue);
  });
}

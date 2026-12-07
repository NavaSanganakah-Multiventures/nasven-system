// ग्रह परिचय data suite — every record present, every claim inside its field,
// and no prescription language anywhere in the table.
// Pure Dart, no Flutter import, so it runs without a Flutter SDK.

import 'dart:io';

import 'package:nasven_astrology_offline/engine/graha_reference.dart';

void expect(bool condition, String message) {
  if (!condition) {
    stderr.writeln('FAILED: $message');
    exit(1);
  }
}

/// Words that would turn a reference table back into a prescription.
const List<String> bannedInCopy = <String>[
  'धारण', 'जप', 'मंत्र', 'दान', 'पूजा', 'ताबीज़', 'गारंटी', 'भविष्यवाणी',
  '100%', 'निश्चित फल', 'उपाय', 'लाभ होगा', 'अनिष्ट',
];

const List<String> requiredFields = <String>[
  'swaRashi', 'uccha', 'neecha', 'moolatrikona', 'ratna', 'dhatu', 'vriksha',
  'vrikshaVarga', 'ranga', 'disha', 'digbala', 'linga', 'prakriti', 'anaj',
  'kshetra', 'swad',
];

Map<String, String> _fields(GrahaReference r) => <String, String>{
      'swaRashi': r.swaRashi,
      'uccha': r.uccha,
      'neecha': r.neecha,
      'moolatrikona': r.moolatrikona,
      'ratna': r.ratna,
      'dhatu': r.dhatu,
      'vriksha': r.vriksha,
      'vrikshaVarga': r.vrikshaVarga,
      'ranga': r.ranga,
      'disha': r.disha,
      'digbala': r.digbala,
      'linga': r.linga,
      'prakriti': r.prakriti,
      'anaj': r.anaj,
      'kshetra': r.kshetra,
      'swad': r.swad,
    };

void main() {
  stdout.writeln('Testing ग्रह परिचय reference table...');

  // 1. All nine grahas, in the engine's order.
  expect(grahaReferences.length == 9, 'Expected 9 grahas, got ${grahaReferences.length}');
  for (int i = 0; i < grahaReferenceIds.length; i++) {
    expect(grahaReferences[i].id == grahaReferenceIds[i],
        'Order mismatch at $i: ${grahaReferences[i].id} != ${grahaReferenceIds[i]}');
  }
  expect(grahaReferences.map((GrahaReference r) => r.id).toSet().length == 9,
      'Duplicate graha id in the table');
  stdout.writeln('  PASS: nine grahas, engine order, no duplicate ids');

  // 2. Lookup by id, and a miss for anything else.
  for (final String id in grahaReferenceIds) {
    expect(grahaReferenceFor(id) != null, 'Lookup failed for $id');
  }
  expect(grahaReferenceFor('lagna') == null, 'lagna must not have a graha record');
  expect(grahaReferenceFor('pluto') == null, 'unknown id must return null');
  stdout.writeln('  PASS: grahaReferenceFor resolves the nine and refuses the rest');

  // 3. No empty field — a blank would render as a broken row in the sheet.
  for (final GrahaReference r in grahaReferences) {
    final Map<String, String> f = _fields(r);
    for (final String key in requiredFields) {
      expect((f[key] ?? '').trim().isNotEmpty, '${r.id}.$key is empty');
    }
    expect(r.nameHindi.trim().isNotEmpty, '${r.id}.nameHindi is empty');
  }
  stdout.writeln('  PASS: no empty field across 9 grahas × 16 fields');

  // 4. Degrees carry a degree sign wherever a degree is claimed.
  for (final GrahaReference r in grahaReferences) {
    // राहु and केतु carry no degree in the texts — a disputed sign needs no °.
    if (!r.uccha.contains('मतभेद')) {
      expect(r.uccha.contains('°'), '${r.id}.uccha has no degree: ${r.uccha}');
    }
    if (!r.neecha.contains('मतभेद')) {
      expect(r.neecha.contains('°'), '${r.id}.neecha has no degree: ${r.neecha}');
    }
    if (r.moolatrikona != '—') {
      expect(r.moolatrikona.contains('°'),
          '${r.id}.moolatrikona has no degree range: ${r.moolatrikona}');
    }
    expect(r.uccha != r.neecha, '${r.id} has the same उच्च and नीच sign');
  }
  stdout.writeln('  PASS: उच्च/नीच/मूलत्रिकोण degrees present and distinct');

  // 5. Where the texts disagree, the record says so instead of hiding it.
  expect(grahaReferenceFor('rahu')!.matBhed.isNotEmpty, 'rahu must record its मतभेद');
  expect(grahaReferenceFor('ketu')!.matBhed.isNotEmpty, 'ketu must record its मतभेद');
  expect(grahaReferenceFor('venus')!.matBhed.contains('०°–१५°'),
      'venus मूलत्रिकोण must name the second reading');
  stdout.writeln('  PASS: राहु, केतु and शुक्र carry their मतभेद');

  // 6. Sources are named, one line each, and there are enough of them.
  expect(grahaReferenceSources.length >= 5,
      'Expected at least 5 named sources, got ${grahaReferenceSources.length}');
  for (final String s in grahaReferenceSources) {
    expect(s.contains('—'), 'Source line has no work name: $s');
  }
  stdout.writeln('  PASS: ${grahaReferenceSources.length} sources named');

  // 7. Compliance: no prescription or prediction language in the table.
  for (final GrahaReference r in grahaReferences) {
    final List<String> all = <String>[
      r.nameHindi, ..._fields(r).values, r.matBhed,
    ];
    for (final String text in all) {
      for (final String banned in bannedInCopy) {
        expect(!text.contains(banned), '${r.id}: banned word "$banned" in "$text"');
      }
    }
  }
  stdout.writeln('  PASS: no धारण/जप/मंत्र/दान/पूजा/गारंटी/भविष्यवाणी anywhere');

  stdout.writeln('\nALL GRAHA REFERENCE TESTS PASSED!');
}

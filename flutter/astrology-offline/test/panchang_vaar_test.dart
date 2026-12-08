// Vaar runs sunrise to sunrise: an instant after local midnight but before
// sunrise still belongs to the previous civil weekday.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/panchang.dart';

PanchangDetail _at(DateTime utc) => PanchangEngine.calculatePanchang(
      utcTime: utc,
      latitude: 23.1765, // Ujjain
      longitude: 75.7885,
      tzOffsetHours: 5.5,
    );

void main() {
  test('before sunrise belongs to the previous vaar', () {
    // 06:00 IST on Tuesday 8 Dec 2026 — Ujjain sunrise is ~07:05.
    final PanchangDetail p = _at(DateTime.utc(2026, 12, 8, 0, 30));
    expect(p.vaarName, 'सोमवार');
  });

  test('after sunrise uses the civil weekday', () {
    // 11:30 IST on the same Tuesday.
    final PanchangDetail p = _at(DateTime.utc(2026, 12, 8, 6, 0));
    expect(p.vaarName, 'मंगलवार');
  });
}

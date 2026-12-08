// Hora (planetary hours): the day and the night are each split into twelve
// equal parts, so a short winter day does not run past sunset.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/muhurta.dart';

void main() {
  test('24 horas: twelve by day, twelve by the real night length', () {
    // Sunday 21 June 2026: long day, short night.
    final DateTime sunrise = DateTime(2026, 6, 21, 5, 30);
    final DateTime sunset = DateTime(2026, 6, 21, 19, 15);
    final DateTime nextSunrise = DateTime(2026, 6, 22, 5, 31);

    final MuhurtaResult r = MuhurtaEngine.calculate(
      date: sunrise,
      sunrise: sunrise,
      sunset: sunset,
      nextSunrise: nextSunrise,
    );

    expect(r.hora, hasLength(24));
    expect(r.choghadiya, hasLength(8));

    // Sunday's day lord is the Sun, and the sequence runs unbroken.
    expect(r.hora.first.name, 'सूर्य');
    expect(r.hora[11].name, isNot(r.hora.first.name));
    expect(r.hora[12].start, sunset);
    expect(r.hora.last.end, nextSunrise);

    // The day horas fill sunrise→sunset exactly.
    for (int i = 0; i < 12; i++) {
      expect(r.hora[i].start, sunrise.add(r.hora.first.end.difference(sunrise) * i));
    }
    expect(r.hora[11].end, sunset);

    // Night horas are the shorter set on a June day.
    final Duration dayHora = r.hora.first.end.difference(r.hora.first.start);
    final Duration nightHora = r.hora[12].end.difference(r.hora[12].start);
    expect(nightHora, lessThan(dayHora));
  });

  test('without tomorrow\'s sunrise the night mirrors the day', () {
    final DateTime sunrise = DateTime(2026, 12, 8, 7, 5);
    final DateTime sunset = DateTime(2026, 12, 8, 17, 45);

    final MuhurtaResult r = MuhurtaEngine.calculate(
      date: sunrise,
      sunrise: sunrise,
      sunset: sunset,
    );

    expect(r.hora, hasLength(24));
    expect(r.hora.last.end, sunset.add(sunset.difference(sunrise)));
  });

  test('the current hora after sunset is found among the night horas', () {
    final DateTime sunrise = DateTime(2026, 12, 8, 7, 5);
    final DateTime sunset = DateTime(2026, 12, 8, 17, 45);
    final DateTime nextSunrise = DateTime(2026, 12, 9, 7, 6);

    final MuhurtaResult r = MuhurtaEngine.calculate(
      date: sunrise,
      sunrise: sunrise,
      sunset: sunset,
      nextSunrise: nextSunrise,
    );

    final DateTime night = sunset.add(const Duration(hours: 2));
    final List<MuhurtaSlot> active = r.hora
        .where((MuhurtaSlot s) => MuhurtaEngine.isNow(s, night))
        .toList();
    expect(active, hasLength(1));
    expect(r.hora.indexOf(active.single), greaterThanOrEqualTo(12));
  });
}

// मुहूर्त — Rahu kaal, Yamaganda, Gulika, Abhijit, Choghadiya and Hora.
//
// The day is split into eight equal parts between sunrise and sunset; which
// part belongs to Rahu (or Yamaganda, or Gulika) depends only on the weekday.
// Choghadiya uses the same eight parts with a different set of names.

import 'dart:math' as math;

class MuhurtaSlot {
  const MuhurtaSlot({required this.name, required this.start, required this.end, required this.isAuspicious});

  final String name;
  final DateTime start;
  final DateTime end;
  final bool isAuspicious;

  String get range => '${_hhmm(start)} – ${_hhmm(end)}';

  static String _hhmm(DateTime t) =>
      '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';
}

class MuhurtaResult {
  const MuhurtaResult({
    required this.rahuKaal,
    required this.yamaganda,
    required this.gulika,
    required this.abhijit,
    required this.choghadiya,
    required this.hora,
    required this.sunrise,
    required this.sunset,
  });

  final MuhurtaSlot rahuKaal;
  final MuhurtaSlot yamaganda;
  final MuhurtaSlot gulika;
  final MuhurtaSlot abhijit;
  final List<MuhurtaSlot> choghadiya;
  final List<MuhurtaSlot> hora;
  final DateTime sunrise;
  final DateTime sunset;
}

class MuhurtaEngine {
  const MuhurtaEngine._();

  // Which of the eight day-parts belongs to each: index = weekday (1 = Monday).
  static const Map<int, int> _rahuPart = <int, int>{1: 2, 2: 7, 3: 5, 4: 6, 5: 4, 6: 3, 7: 8};
  static const Map<int, int> _yamagandaPart = <int, int>{1: 4, 2: 3, 3: 2, 4: 1, 5: 7, 6: 6, 7: 5};
  static const Map<int, int> _gulikaPart = <int, int>{1: 6, 2: 5, 3: 4, 4: 3, 5: 2, 6: 1, 7: 7};

  static const Map<int, List<String>> _choghadiyaDay = <int, List<String>>{
    1: <String>['अमृत', 'काल', 'शुभ', 'रोग', 'उद्वेग', 'चर', 'लाभ', 'अमृत'],
    2: <String>['रोग', 'उद्वेग', 'चर', 'लाभ', 'अमृत', 'काल', 'शुभ', 'रोग'],
    3: <String>['लाभ', 'अमृत', 'काल', 'शुभ', 'रोग', 'उद्वेग', 'चर', 'लाभ'],
    4: <String>['शुभ', 'रोग', 'उद्वेग', 'चर', 'लाभ', 'अमृत', 'काल', 'शुभ'],
    5: <String>['चर', 'लाभ', 'अमृत', 'काल', 'शुभ', 'रोग', 'उद्वेग', 'चर'],
    6: <String>['काल', 'शुभ', 'रोग', 'उद्वेग', 'चर', 'लाभ', 'अमृत', 'काल'],
    7: <String>['उद्वेग', 'चर', 'लाभ', 'अमृत', 'काल', 'शुभ', 'रोग', 'उद्वेग'],
  };

  static const List<String> _horaOrder = <String>[
    'सूर्य', 'शुक्र', 'बुध', 'चन्द्र', 'शनि', 'गुरु', 'मंगल',
  ];

  static const Map<int, String> _dayLord = <int, String>{
    1: 'चन्द्र', 2: 'मंगल', 3: 'बुध', 4: 'गुरु', 5: 'शुक्र', 6: 'शनि', 7: 'सूर्य',
  };

  static const Set<String> _goodChoghadiya = <String>{'अमृत', 'शुभ', 'लाभ', 'चर'};

  /// [date] is the local civil date; [sunrise]/[sunset] come from the
  /// panchang. [nextSunrise] (tomorrow's sunrise) gives the classical night
  /// length for the 12 night horas; without it the night is approximated as
  /// long as the day.
  static MuhurtaResult calculate({
    required DateTime date,
    required DateTime sunrise,
    required DateTime sunset,
    DateTime? nextSunrise,
  }) {
    final int weekday = date.weekday;
    final Duration dayLength = sunset.difference(sunrise);
    final Duration part = Duration(milliseconds: dayLength.inMilliseconds ~/ 8);

    DateTime slotStart(int oneBasedPart) => sunrise.add(part * (oneBasedPart - 1));

    MuhurtaSlot build(String name, int oneBasedPart, {bool? auspicious}) => MuhurtaSlot(
          name: name,
          start: slotStart(oneBasedPart),
          end: slotStart(oneBasedPart).add(part),
          isAuspicious: auspicious ?? false,
        );

    // Abhijit: the 24 minutes around local noon.
    final DateTime noon = sunrise.add(Duration(milliseconds: dayLength.inMilliseconds ~/ 2));
    final MuhurtaSlot abhijit = MuhurtaSlot(
      name: 'अभिजित',
      start: noon.subtract(const Duration(minutes: 12)),
      end: noon.add(const Duration(minutes: 12)),
      isAuspicious: true,
    );

    final List<String> names = _choghadiyaDay[weekday]!;
    final List<MuhurtaSlot> choghadiya = <MuhurtaSlot>[];
    for (int i = 0; i < 8; i++) {
      choghadiya.add(build(names[i], i + 1, auspicious: _goodChoghadiya.contains(names[i])));
    }

    // Hora: 24 planetary hours — the day (sunrise→sunset) and the night
    // (sunset→next sunrise) are each split into 12 equal parts, so a short
    // winter day or a long summer night is respected. The first hora belongs
    // to the day lord and the sequence runs unbroken across sunset.
    final List<MuhurtaSlot> hora = <MuhurtaSlot>[];
    final int startIndex = _horaOrder.indexOf(_dayLord[weekday]!);
    final Duration nightLength =
        (nextSunrise != null && nextSunrise.isAfter(sunset))
            ? nextSunrise.difference(sunset)
            : dayLength; // symmetric fallback when tomorrow is unknown
    final Duration dayHora = Duration(milliseconds: dayLength.inMilliseconds ~/ 12);
    final Duration nightHora =
        Duration(milliseconds: nightLength.inMilliseconds ~/ 12);
    for (int i = 0; i < 12; i++) {
      final DateTime from = sunrise.add(dayHora * i);
      hora.add(MuhurtaSlot(
        name: _horaOrder[(startIndex + i) % 7],
        start: from,
        end: from.add(dayHora),
        isAuspicious: true,
      ));
    }
    for (int i = 0; i < 12; i++) {
      final DateTime from = sunset.add(nightHora * i);
      hora.add(MuhurtaSlot(
        name: _horaOrder[(startIndex + 12 + i) % 7],
        start: from,
        end: from.add(nightHora),
        isAuspicious: true,
      ));
    }

    return MuhurtaResult(
      rahuKaal: build('राहु काल', _rahuPart[weekday]!),
      yamaganda: build('यमगण्ड', _yamagandaPart[weekday]!),
      gulika: build('गुलिक काल', _gulikaPart[weekday]!),
      abhijit: abhijit,
      choghadiya: choghadiya,
      hora: hora,
      sunrise: sunrise,
      sunset: sunset,
    );
  }

  /// True when [now] falls inside the slot.
  static bool isNow(MuhurtaSlot slot, DateTime now) =>
      !now.isBefore(slot.start) && now.isBefore(slot.end);

  static String remaining(MuhurtaSlot slot, DateTime now) {
    final Duration left = slot.end.difference(now);
    if (left.isNegative) return 'समाप्त';
    return '${left.inMinutes} मिनट बाकी';
  }

  static double progress(MuhurtaSlot slot, DateTime now) {
    final int total = slot.end.difference(slot.start).inSeconds;
    if (total <= 0) return 0;
    final int done = now.difference(slot.start).inSeconds;
    return (done / total).clamp(0.0, 1.0);
  }

  static double clamp01(double v) => math.min(1, math.max(0, v));
}

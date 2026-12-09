// तात्कालिक प्रश्न कुण्डली (Horary chart) analysis engine.
// Descriptive classical Jyotish indicators only (Rule 20 compliant).
// Rule 12 compliant (< 250 lines).

import 'chart_calculator.dart';
import 'constants.dart';
import 'ephemeris.dart';
import 'muhurta.dart';
import 'panchang.dart';

class PrashnaIndicator {
  const PrashnaIndicator({required this.title, required this.detail, this.tone = 0});
  final String title, detail;

  /// 0 neutral, 1 supportive, 2 caution.
  final int tone;
}

class PrashnaResult {
  const PrashnaResult({
    required this.utcTime, required this.localTime, required this.chart,
    required this.panchang, required this.lagnaLordId, required this.lagnaLordName,
    required this.lagnaLordHouse, required this.moonHouse, required this.horaLord,
    required this.indicators,
  });

  final DateTime utcTime, localTime;
  final ChartPayload chart;
  final PanchangDetail panchang;
  final String lagnaLordId, lagnaLordName, horaLord;
  final int lagnaLordHouse, moonHouse;
  final List<PrashnaIndicator> indicators;
}

class PrashnaEngine {
  const PrashnaEngine._();

  static const List<String> _rashiLordIds = <String>[
    'mars', 'venus', 'mercury', 'moon', 'sun', 'mercury',
    'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter',
  ];

  static PrashnaResult analyse({
    required DateTime utcTime,
    required double latitude,
    required double longitude,
    double tzOffsetHours = 5.5,
  }) {
    final DateTime local = utcTime.add(
      Duration(minutes: (tzOffsetHours * 60).round()),
    );
    final DateTime wallLocal = DateTime(
      local.year, local.month, local.day, local.hour, local.minute, local.second,
    );

    final ChartPayload chart = ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: utcTime,
      latitude: latitude,
      longitude: longitude,
    );
    final PanchangDetail panchang = PanchangEngine.calculatePanchang(
      utcTime: utcTime,
      latitude: latitude,
      longitude: longitude,
      tzOffsetHours: tzOffsetHours,
    );

    final int lagnaIdx = (chart.lagnaRashi - 1).clamp(0, 11);
    final String lagnaLordId = _rashiLordIds[lagnaIdx];
    final PlanetPosition? lagnaLordPos = chart.planets[lagnaLordId];
    final String lagnaLordName =
        lagnaLordPos?.nameHindi ?? rashiLordsHindi[lagnaIdx];
    final int lagnaLordHouse = lagnaLordPos == null
        ? 1
        : ((lagnaLordPos.rashi - chart.lagnaRashi + 12) % 12) + 1;

    final PlanetPosition? moonPos = chart.planets['moon'];
    final int moonHouse = moonPos == null
        ? 1
        : ((moonPos.rashi - chart.lagnaRashi + 12) % 12) + 1;

    final String horaLord = _resolveHoraLord(
      wallLocal: wallLocal,
      latitude: latitude,
      longitude: longitude,
      tzOffsetHours: tzOffsetHours,
    );

    final List<PrashnaIndicator> indicators = <PrashnaIndicator>[
      _lagnaLordIndicator(lagnaLordName, lagnaLordHouse, lagnaLordPos),
      _moonIndicator(moonHouse, panchang.paksha, moonPos),
      _horaIndicator(horaLord, lagnaLordName, chart.planets['lagna']),
    ];

    return PrashnaResult(
      utcTime: utcTime,
      localTime: wallLocal,
      chart: chart,
      panchang: panchang,
      lagnaLordId: lagnaLordId,
      lagnaLordName: lagnaLordName,
      lagnaLordHouse: lagnaLordHouse,
      moonHouse: moonHouse,
      horaLord: horaLord,
      indicators: indicators,
    );
  }

  static PrashnaIndicator _lagnaLordIndicator(
    String lordName,
    int house,
    PlanetPosition? pos,
  ) {
    final bool kendraOrTrikona =
        const <int>{1, 4, 5, 7, 9, 10}.contains(house);
    final bool dusthana = const <int>{6, 8, 12}.contains(house);
    final String retro = (pos?.isRetrograde ?? false) ? ' (वक्री)' : '';
    if (kendraOrTrikona) {
      return PrashnaIndicator(
        title: 'लग्नेश बल — $lordName$retro',
        detail: 'लग्नेश $house वें भाव (केन्द्र/त्रिकोण) में स्थित — विषय की मुख्य दिशा सुदृढ़।',
        tone: 1,
      );
    }
    if (dusthana) {
      return PrashnaIndicator(
        title: 'लग्नेश स्थिति — $lordName$retro',
        detail: 'लग्नेश $house वें भाव (त्रिक स्थान) में — प्रयास व धैर्य अपेक्षित।',
        tone: 2,
      );
    }
    return PrashnaIndicator(
      title: 'लग्नेश स्थिति — $lordName$retro',
      detail: 'लग्नेश $house वें भाव में — सामान्य मध्यम स्थिति।',
    );
  }

  static PrashnaIndicator _moonIndicator(
    int moonHouse,
    String paksha,
    PlanetPosition? moonPos,
  ) {
    final bool goodHouse =
        const <int>{1, 2, 4, 5, 7, 9, 10, 11}.contains(moonHouse);
    final bool shukla = paksha == 'शुक्ल';
    final String nak = moonPos == null
        ? ''
        : ' · ${moonPos.nakshatraName} (${moonPos.pada})';
    if (goodHouse && shukla) {
      return PrashnaIndicator(
        title: 'चन्द्र बल ($paksha पक्ष)',
        detail: 'चन्द्र $moonHouse वें भाव में$nak — मन व कार्य-प्रवाह अनुकूल।',
        tone: 1,
      );
    }
    if (const <int>{6, 8, 12}.contains(moonHouse)) {
      return PrashnaIndicator(
        title: 'चन्द्र स्थिति ($paksha पक्ष)',
        detail: 'चन्द्र $moonHouse वें भाव में$nak — शीघ्र निर्णय से बचकर तथ्य जाँचें।',
        tone: 2,
      );
    }
    return PrashnaIndicator(
      title: 'चन्द्र स्थिति ($paksha पक्ष)',
      detail: 'चन्द्र $moonHouse वें भाव में$nak — सामान्य स्थिति।',
    );
  }

  static PrashnaIndicator _horaIndicator(
    String horaLord,
    String lagnaLordName,
    PlanetPosition? lagnaPos,
  ) {
    final String lagnaDeg = lagnaPos?.formattedDegree ?? '';
    if (horaLord == lagnaLordName || (horaLord == 'चन्द्र' && lagnaLordName == 'चंद्र')) {
      return PrashnaIndicator(
        title: 'होरा समन्वय ($horaLord होरा)',
        detail: 'होरा स्वामी और लग्नेश समान ($lagnaDeg) — प्रश्न का समय विषय से सीधा जुड़ा है।',
        tone: 1,
      );
    }
    final bool beneficHora = horaLord == 'गुरु' || horaLord == 'शुक्र' || horaLord == 'बुध' || horaLord == 'चन्द्र';
    return PrashnaIndicator(
      title: 'वर्तमान होरा — $horaLord',
      detail: beneficHora
          ? 'सौम्य ग्रह की होरा ($lagnaDeg लग्न) — संवाद व विचार के लिए सहयोगी समय।'
          : 'क्रूर/तीव्र ग्रह की होरा ($lagnaDeg लग्न) — परिश्रम व स्पष्ट योजना पर ध्यान दें।',
      tone: beneficHora ? 1 : 0,
    );
  }

  static String _resolveHoraLord({
    required DateTime wallLocal,
    required double latitude,
    required double longitude,
    required double tzOffsetHours,
  }) {
    DateTime day = DateTime(wallLocal.year, wallLocal.month, wallLocal.day);
    (String, String) times = PanchangEngine.sunTimesForDate(
      localDate: day,
      latitude: latitude,
      longitude: longitude,
      tzOffsetHours: tzOffsetHours,
    );
    DateTime? sunrise = _parse(day, times.$1);
    if (sunrise != null && wallLocal.isBefore(sunrise)) {
      day = day.subtract(const Duration(days: 1));
      times = PanchangEngine.sunTimesForDate(
        localDate: day,
        latitude: latitude,
        longitude: longitude,
        tzOffsetHours: tzOffsetHours,
      );
      sunrise = _parse(day, times.$1);
    }
    final DateTime? sunset = _parse(day, times.$2);
    if (sunrise == null || sunset == null || !sunset.isAfter(sunrise)) {
      return '—';
    }
    final DateTime nextDay = day.add(const Duration(days: 1));
    final (String, String) nextTimes = PanchangEngine.sunTimesForDate(
      localDate: nextDay, latitude: latitude, longitude: longitude, tzOffsetHours: tzOffsetHours,
    );
    final MuhurtaResult muhurta = MuhurtaEngine.calculate(
      date: day, sunrise: sunrise, sunset: sunset, nextSunrise: _parse(nextDay, nextTimes.$1),
    );
    for (final MuhurtaSlot slot in muhurta.hora) {
      if (!wallLocal.isBefore(slot.start) && wallLocal.isBefore(slot.end)) {
        return slot.name;
      }
    }
    return muhurta.hora.isNotEmpty ? muhurta.hora.first.name : '—';
  }

  static DateTime? _parse(DateTime day, String hhmm) {
    final List<String> parts = hhmm.split(':');
    if (parts.length < 2) return null;
    final int? h = int.tryParse(parts[0].trim());
    final int? m = int.tryParse(parts[1].trim());
    if (h == null || m == null) return null;
    return DateTime(day.year, day.month, day.day, h, m);
  }
}

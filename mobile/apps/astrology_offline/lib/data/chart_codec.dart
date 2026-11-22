// JSON codec for a stored ChartPayload.
//
// The engine already knows how to write a payload (`ChartPayload.toJsonString`);
// reading one back lives here so `chart_calculator.dart` stays inside the
// Rule 12 line budget and keeps one job.

import 'dart:convert';

import '../engine/chart_calculator.dart';
import '../engine/ephemeris.dart';

class ChartCodec {
  const ChartCodec._();

  static String encode(ChartPayload chart) => chart.toJsonString();

  /// Throws [FormatException] when the stored text is not a chart payload.
  static ChartPayload decode(String raw) {
    final Object? parsed;
    try {
      parsed = jsonDecode(raw);
    } on FormatException {
      throw const FormatException('चार्ट पेलोड अपठनीय है (Chart payload is not JSON)');
    }
    if (parsed is! Map) {
      throw const FormatException('चार्ट पेलोड अपेक्षित रूप में नहीं है (Chart payload shape)');
    }
    final map = parsed.cast<String, Object?>();

    final planetsRaw = (map['planets'] as Map?)?.cast<String, Object?>() ?? const {};
    final housesRaw = (map['houses'] as Map?)?.cast<String, Object?>() ?? const {};

    return ChartPayload(
      chartType: map['chart_type'] as String,
      engineVersion: map['engine_version'] as String,
      computedAt: map['computed_at'] as String,
      lagnaRashi: map['lagna_rashi'] as int,
      planets: planetsRaw.map(
        (key, value) => MapEntry(
          key,
          PlanetPosition.fromJson((value as Map).cast<String, Object?>()),
        ),
      ),
      houses: housesRaw.map((key, value) {
        final house = (value as Map).cast<String, Object?>();
        return MapEntry(
          int.parse(key),
          HouseDetail(
            houseNum: house['house'] as int,
            rashi: house['rashi'] as int,
            rashiName: house['rashi_name'] as String,
            planets: (house['planets'] as List).cast<String>(),
          ),
        );
      }),
    );
  }
}

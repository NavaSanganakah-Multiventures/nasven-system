// तात्कालिक प्रश्न कुण्डली (Instant Horary Chart) Screen.
// Rule 12 compliant (< 250 lines).

import 'dart:async';

import 'package:flutter/material.dart';

import '../data/city.dart';
import '../data/client.dart';
import '../engine/ephemeris.dart';
import '../engine/panchang.dart';
import '../engine/prashna.dart';
import '../theme/design_tokens.dart';
import '../widgets/city_picker.dart';
import '../widgets/north_indian_chart.dart';
import 'chart_screen.dart';

class PrashnaScreen extends StatefulWidget {
  const PrashnaScreen({
    super.key,
    this.initialLatitude = 23.1765,
    this.initialLongitude = 75.7885,
    this.initialTzOffset = 5.5,
    this.initialPlaceName = 'उज्जैन',
  });

  final double initialLatitude;
  final double initialLongitude;
  final double initialTzOffset;
  final String initialPlaceName;

  @override
  State<PrashnaScreen> createState() => _PrashnaScreenState();
}

class _PrashnaScreenState extends State<PrashnaScreen> {
  late double _lat = widget.initialLatitude;
  late double _lon = widget.initialLongitude;
  late double _tz = widget.initialTzOffset;
  late String _placeName = widget.initialPlaceName;
  DateTime _utc = DateTime.now().toUtc();
  late PrashnaResult _result = _compute();

  PrashnaResult _compute() => PrashnaEngine.analyse(
        utcTime: _utc,
        latitude: _lat,
        longitude: _lon,
        tzOffsetHours: _tz,
      );

  void _recompute() => setState(() => _result = _compute());

  Future<void> _pickCity() async {
    final City? city = await showCityPicker(context);
    if (city == null || !mounted) return;
    _lat = city.latitude;
    _lon = city.longitude;
    _tz = city.tzOffset;
    _placeName = city.hindiName.isNotEmpty ? city.hindiName : city.name;
    _recompute();
  }

  Future<void> _pickTime() async {
    final DateTime local = _result.localTime;
    final DateTime? date = await showDatePicker(
      context: context,
      initialDate: local,
      firstDate: DateTime(1900),
      lastDate: DateTime(2100),
    );
    if (date == null || !mounted) return;
    final TimeOfDay? time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(local),
    );
    if (time == null || !mounted) return;
    final DateTime wall =
        DateTime(date.year, date.month, date.day, time.hour, time.minute);
    _utc = PanchangEngine.utcFromWallClock(wall, _tz);
    _recompute();
  }

  void _now() {
    _utc = DateTime.now().toUtc();
    _recompute();
  }

  void _openFullKundli() {
    final DateTime t = _result.localTime;
    String two(int v) => v.toString().padLeft(2, '0');
    final Client prashnaClient = Client(
      name: 'प्रश्न कुण्डली',
      dob: '${t.year}-${two(t.month)}-${two(t.day)}',
      tob: '${two(t.hour)}:${two(t.minute)}:${two(t.second)}',
      tzOffset: _tz,
      placeName: _placeName,
      lat: _lat,
      lon: _lon,
      createdAt: _utc.toIso8601String(),
      updatedAt: _utc.toIso8601String(),
    );
    unawaited(
      Navigator.of(context).push<void>(
        MaterialPageRoute<void>(
          builder: (_) => ChartScreen(client: prashnaClient),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final DateTime l = _result.localTime;
    String two(int v) => v.toString().padLeft(2, '0');
    final String timeStr =
        '${two(l.day)}/${two(l.month)}/${l.year} · ${two(l.hour)}:${two(l.minute)}';
    final PlanetPosition? lagna = _result.chart.planets['lagna'];
    final PlanetPosition? moon = _result.chart.planets['moon'];

    return Scaffold(
      appBar: AppBar(title: const Text('प्रश्न कुण्डली (तात्कालिक)')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          AppSpace.md,
          AppSpace.sm,
          AppSpace.md,
          AppSpace.xxl,
        ),
        children: <Widget>[
          Wrap(
            spacing: AppSpace.xs,
            runSpacing: AppSpace.xs,
            children: <Widget>[
              ActionChip(
                avatar: const Icon(Icons.location_city_outlined, size: 16),
                label: Text(_placeName),
                onPressed: _pickCity,
              ),
              ActionChip(
                avatar: const Icon(Icons.schedule, size: 16),
                label: Text(timeStr),
                onPressed: _pickTime,
              ),
              ActionChip(
                avatar: const Icon(Icons.my_location, size: 16),
                label: const Text('अभी'),
                onPressed: _now,
              ),
            ],
          ),
          const SizedBox(height: AppSpace.sm),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(AppSpace.md),
              child: Column(
                children: <Widget>[
                  Text('तात्कालिक प्रश्न लग्न चक्र', style: AppType.text.titleSmall),
                  const SizedBox(height: AppSpace.sm),
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: NorthIndianChart(chart: _result.chart, size: 280),
                  ),
                  const SizedBox(height: AppSpace.sm),
                  Text(
                    'लग्न: ${lagna?.rashiName ?? '—'} (${lagna?.formattedDegree ?? ''}) · '
                    'लग्नेश: ${_result.lagnaLordName} (${_result.lagnaLordHouse}वाँ भाव)',
                    textAlign: TextAlign.center,
                    style: AppType.text.bodySmall,
                  ),
                  Text(
                    'चन्द्र: ${moon?.rashiName ?? '—'} · ${moon?.nakshatraName ?? ''} · '
                    'होरा: ${_result.horaLord} · ${_result.panchang.vaarName}',
                    textAlign: TextAlign.center,
                    style: AppType.text.bodySmall
                        ?.copyWith(color: colors.onSurfaceVariant),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppSpace.sm),
          Card(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Padding(
                  padding: const EdgeInsets.fromLTRB(
                    AppSpace.md,
                    AppSpace.md,
                    AppSpace.md,
                    AppSpace.xs,
                  ),
                  child: Text('प्रश्न विचार संकेत', style: AppType.text.titleSmall),
                ),
                for (int i = 0; i < _result.indicators.length; i++) ...<Widget>[
                  if (i > 0) const Divider(height: 1),
                  ListTile(
                    dense: true,
                    leading: Icon(
                      _result.indicators[i].tone == 1
                          ? Icons.check_circle_outline
                          : (_result.indicators[i].tone == 2
                              ? Icons.info_outline
                              : Icons.brightness_1_outlined),
                      size: 20,
                      color: _result.indicators[i].tone == 1
                          ? colors.tertiary
                          : (_result.indicators[i].tone == 2
                              ? colors.secondary
                              : colors.primary),
                    ),
                    title: Text(
                      _result.indicators[i].title,
                      style: AppType.text.titleSmall,
                    ),
                    subtitle: Text(
                      _result.indicators[i].detail,
                      style: AppType.text.bodySmall
                          ?.copyWith(color: colors.onSurfaceVariant),
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: AppSpace.md),
          FilledButton.icon(
            onPressed: _openFullKundli,
            icon: const Icon(Icons.auto_awesome),
            label: const Text('पूर्ण 7-टैब कुण्डली एवं PDF खोलें'),
          ),
        ],
      ),
    );
  }
}

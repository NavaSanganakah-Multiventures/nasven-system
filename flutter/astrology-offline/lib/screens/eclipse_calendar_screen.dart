// ग्रहण कैलेंडर — upcoming solar and lunar eclipses for a chosen place.
// The five-year search runs in an isolate; this screen only formats it.

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../data/city.dart';
import '../engine/eclipse_calendar.dart';
import '../theme/design_tokens.dart';
import '../widgets/city_picker.dart';

class EclipseCalendarScreen extends StatefulWidget {
  const EclipseCalendarScreen({super.key});

  @override
  State<EclipseCalendarScreen> createState() => _EclipseCalendarScreenState();
}

class _EclipseCalendarScreenState extends State<EclipseCalendarScreen> {
  double _lat = 23.1765;
  double _lon = 75.7885;
  double _tz = 5.5;
  String _cityName = 'उज्जैन';
  List<EclipseEvent> _events = <EclipseEvent>[];
  bool _loading = true;
  String _emptyMessage = 'आगामी वर्षों में कोई ग्रहण नहीं मिला।';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    _emptyMessage = 'आगामी वर्षों में कोई ग्रहण नहीं मिला।';
    List<EclipseEvent> events = <EclipseEvent>[];
    try {
      events = await compute(computeEclipseEvents, <String, Object>{
        'fromMs': DateTime.now().toUtc().millisecondsSinceEpoch,
        'lat': _lat,
        'lon': _lon,
      });
    } catch (e) {
      debugPrint('eclipse search failed: $e');
      _emptyMessage = 'ग्रहण की गणना नहीं हो सकी।';
    }
    if (!mounted) return;
    setState(() {
      _events = events;
      _loading = false;
    });
  }

  Future<void> _pickCity() async {
    final City? city = await showCityPicker(context);
    if (city == null || !mounted) return;
    setState(() {
      _lat = city.latitude;
      _lon = city.longitude;
      _tz = city.tzOffset;
      _cityName = city.hindiName.isNotEmpty ? city.hindiName : city.name;
    });
    await _load();
  }

  String _timeLabel(DateTime peakUtc) {
    final DateTime local = peakUtc.add(Duration(minutes: (_tz * 60).round()));
    const List<String> months = <String>[
      'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
      'जुलाई', 'अगस्त', 'सितम्बर', 'अक्टूबर', 'नवम्बर', 'दिसम्बर',
    ];
    final String hh = local.hour.toString().padLeft(2, '0');
    final String mm = local.minute.toString().padLeft(2, '0');
    return '${local.day} ${months[local.month - 1]} ${local.year} · $hh:$mm';
  }

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: const Text('ग्रहण कैलेंडर')),
      body: ListView(
        padding: const EdgeInsets.all(AppSpace.md),
        children: <Widget>[
          Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: BorderSide(color: colors.outline),
            ),
            child: ListTile(
              leading: const Icon(Icons.place_outlined),
              title: Text(_cityName),
              subtitle: const Text('दृश्यता, महत्तम ग्रहण व बिम्ब — आपके शहर के अनुसार'),
              trailing:
                  TextButton(onPressed: _pickCity, child: const Text('बदलें')),
            ),
          ),
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(AppSpace.xl),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_events.isEmpty)
            Padding(
              padding: const EdgeInsets.all(AppSpace.xl),
              child: Center(child: Text(_emptyMessage)),
            )
          else
            for (final EclipseEvent e in _events) _tile(colors, e),
        ],
      ),
    );
  }

  Widget _tile(ColorScheme colors, EclipseEvent e) {
    final String magnitude = _magnitudeLine(e);
    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: AppSpace.xs),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: colors.outline),
      ),
      child: ListTile(
        leading: Icon(
          e.isSolar ? Icons.wb_sunny_outlined : Icons.nightlight_outlined,
          color: colors.primary,
        ),
        title: Text(e.label,
            style: const TextStyle(fontWeight: FontWeight.bold)),
        subtitle: Text('${_timeLabel(e.localPeakUtc)}\n'
            '${e.visibleLocally ? 'इस स्थान से दृश्य' : 'इस स्थान से दृश्य नहीं'}'
            '$magnitude'),
        isThreeLine: true,
        trailing: Icon(
          e.visibleLocally
              ? Icons.visibility_outlined
              : Icons.visibility_off_outlined,
          color: e.visibleLocally ? colors.primary : colors.outline,
        ),
      ),
    );
  }

  /// Magnitude is the covered fraction of the diameter, obscuration that of
  /// the area. Solar values are local, so a hidden Sun has nothing to show.
  String _magnitudeLine(EclipseEvent e) {
    if (e.isSolar && !e.visibleLocally) return '';
    final String mag = e.magnitude.toStringAsFixed(2);
    if (e.phenomenon == EclipsePhenomenon.lunarPenumbral) {
      return ' · उपछाया परिमाण $mag';
    }
    return ' · बिम्ब परिमाण $mag · आवरण ${e.obscurationPercent}%';
  }
}
